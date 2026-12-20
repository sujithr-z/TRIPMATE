#!/usr/bin/env python3
"""
Pure-Python GIS 3D Diorama Reconstruction Pipeline for TripMate.

Generates terrain-constrained, satellite-draped, OSM-extruded .glb dioramas
for coastal Kerala destinations (Kochi, Varkala, Alleppey) without Blender GUI.

Data sources (free, no API key required):
- Elevation DEM: AWS Open Data / Mapzen Terrarium tiles (z=14)
- Satellite imagery: Esri World Imagery tiles (z=17)
- Building footprints & water: OpenStreetMap via OSMnx / Overpass API

Usage:
  python build_dioramas.py --all
  python build_dioramas.py --stop kochi
  python build_dioramas.py --stop varkala --landmark hero.glb --lat 8.7379 --lon 76.7163 --scale 1.2
"""

from __future__ import annotations

import argparse
import hashlib
import io
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Optional

import numpy as np
import osmnx as ox
import pyproj
import requests
import trimesh
from PIL import Image, ImageDraw
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import binary_dilation, gaussian_filter, sobel
from scipy.spatial import cKDTree
from shapely.geometry import MultiPolygon, Point, Polygon, box as shapely_box
from shapely.strtree import STRtree
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals

PRESET_STOPS: dict[str, dict[str, float | str]] = {
    "kochi": {"lon": 76.2421, "lat": 9.9658, "name": "Fort Kochi"},
    "varkala": {"lon": 76.7095, "lat": 8.7295, "name": "Varkala Cliff & Perumkulam"},
    "alleppey": {"lon": 76.3388, "lat": 9.4981, "name": "Alleppey Backwaters"},
}

TERRARIUM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
ESRI_SAT_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"

USER_AGENT = "TripMate-GIS-Diorama-Builder/1.0"
DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public" / "models"


def deg2num(lat_deg: float, lon_deg: float, zoom: int) -> tuple[int, int]:
    """Convert WGS84 lat/lon to Web Mercator XYZ tile indices."""
    lat_rad = math.radians(lat_deg)
    n = 2.0**zoom
    xtile = int((lon_deg + 180.0) / 360.0 * n)
    ytile = int((1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n)
    return xtile, ytile


def num2deg(xtile: int, ytile: int, zoom: int) -> tuple[float, float]:
    """Convert Web Mercator XYZ tile NW corner to (lat_deg, lon_deg)."""
    n = 2.0**zoom
    lon_deg = xtile / n * 360.0 - 180.0
    lat_rad = math.atan(math.sinh(math.pi * (1.0 - 2.0 * ytile / n)))
    lat_deg = math.degrees(lat_rad)
    return lat_deg, lon_deg


def fetch_tile(url: str, session: requests.Session) -> Image.Image:
    """Download a single raster tile with timeout and return as RGB Image."""
    resp = session.get(url, timeout=20)
    resp.raise_for_status()
    return Image.open(io.BytesIO(resp.content)).convert("RGB")


def fetch_stitched_tiles(
    url_template: str,
    west: float,
    south: float,
    east: float,
    north: float,
    zoom: int,
    max_workers: int = 8,
) -> tuple[Image.Image, tuple[float, float, float, float]]:
    """
    Fetch all XYZ tiles covering (west, south, east, north) at `zoom`,
    stitch them into a single RGB Image, and return (image, (tile_west, tile_south, tile_east, tile_north)).
    """
    x_min, y_min = deg2num(north, west, zoom)
    x_max, y_max = deg2num(south, east, zoom)

    coords = [(x, y) for y in range(y_min, y_max + 1) for x in range(x_min, x_max + 1)]
    tile_size = 256
    cols = x_max - x_min + 1
    rows = y_max - y_min + 1
    canvas = Image.new("RGB", (cols * tile_size, rows * tile_size))

    session = requests.Session()
    session.headers.update({"User-Agent": USER_AGENT})

    def _download(xy: tuple[int, int]) -> tuple[int, int, Image.Image]:
        x, y = xy
        img = fetch_tile(url_template.format(z=zoom, x=x, y=y), session)
        return x, y, img

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        for x, y, img in pool.map(_download, coords):
            canvas.paste(img, ((x - x_min) * tile_size, (y - y_min) * tile_size))

    tile_north, tile_west = num2deg(x_min, y_min, zoom)
    tile_south, tile_east = num2deg(x_max + 1, y_max + 1, zoom)
    return canvas, (tile_west, tile_south, tile_east, tile_north)


def decode_terrarium_dem(
    west: float,
    south: float,
    east: float,
    north: float,
    zoom: int = 14,
) -> tuple[RegularGridInterpolator, np.ndarray, np.ndarray]:
    """
    Fetch Mapzen Terrarium elevation tiles and build a smooth elevation interpolator
    queryable in WGS84 (lat, lon) -> elevation in meters.
    """
    img, (tw, ts, te, tn) = fetch_stitched_tiles(TERRARIUM_URL, west, south, east, north, zoom)
    arr = np.asarray(img, dtype=np.float64)
    elev = (arr[:, :, 0] * 256.0 + arr[:, :, 1] + arr[:, :, 2] / 256.0) - 32768.0
    # Clamp sub-sea-level noise and smooth 8-bit quantization steps
    elev = np.maximum(elev, 0.0)
    elev = gaussian_filter(elev, sigma=0.8)

    h, w = elev.shape
    # Web Mercator Y spacing is non-linear in lat, but over 1.5 km (~0.013 deg) linear lat is <0.05m error;
    # even better, interpolate in Web Mercator EPSG:3857 meters for exactness.
    to_3857 = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
    mx_w, my_n = to_3857.transform(tw, tn)
    mx_e, my_s = to_3857.transform(te, ts)

    # Row 0 is North (my_n), Row h-1 is South (my_s) -> sort ascending for RegularGridInterpolator
    ys_3857 = np.linspace(my_n, my_s, h)
    xs_3857 = np.linspace(mx_w, mx_e, w)
    elev_asc = elev[::-1, :]
    ys_asc = ys_3857[::-1]

    interp_3857 = RegularGridInterpolator(
        (ys_asc, xs_3857),
        elev_asc,
        method="linear",
        bounds_error=False,
        fill_value=float(np.min(elev_asc)),
    )
    return interp_3857, ys_asc, xs_3857


def fetch_satellite_texture(
    west: float,
    south: float,
    east: float,
    north: float,
    zoom: int = 17,
    target_px: int = 1536,
) -> Image.Image:
    """Fetch Esri World Imagery tiles and crop/resize to exact bbox in EPSG:3857."""
    canvas, (tw, ts, te, tn) = fetch_stitched_tiles(ESRI_SAT_URL, west, south, east, north, zoom)

    to_3857 = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
    t_mx_w, t_my_n = to_3857.transform(tw, tn)
    t_mx_e, t_my_s = to_3857.transform(te, ts)
    b_mx_w, b_my_n = to_3857.transform(west, north)
    b_mx_e, b_my_s = to_3857.transform(east, south)

    cw, ch = canvas.size
    left = int(round((b_mx_w - t_mx_w) / (t_mx_e - t_mx_w) * cw))
    right = int(round((b_mx_e - t_mx_w) / (t_mx_e - t_mx_w) * cw))
    top = int(round((t_my_n - b_my_n) / (t_my_n - t_my_s) * ch))
    bottom = int(round((t_my_n - b_my_s) / (t_my_n - t_my_s) * ch))

    left = max(0, min(cw - 1, left))
    right = max(left + 1, min(cw, right))
    top = max(0, min(ch - 1, top))
    bottom = max(top + 1, min(ch, bottom))

    cropped = canvas.crop((left, top, right, bottom))
    return cropped.resize((target_px, target_px), Image.Resampling.LANCZOS)


def make_local_transformers(center_lon: float, center_lat: float):
    """Create pyproj transformers between WGS84, local ENU meters, and EPSG:3857."""
    local_crs = pyproj.CRS.from_proj4(
        f"+proj=tmerc +lat_0={center_lat} +lon_0={center_lon} +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
    )
    wgs_to_local = pyproj.Transformer.from_crs("EPSG:4326", local_crs, always_xy=True)
    local_to_wgs = pyproj.Transformer.from_crs(local_crs, "EPSG:4326", always_xy=True)
    local_to_3857 = pyproj.Transformer.from_crs(local_crs, "EPSG:3857", always_xy=True)
    wgs_to_3857 = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
    return wgs_to_local, local_to_wgs, local_to_3857, wgs_to_3857


def build_terrain_and_skirt(
    half_m: float,
    grid_n: int,
    dem_interp: RegularGridInterpolator,
    local_to_3857: pyproj.Transformer,
    sat_image: Image.Image,
    skirt_depth_m: float = 18.0,
) -> tuple[trimesh.Trimesh, trimesh.Trimesh, float]:
    """
    Build the satellite-draped terrain mesh (Y-up, right-handed) and a solid diorama skirt.
    Returns (terrain_mesh, skirt_mesh, min_elev_m).
    """
    # X: West (-half_m) -> East (+half_m)
    # North: +half_m -> -half_m, so glTF Z = -north_m goes -half_m (North) -> +half_m (South)
    xs = np.linspace(-half_m, half_m, grid_n)
    norths = np.linspace(half_m, -half_m, grid_n)
    grid_x, grid_north = np.meshgrid(xs, norths)

    mx, my = local_to_3857.transform(grid_x.ravel(), grid_north.ravel())
    elev_flat = dem_interp(np.column_stack([my, mx]))
    elev_grid = elev_flat.reshape((grid_n, grid_n))

    min_elev = float(np.min(elev_grid))
    rel_y = elev_grid - min_elev

    # glTF Y-up coordinates: (x, y, z) where z = -north
    verts = np.column_stack([grid_x.ravel(), rel_y.ravel(), -grid_north.ravel()])

    # UVs: u in [0, 1] West->East, v in [0, 1] South->North (OpenGL convention; trimesh flips V on glTF export)
    u = (grid_x - (-half_m)) / (2.0 * half_m)
    v = (grid_north - (-half_m)) / (2.0 * half_m)
    uv = np.column_stack([u.ravel(), v.ravel()])

    # Build grid triangles with +Y upward normals
    idx = np.arange(grid_n * grid_n).reshape((grid_n, grid_n))
    v00 = idx[:-1, :-1].ravel()
    v10 = idx[1:, :-1].ravel()
    v01 = idx[:-1, 1:].ravel()
    v11 = idx[1:, 1:].ravel()
    faces = np.vstack([
        np.column_stack([v00, v10, v11]),
        np.column_stack([v00, v11, v01]),
    ])

    # Compress satellite image to JPEG in-memory for web-friendly GLB size
    buf = io.BytesIO()
    sat_image.save(buf, format="JPEG", quality=88, optimize=True)
    buf.seek(0)
    sat_jpeg = Image.open(buf)
    sat_jpeg.load()

    terrain_mat = PBRMaterial(
        name="TerrainSatellite",
        baseColorTexture=sat_jpeg,
        roughnessFactor=0.92,
        metallicFactor=0.0,
    )
    terrain_mesh = trimesh.Trimesh(
        vertices=verts,
        faces=faces,
        visual=TextureVisuals(uv=uv, material=terrain_mat),
        process=False,
    )

    # Build solid diorama skirt around the 4 perimeter edges down to y = -skirt_depth_m
    y_bot = -skirt_depth_m
    skirt_verts = []
    skirt_faces = []

    def add_wall_strip(edge_indices: np.ndarray):
        base_idx = len(skirt_verts)
        top_pts = verts[edge_indices]
        bot_pts = top_pts.copy()
        bot_pts[:, 1] = y_bot
        skirt_verts.extend(top_pts)
        skirt_verts.extend(bot_pts)
        n = len(edge_indices)
        for k in range(n - 1):
            t0 = base_idx + k
            t1 = base_idx + k + 1
            b0 = base_idx + n + k
            b1 = base_idx + n + k + 1
            skirt_faces.append([t0, b0, b1])
            skirt_faces.append([t0, b1, t1])

    # Perimeter ordered clockwise when viewed from +Y so outward normals point away from center
    add_wall_strip(idx[0, ::-1])       # North edge: East -> West
    add_wall_strip(idx[:, 0])          # West edge: North -> South
    add_wall_strip(idx[-1, :])         # South edge: West -> East
    add_wall_strip(idx[::-1, -1])      # East edge: South -> North

    # Bottom cap
    c_idx = len(skirt_verts)
    skirt_verts.extend([
        [-half_m, y_bot, -half_m],
        [half_m, y_bot, -half_m],
        [half_m, y_bot, half_m],
        [-half_m, y_bot, half_m],
    ])
    skirt_faces.append([c_idx + 0, c_idx + 1, c_idx + 2])
    skirt_faces.append([c_idx + 0, c_idx + 2, c_idx + 3])

    skirt_mat = PBRMaterial(
        name="DioramaBase",
        baseColorFactor=[48, 44, 42, 255],
        roughnessFactor=0.95,
        metallicFactor=0.05,
    )
    skirt_mesh = trimesh.Trimesh(
        vertices=np.array(skirt_verts, dtype=np.float64),
        faces=np.array(skirt_faces, dtype=np.int64),
        process=True,
    )
    skirt_mesh.visual.material = skirt_mat

    return terrain_mesh, skirt_mesh, min_elev


def _parse_building_height(row) -> float:
    """Extract building height in meters from OSM tags with sensible coastal Kerala defaults."""
    raw_h = row.get("height")
    if isinstance(raw_h, str):
        cleaned = raw_h.lower().replace("m", "").strip()
        try:
            val = float(cleaned)
            if 2.0 <= val <= 150.0:
                return val
        except ValueError:
            pass
    elif isinstance(raw_h, (int, float)) and not math.isnan(raw_h):
        if 2.0 <= float(raw_h) <= 150.0:
            return float(raw_h)

    raw_lvl = row.get("building:levels")
    if raw_lvl is not None:
        try:
            lvls = float(str(raw_lvl).strip())
            if 1.0 <= lvls <= 50.0:
                return lvls * 3.2
        except ValueError:
            pass

    btype = str(row.get("building", "")).lower()
    if btype in ("commercial", "hotel", "apartments", "hospital"):
        return 12.0
    if btype in ("church", "temple", "mosque", "cathedral"):
        return 11.0
    if btype in ("warehouse", "industrial"):
        return 8.5
    return 6.5


# 3 coastal Kerala building palettes (walls + roof)
BUILDING_PALETTES: list[dict] = [
    {
        "name": "cream_terracotta",
        "wall_base": (234, 224, 204),
        "wall_ledge": (210, 198, 176),
        "shutter": (68, 92, 86),
        "window_glass": (44, 58, 68),
        "roof_style": "tile",
        "roof_base": (176, 86, 56),
        "roof_dark": (132, 58, 36),
        "roof_overhang": 0.25,
    },
    {
        "name": "ochre_darktile",
        "wall_base": (222, 192, 142),
        "wall_ledge": (196, 166, 118),
        "shutter": (88, 56, 40),
        "window_glass": (42, 48, 56),
        "roof_style": "tile",
        "roof_base": (124, 62, 46),
        "roof_dark": (88, 42, 30),
        "roof_overhang": 0.25,
    },
    {
        "name": "coastal_slate_flat",
        "wall_base": (223, 228, 230),
        "wall_ledge": (192, 198, 204),
        "shutter": (72, 88, 104),
        "window_glass": (48, 64, 78),
        "roof_style": "flat",
        "roof_base": (148, 152, 156),
        "roof_dark": (118, 122, 126),
        "roof_overhang": 0.08,
    },
]


def _compress_pil(img: Image.Image, fmt: str = "JPEG", quality: int = 82) -> Image.Image:
    """Encode a PIL image in-memory to compact bytes and reload for glTF embedding."""
    buf = io.BytesIO()
    if fmt.upper() == "JPEG":
        img.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
    else:
        img.save(buf, format="PNG", optimize=True)
    buf.seek(0)
    out = Image.open(buf)
    out.load()
    return out


def _height_to_normal_map(height: np.ndarray, strength: float = 2.0) -> Image.Image:
    """Convert a normalized [0..1] tileable heightfield into a tangent-space normal map via Sobel."""
    dx = sobel(height, axis=1, mode="wrap") * strength
    dy = sobel(height, axis=0, mode="wrap") * strength
    nx = -dx
    ny = dy
    nz = np.ones_like(height)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    rgb = np.stack(
        [
            ((nx / norm) * 0.5 + 0.5) * 255.0,
            ((ny / norm) * 0.5 + 0.5) * 255.0,
            ((nz / norm) * 0.5 + 0.5) * 255.0,
        ],
        axis=-1,
    )
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")


def _make_facade_pbr(palette: dict, size: int = 512) -> PBRMaterial:
    """
    Generate tileable procedural Kerala coastal facade PBR material:
    - stucco plaster albedo with floor ledges, shuttered windows, and eave AO
    - metallicRoughness map (G=roughness 0.80-0.92 plaster, ~0.35 glass; B=metallic)
    - Sobel tangent-space normal map
    """
    rng = np.random.default_rng(abs(hash(palette["name"])) % (2**32))
    base = np.array(palette["wall_base"], dtype=np.float32)
    ledge = np.array(palette["wall_ledge"], dtype=np.float32)
    shutter = np.array(palette["shutter"], dtype=np.float32)
    glass = np.array(palette["window_glass"], dtype=np.float32)

    # Fine + coarse tileable stucco noise
    coarse = gaussian_filter(rng.normal(0.0, 1.0, (size // 4, size // 4)), sigma=1.4, mode="wrap")
    coarse = np.asarray(
        Image.fromarray(((coarse - coarse.min()) / (np.ptp(coarse) + 1e-6) * 255).astype(np.uint8)).resize(
            (size, size), Image.Resampling.BILINEAR
        ),
        dtype=np.float32,
    ) / 255.0 - 0.5
    fine = rng.normal(0.0, 0.035, (size, size)).astype(np.float32)
    stucco = coarse * 0.08 + fine

    albedo = np.clip(base[None, None, :] * (1.0 + stucco[:, :, None]), 0, 255)
    height = 0.55 + stucco * 0.6
    rough = np.full((size, size), 0.86, dtype=np.float32) + np.clip(stucco * 0.4, -0.06, 0.06)

    # Horizontal floor slab ledge + subtle eave ambient occlusion (1 tile = 1 floor ~3.2m x 6m)
    ledge_h = max(4, int(size * 0.045))
    albedo[:ledge_h, :, :] = ledge
    height[:ledge_h, :] = 0.85
    # Eave AO gradient under the ledge
    ao_h = max(8, int(size * 0.09))
    ao_grad = np.linspace(0.76, 1.0, ao_h)[:, None, None]
    albedo[ledge_h : ledge_h + ao_h, :, :] *= ao_grad

    # Base plinth band
    plinth_h = max(4, int(size * 0.05))
    albedo[-plinth_h:, :, :] *= 0.82
    height[-plinth_h:, :] = 0.72

    # 2 shuttered Kerala windows per 6m x 3.2m facade tile
    win_cols = [(int(size * 0.16), int(size * 0.36)), (int(size * 0.64), int(size * 0.84))]
    w_top = int(size * 0.28)
    w_bot = int(size * 0.72)
    for x0, x1 in win_cols:
        ww = x1 - x0
        sh_w = max(4, int(ww * 0.26))
        # Outer dark recess / sill
        sill_h = max(3, int(size * 0.03))
        albedo[w_bot : w_bot + sill_h, max(0, x0 - 4) : min(size, x1 + 4), :] = ledge * 0.88
        height[w_bot : w_bot + sill_h, max(0, x0 - 4) : min(size, x1 + 4)] = 0.90
        # Glass pane
        albedo[w_top:w_bot, x0 + sh_w : x1 - sh_w, :] = glass
        rough[w_top:w_bot, x0 + sh_w : x1 - sh_w] = 0.35
        height[w_top:w_bot, x0 + sh_w : x1 - sh_w] = 0.18
        # Wooden mullions
        mid_x = (x0 + x1) // 2
        mid_y = (w_top + w_bot) // 2
        albedo[w_top:w_bot, mid_x - 2 : mid_x + 2, :] = shutter * 0.85
        albedo[mid_y - 2 : mid_y + 2, x0 + sh_w : x1 - sh_w, :] = shutter * 0.85
        # Louvered shutters left & right
        albedo[w_top:w_bot, x0 : x0 + sh_w, :] = shutter
        albedo[w_top:w_bot, x1 - sh_w : x1, :] = shutter
        height[w_top:w_bot, x0 : x0 + sh_w] = 0.74
        height[w_top:w_bot, x1 - sh_w : x1] = 0.74
        for ly in range(w_top + 4, w_bot - 2, max(4, size // 64)):
            albedo[ly : ly + 2, x0 + 2 : x0 + sh_w - 2, :] *= 0.78
            albedo[ly : ly + 2, x1 - sh_w + 2 : x1 - 2, :] *= 0.78
            height[ly : ly + 2, x0 + 2 : x0 + sh_w - 2] = 0.60
            height[ly : ly + 2, x1 - sh_w + 2 : x1 - 2] = 0.60
        # Subtle window lintel shade
        albedo[max(0, w_top - 4) : w_top, max(0, x0 - 4) : min(size, x1 + 4), :] = ledge * 0.82
        height[max(0, w_top - 4) : w_top, max(0, x0 - 4) : min(size, x1 + 4)] = 0.88

    albedo_img = _compress_pil(Image.fromarray(np.clip(albedo, 0, 255).astype(np.uint8)), "JPEG", quality=82)

    # Downsample normal & metallicRoughness maps to 256px for compact GLB budget
    aux_sz = min(256, size)
    height_small = np.asarray(
        Image.fromarray((np.clip(height, 0, 1) * 255).astype(np.uint8)).resize((aux_sz, aux_sz), Image.Resampling.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    normal_img = _compress_pil(_height_to_normal_map(height_small, strength=3.0), "JPEG", quality=82)

    rough_small = np.asarray(
        Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).resize((aux_sz, aux_sz), Image.Resampling.BILINEAR),
        dtype=np.uint8,
    )
    mr = np.zeros((aux_sz, aux_sz, 3), dtype=np.uint8)
    mr[:, :, 0] = 255
    mr[:, :, 1] = rough_small
    mr[:, :, 2] = 10  # metallic ~0.04
    mr_img = _compress_pil(Image.fromarray(mr, mode="RGB"), "PNG")

    return PBRMaterial(
        name=f"Facade_{palette['name']}",
        baseColorTexture=albedo_img,
        metallicRoughnessTexture=mr_img,
        normalTexture=normal_img,
        roughnessFactor=1.0,
        metallicFactor=1.0,
    )


def _make_roof_pbr(palette: dict, size: int = 512) -> PBRMaterial:
    """
    Generate tileable procedural roof PBR material:
    - Mangalore terracotta clay-tile courses for `roof_style == "tile"`
    - Weathered concrete slab with subtle seams for `roof_style == "flat"`
    """
    rng = np.random.default_rng((abs(hash(palette["name"])) + 97) % (2**32))
    rbase = np.array(palette["roof_base"], dtype=np.float32)
    rdark = np.array(palette["roof_dark"], dtype=np.float32)

    if palette["roof_style"] == "tile":
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)
        courses_y = 10.0
        cols_x = 12.0
        v_phase = (yy * courses_y) % 1.0
        u_phase = (xx * cols_x + (np.floor(yy * courses_y) % 2.0) * 0.5) % 1.0

        # Barrel/Mangalore tile wave profile + overlap lip
        wave = 0.5 + 0.5 * np.sin(u_phase * 2.0 * math.pi)
        overlap = np.clip(v_phase * 1.15, 0.0, 1.0)
        lip_shadow = np.where(v_phase < 0.14, 0.62 + 0.38 * (v_phase / 0.14), 1.0)

        # Per-tile color variation
        tile_id_y = np.floor(yy * courses_y).astype(np.int32)
        tile_id_x = np.floor(xx * cols_x + (tile_id_y % 2) * 0.5).astype(np.int32)
        tile_var = (((tile_id_x * 37 + tile_id_y * 17) % 13) / 12.0 - 0.5) * 0.22

        height = 0.25 + 0.45 * wave + 0.30 * (1.0 - overlap)
        mix_t = np.clip(0.35 + 0.55 * (1.0 - wave) - tile_var, 0.0, 1.0)
        albedo = (rbase[None, None, :] * (1.0 - mix_t[:, :, None]) + rdark[None, None, :] * mix_t[:, :, None])
        albedo *= lip_shadow[:, :, None]
        albedo += rng.normal(0.0, 5.0, (size, size, 1)).astype(np.float32)
        rough = 0.72 + 0.16 * (1.0 - wave) + rng.normal(0.0, 0.02, (size, size)).astype(np.float32)
        n_strength = 4.2
    else:
        noise = gaussian_filter(rng.normal(0.0, 1.0, (size // 4, size // 4)), sigma=1.6, mode="wrap")
        noise = np.asarray(
            Image.fromarray(((noise - noise.min()) / (np.ptp(noise) + 1e-6) * 255).astype(np.uint8)).resize(
                (size, size), Image.Resampling.BILINEAR
            ),
            dtype=np.float32,
        ) / 255.0 - 0.5
        albedo = rbase[None, None, :] * (1.0 + noise[:, :, None] * 0.22)
        albedo += rng.normal(0.0, 4.0, (size, size, 1)).astype(np.float32)
        height = 0.5 + noise * 0.25
        # Subtle concrete expansion joints
        step = size // 2
        for k in range(0, size, step):
            albedo[k : k + 3, :, :] = rdark * 0.85
            albedo[:, k : k + 3, :] = rdark * 0.85
            height[k : k + 3, :] = 0.25
            height[:, k : k + 3] = 0.25
        rough = 0.82 + noise * 0.10
        n_strength = 2.0

    albedo_img = _compress_pil(Image.fromarray(np.clip(albedo, 0, 255).astype(np.uint8)), "JPEG", quality=82)
    aux_sz = min(256, size)
    height_small = np.asarray(
        Image.fromarray((np.clip(height, 0, 1) * 255).astype(np.uint8)).resize((aux_sz, aux_sz), Image.Resampling.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    normal_img = _compress_pil(_height_to_normal_map(height_small, strength=n_strength), "JPEG", quality=82)

    rough_small = np.asarray(
        Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).resize((aux_sz, aux_sz), Image.Resampling.BILINEAR),
        dtype=np.uint8,
    )
    mr = np.zeros((aux_sz, aux_sz, 3), dtype=np.uint8)
    mr[:, :, 0] = 255
    mr[:, :, 1] = rough_small
    mr[:, :, 2] = 12
    mr_img = _compress_pil(Image.fromarray(mr, mode="RGB"), "PNG")

    return PBRMaterial(
        name=f"Roof_{palette['name']}",
        baseColorTexture=albedo_img,
        metallicRoughnessTexture=mr_img,
        normalTexture=normal_img,
        roughnessFactor=1.0,
        metallicFactor=1.0,
    )


def _assign_building_palette(poly: Polygon, tags: dict) -> int:
    """Deterministically assign one of the 3 coastal Kerala palettes based on centroid + building tag."""
    btype = str(tags.get("building", "")).lower()
    c = poly.centroid
    digest = hashlib.md5(f"{c.x:.1f}:{c.y:.1f}:{btype}".encode("utf-8")).digest()
    bucket = digest[0] % 100
    if btype in ("commercial", "apartments", "warehouse", "industrial", "hospital", "hotel"):
        return 2 if bucket < 55 else (0 if bucket < 82 else 1)
    if bucket < 55:
        return 0
    if bucket < 80:
        return 1
    return 2


def _fetch_overpass_nodes(
    west: float,
    south: float,
    east: float,
    north: float,
    query_clauses: list[str],
) -> list[tuple[float, float, dict]]:
    """Query Overpass API for nodes and return list of (lon, lat, tags)."""
    endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    ]
    clauses_str = "".join(f"{c}({south},{west},{north},{east});" for c in query_clauses)
    ql = f"[out:json][timeout:30];({clauses_str});out;"

    for endpoint in endpoints:
        try:
            resp = requests.post(
                endpoint,
                data={"data": ql},
                headers={"User-Agent": USER_AGENT},
                timeout=35,
            )
            resp.raise_for_status()
            data = resp.json()
            out: list[tuple[float, float, dict]] = []
            for el in data.get("elements", []):
                if el.get("type") == "node" and "lon" in el and "lat" in el:
                    out.append((float(el["lon"]), float(el["lat"]), el.get("tags", {})))
            return out
        except Exception as exc:
            print(f"  [warn] Overpass nodes ({endpoint}) failed: {exc}")
    return []


def _fetch_overpass_polygons(
    west: float,
    south: float,
    east: float,
    north: float,
    query_clauses: list[str],
) -> list[tuple[Polygon, dict]]:
    """Query Overpass API with `out geom;` and a 35s HTTP timeout per mirror."""
    endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    ]
    clauses_str = "".join(f"{c}({south},{west},{north},{east});" for c in query_clauses)
    ql = f"[out:json][timeout:30];({clauses_str});out geom;"

    for endpoint in endpoints:
        try:
            resp = requests.post(
                endpoint,
                data={"data": ql},
                headers={"User-Agent": USER_AGENT},
                timeout=35,
            )
            resp.raise_for_status()
            data = resp.json()
            out: list[tuple[Polygon, dict]] = []
            for el in data.get("elements", []):
                if el.get("type") == "way" and "geometry" in el:
                    coords = [(pt["lon"], pt["lat"]) for pt in el["geometry"]]
                    if len(coords) >= 4:
                        poly = Polygon(coords)
                        if not poly.is_valid:
                            poly = poly.buffer(0)
                        if not poly.is_empty and isinstance(poly, Polygon):
                            out.append((poly, el.get("tags", {})))
            return out
        except Exception as exc:
            print(f"  [warn] Overpass ({endpoint}) failed: {exc}")
    return []


def _build_building_walls_and_roof(
    local_poly: Polygon,
    base_y: float,
    top_y: float,
    overhang_m: float,
) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray] | None,
    tuple[np.ndarray, np.ndarray, np.ndarray] | None,
]:
    """
    Build separate wall quads (metric UVs) and roof triangles (planar UVs, optional overhang)
    in glTF Y-up space: (x, y_up, z=-north).
    """
    # Ensure CCW exterior ring in local (x, north) so wall & roof normals face outward/+Y
    poly = local_poly
    if not poly.exterior.is_ccw:
        poly = Polygon(list(poly.exterior.coords)[::-1])
    coords = np.asarray(poly.exterior.coords, dtype=np.float64)
    if len(coords) < 4:
        return None, None

    wall_verts: list[list[float]] = []
    wall_uvs: list[list[float]] = []
    wall_faces: list[list[int]] = []

    height_m = max(top_y - base_y, 2.0)
    v_top = height_m / 3.2
    for i in range(len(coords) - 1):
        x0, n0 = coords[i]
        x1, n1 = coords[i + 1]
        seg_len = math.hypot(x1 - x0, n1 - n0)
        if seg_len < 0.15:
            continue
        u_end = seg_len / 6.0
        base_idx = len(wall_verts)
        wall_verts.extend([
            [x0, base_y, -n0],
            [x1, base_y, -n1],
            [x1, top_y, -n1],
            [x0, top_y, -n0],
        ])
        wall_uvs.extend([
            [0.0, 0.0],
            [u_end, 0.0],
            [u_end, v_top],
            [0.0, v_top],
        ])
        wall_faces.append([base_idx + 0, base_idx + 1, base_idx + 2])
        wall_faces.append([base_idx + 0, base_idx + 2, base_idx + 3])

    walls_data = None
    if wall_faces:
        walls_data = (
            np.asarray(wall_verts, dtype=np.float64),
            np.asarray(wall_faces, dtype=np.int64),
            np.asarray(wall_uvs, dtype=np.float64),
        )

    roof_data = None
    roof_poly = poly.buffer(overhang_m, join_style=2) if overhang_m > 0.0 else poly
    if isinstance(roof_poly, MultiPolygon):
        roof_poly = max(roof_poly.geoms, key=lambda g: g.area)
    if isinstance(roof_poly, Polygon) and not roof_poly.is_empty and roof_poly.area >= 4.0:
        try:
            r_verts_2d, r_faces = trimesh.creation.triangulate_polygon(roof_poly, engine="earcut")
            if len(r_verts_2d) >= 3 and len(r_faces) >= 1:
                r_verts_3d = np.column_stack([
                    r_verts_2d[:, 0],
                    np.full(len(r_verts_2d), top_y, dtype=np.float64),
                    -r_verts_2d[:, 1],
                ])
                # Planar roof UVs (4m per texture tile)
                r_uvs = np.column_stack([r_verts_3d[:, 0] / 4.0, r_verts_3d[:, 2] / 4.0])
                # Ensure upward +Y triangle winding
                a = r_verts_3d[r_faces[:, 0]]
                b = r_verts_3d[r_faces[:, 1]]
                c = r_verts_3d[r_faces[:, 2]]
                normals_y = np.cross(b - a, c - a)[:, 1]
                r_faces_fixed = r_faces.copy()
                flip_mask = normals_y < 0.0
                if np.any(flip_mask):
                    r_faces_fixed[flip_mask] = r_faces_fixed[flip_mask][:, [0, 2, 1]]
                roof_data = (r_verts_3d, r_faces_fixed.astype(np.int64), r_uvs)
        except Exception:
            roof_data = None

    return walls_data, roof_data


def _concat_uv_parts(
    parts: list[tuple[np.ndarray, np.ndarray, np.ndarray]],
    material: PBRMaterial,
) -> Optional[trimesh.Trimesh]:
    """Concatenate (verts, faces, uvs) tuples into a single textured Trimesh."""
    if not parts:
        return None
    all_v = []
    all_f = []
    all_uv = []
    offset = 0
    for v, f, uv in parts:
        all_v.append(v)
        all_f.append(f + offset)
        all_uv.append(uv)
        offset += len(v)
    return trimesh.Trimesh(
        vertices=np.vstack(all_v),
        faces=np.vstack(all_f),
        visual=TextureVisuals(uv=np.vstack(all_uv), material=material),
        process=False,
    )


def build_osm_buildings(
    west: float,
    south: float,
    east: float,
    north: float,
    half_m: float,
    wgs_to_local: pyproj.Transformer,
    local_to_3857: pyproj.Transformer,
    dem_interp: RegularGridInterpolator,
    min_elev: float,
    textured: bool = True,
) -> tuple[dict[str, trimesh.Trimesh], list[Polygon]]:
    """
    Fetch OSM building footprints, clip to diorama bounds, snap to DEM, and extrude.
    Returns (named_meshes_dict, local_footprint_polygons) so trees can reuse footprints for masking.
    """
    items = _fetch_overpass_polygons(west, south, east, north, ['way["building"]'])
    if not items:
        return {}, []

    clip_rect = shapely_box(-half_m + 1.0, -half_m + 1.0, half_m - 1.0, half_m - 1.0)
    local_footprints: list[Polygon] = []

    def _to_local_poly(geom) -> list[Polygon]:
        polys = [geom] if isinstance(geom, Polygon) else []
        out = []
        for p in polys:
            ext_x, ext_y = wgs_to_local.transform(*zip(*p.exterior.coords))
            lp = Polygon(list(zip(ext_x, ext_y)))
            if not lp.is_valid:
                lp = lp.buffer(0)
            clipped = lp.intersection(clip_rect)
            if clipped.is_empty:
                continue
            if isinstance(clipped, Polygon) and clipped.area >= 9.0:
                out.append(clipped)
            elif isinstance(clipped, MultiPolygon):
                for sub in clipped.geoms:
                    if sub.area >= 9.0:
                        out.append(sub)
        return out

    if not textured:
        meshes: list[trimesh.Trimesh] = []
        for geom, tags in items:
            height_m = _parse_building_height(tags)
            for local_poly in _to_local_poly(geom):
                local_footprints.append(local_poly)
                coords = np.asarray(local_poly.exterior.coords)
                mx, my = local_to_3857.transform(coords[:, 0], coords[:, 1])
                elevs = dem_interp(np.column_stack([my, mx]))
                base_y = float(np.min(elevs)) - min_elev - 1.5
                top_y = float(np.max(elevs)) - min_elev + height_m
                extrude_h = max(top_y - base_y, 2.5)
                try:
                    m = trimesh.creation.extrude_polygon(local_poly, height=extrude_h)
                except Exception:
                    continue
                v = m.vertices.copy()
                m.vertices = np.column_stack([v[:, 0], base_y + v[:, 2], -v[:, 1]])
                meshes.append(m)
        if not meshes:
            return {}, local_footprints
        combined = trimesh.util.concatenate(meshes)
        combined.visual.material = PBRMaterial(
            name="OSMBuildings",
            baseColorFactor=[232, 224, 210, 255],
            roughnessFactor=0.85,
            metallicFactor=0.05,
        )
        return {"osm_buildings": combined}, local_footprints

    wall_buckets: list[list[tuple[np.ndarray, np.ndarray, np.ndarray]]] = [[] for _ in BUILDING_PALETTES]
    roof_buckets: list[list[tuple[np.ndarray, np.ndarray, np.ndarray]]] = [[] for _ in BUILDING_PALETTES]

    for geom, tags in items:
        height_m = _parse_building_height(tags)
        for local_poly in _to_local_poly(geom):
            local_footprints.append(local_poly)
            coords = np.asarray(local_poly.exterior.coords)
            mx, my = local_to_3857.transform(coords[:, 0], coords[:, 1])
            elevs = dem_interp(np.column_stack([my, mx]))
            base_y = float(np.min(elevs)) - min_elev - 1.5
            top_y = float(np.max(elevs)) - min_elev + height_m
            if top_y - base_y < 2.5:
                top_y = base_y + 2.5

            p_idx = _assign_building_palette(local_poly, tags)
            overhang_m = float(BUILDING_PALETTES[p_idx]["roof_overhang"])
            w_data, r_data = _build_building_walls_and_roof(local_poly, base_y, top_y, overhang_m)
            if w_data is not None:
                wall_buckets[p_idx].append(w_data)
            if r_data is not None:
                roof_buckets[p_idx].append(r_data)

    out_meshes: dict[str, trimesh.Trimesh] = {}
    for p_idx, palette in enumerate(BUILDING_PALETTES):
        if wall_buckets[p_idx]:
            facade_mat = _make_facade_pbr(palette, size=512)
            wall_mesh = _concat_uv_parts(wall_buckets[p_idx], facade_mat)
            if wall_mesh is not None:
                out_meshes[f"osm_buildings_walls_{palette['name']}"] = wall_mesh
        if roof_buckets[p_idx]:
            roof_mat = _make_roof_pbr(palette, size=512)
            roof_mesh = _concat_uv_parts(roof_buckets[p_idx], roof_mat)
            if roof_mesh is not None:
                out_meshes[f"osm_buildings_roofs_{palette['name']}"] = roof_mesh

    return out_meshes, local_footprints


def build_osm_water(
    west: float,
    south: float,
    east: float,
    north: float,
    half_m: float,
    wgs_to_local: pyproj.Transformer,
    local_to_3857: pyproj.Transformer,
    dem_interp: RegularGridInterpolator,
    min_elev: float,
) -> tuple[Optional[trimesh.Trimesh], list[Polygon]]:
    """Fetch OSM water polygons (backwaters, rivers, ponds) and add glossy water surface."""
    items = _fetch_overpass_polygons(
        west, south, east, north, ['way["natural"="water"]', 'way["waterway"="riverbank"]']
    )
    if not items:
        return None, []

    clip_rect = shapely_box(-half_m + 0.5, -half_m + 0.5, half_m - 0.5, half_m - 0.5)
    meshes: list[trimesh.Trimesh] = []
    water_polys: list[Polygon] = []

    for geom, _ in items:
        ext_x, ext_y = wgs_to_local.transform(*zip(*geom.exterior.coords))
        lp = Polygon(list(zip(ext_x, ext_y)))
        if not lp.is_valid:
            lp = lp.buffer(0)
        clipped = lp.intersection(clip_rect)
        if clipped.is_empty:
            continue
        sub_polys = [clipped] if isinstance(clipped, Polygon) else (list(clipped.geoms) if isinstance(clipped, MultiPolygon) else [])
        for sp in sub_polys:
            if sp.area < 25.0:
                continue
            water_polys.append(sp)
            c = sp.centroid
            mx, my = local_to_3857.transform(c.x, c.y)
            w_elev = float(dem_interp([[my, mx]])[0]) - min_elev + 0.18
            try:
                m = trimesh.creation.extrude_polygon(sp, height=0.25)
            except Exception:
                continue
            v = m.vertices.copy()
            m.vertices = np.column_stack([v[:, 0], w_elev + v[:, 2], -v[:, 1]])
            meshes.append(m)

    if not meshes:
        return None, water_polys

    combined = trimesh.util.concatenate(meshes)
    combined.visual.material = PBRMaterial(
        name="OSMWater",
        baseColorFactor=[28, 96, 128, 210],
        roughnessFactor=0.18,
        metallicFactor=0.25,
        alphaMode="BLEND",
    )
    return combined, water_polys


def _make_palm_geometry(
    x: float,
    y_base: float,
    z: float,
    height: float,
    yaw: float,
    lean: float,
    rng: np.random.Generator,
) -> tuple[trimesh.Trimesh, trimesh.Trimesh]:
    """Low-poly curved coconut palm: 5-segment tapered trunk + 6-7 arched frond triangles."""
    n_seg = 5
    sides = 5
    trunk_v = []
    trunk_f = []
    cos_y, sin_y = math.cos(yaw), math.sin(yaw)

    for s in range(n_seg + 1):
        t = s / float(n_seg)
        r = (0.34 * (1.0 - 0.62 * t)) * (height / 11.0)
        curve = lean * (t * t)
        cx = x + cos_y * curve
        cz = z + sin_y * curve
        cy = y_base + height * t
        for k in range(sides):
            ang = 2.0 * math.pi * k / sides
            trunk_v.append([cx + math.cos(ang) * r, cy, cz + math.sin(ang) * r])

    for s in range(n_seg):
        for k in range(sides):
            k1 = (k + 1) % sides
            i0 = s * sides + k
            i1 = s * sides + k1
            i2 = (s + 1) * sides + k1
            i3 = (s + 1) * sides + k
            trunk_f.append([i0, i1, i2])
            trunk_f.append([i0, i2, i3])

    top_x = x + cos_y * lean
    top_z = z + sin_y * lean
    top_y = y_base + height

    n_fronds = int(rng.integers(6, 8))
    frond_v = []
    frond_f = []
    for i in range(n_fronds):
        f_ang = yaw + (2.0 * math.pi * i / n_fronds) + float(rng.uniform(-0.22, 0.22))
        f_len = height * float(rng.uniform(0.38, 0.52))
        f_w = f_len * 0.22
        fx, fz = math.cos(f_ang), math.sin(f_ang)
        px, pz = -fz, fx
        mid_rise = f_len * float(rng.uniform(0.18, 0.34))
        tip_drop = f_len * float(rng.uniform(-0.42, -0.18))

        b = len(frond_v)
        # Base at crown, left/right mid-arch, drooping tip
        frond_v.extend([
            [top_x, top_y, top_z],
            [top_x + fx * (f_len * 0.52) + px * f_w, top_y + mid_rise, top_z + fz * (f_len * 0.52) + pz * f_w],
            [top_x + fx * (f_len * 0.52) - px * f_w, top_y + mid_rise, top_z + fz * (f_len * 0.52) - pz * f_w],
            [top_x + fx * f_len, top_y + tip_drop, top_z + fz * f_len],
        ])
        frond_f.append([b + 0, b + 1, b + 2])
        frond_f.append([b + 1, b + 3, b + 2])
        # Backface so fronds read from below too
        frond_f.append([b + 0, b + 2, b + 1])
        frond_f.append([b + 1, b + 2, b + 3])

    return (
        trimesh.Trimesh(vertices=np.asarray(trunk_v), faces=np.asarray(trunk_f), process=False),
        trimesh.Trimesh(vertices=np.asarray(frond_v), faces=np.asarray(frond_f), process=False),
    )


def _make_canopy_tree_geometry(
    x: float,
    y_base: float,
    z: float,
    height: float,
    yaw: float,
    rng: np.random.Generator,
) -> tuple[trimesh.Trimesh, trimesh.Trimesh]:
    """Low-poly tropical canopy tree: tapered trunk + faceted double crown (subdivisions=1)."""
    trunk_h = height * 0.48
    sides = 5
    r0 = 0.42 * (height / 9.5)
    r1 = r0 * 0.55
    trunk_v = []
    trunk_f = []
    for k in range(sides):
        ang = yaw + 2.0 * math.pi * k / sides
        trunk_v.append([x + math.cos(ang) * r0, y_base, z + math.sin(ang) * r0])
    for k in range(sides):
        ang = yaw + 2.0 * math.pi * k / sides
        trunk_v.append([x + math.cos(ang) * r1, y_base + trunk_h, z + math.sin(ang) * r1])
    for k in range(sides):
        k1 = (k + 1) % sides
        trunk_f.append([k, k1, sides + k1])
        trunk_f.append([k, sides + k1, sides + k])

    # Main crown (flattened icosphere)
    crown_r = height * float(rng.uniform(0.32, 0.42))
    c1 = trimesh.creation.icosphere(subdivisions=1, radius=crown_r)
    v1 = c1.vertices.copy()
    v1[:, 1] *= 0.72
    v1[:, 0] += x
    v1[:, 1] += y_base + trunk_h + crown_r * 0.45
    v1[:, 2] += z
    c1.vertices = v1

    # Secondary offset crown for fuller tropical silhouette
    off_ang = float(rng.uniform(0, 2.0 * math.pi))
    c2 = trimesh.creation.icosphere(subdivisions=1, radius=crown_r * 0.72)
    v2 = c2.vertices.copy()
    v2[:, 1] *= 0.68
    v2[:, 0] += x + math.cos(off_ang) * crown_r * 0.55
    v2[:, 1] += y_base + trunk_h + crown_r * 0.75
    v2[:, 2] += z + math.sin(off_ang) * crown_r * 0.55
    c2.vertices = v2

    foliage = trimesh.util.concatenate([c1, c2])
    return (
        trimesh.Trimesh(vertices=np.asarray(trunk_v), faces=np.asarray(trunk_f), process=False),
        foliage,
    )


def build_procedural_trees(
    west: float,
    south: float,
    east: float,
    north: float,
    half_m: float,
    wgs_to_local: pyproj.Transformer,
    local_to_3857: pyproj.Transformer,
    dem_interp: RegularGridInterpolator,
    min_elev: float,
    sat_img: Image.Image,
    building_polys: list[Polygon],
    water_polys: list[Polygon],
    max_trees: int = 450,
    seed: int = 42,
    min_spacing_m: float = 11.5,
) -> tuple[Optional[trimesh.Trimesh], Optional[trimesh.Trimesh]]:
    """
    Populate terrain-constrained procedural Kerala trees merged into 2 meshes (`tree_trunks`, `tree_foliage`):
    - Sources: OSM `node["natural"="tree"]`, OSM forest/wood/park polygons, Esri satellite green pixels
    - Exclusions: DEM elevation sea/surf threshold, dilated satellite water/teal/surf mask,
      buffered buildings (2.0m), buffered OSM water (6.0m), 12m border margin
    """
    rng = np.random.default_rng(seed)
    border = 12.0
    limit = half_m - border

    # Compute terrain relief on a coarse grid to pick coastal cliff vs flat backwater elevation threshold
    coarse_xs = np.linspace(-half_m, half_m, 48)
    coarse_norths = np.linspace(half_m, -half_m, 48)
    cg_x, cg_n = np.meshgrid(coarse_xs, coarse_norths)
    c_mx, c_my = local_to_3857.transform(cg_x.ravel(), cg_n.ravel())
    c_elev = dem_interp(np.column_stack([c_my, c_mx]))
    terrain_max_elev = float(np.max(c_elev))
    terrain_relief = terrain_max_elev - min_elev
    if terrain_relief > 12.0:
        elev_thresh_m = max(4.0, min_elev + 3.0)
    else:
        elev_thresh_m = 1.0

    # Pre-downsample satellite image for fast ocean/vegetation masking & sampling
    sat_small_px = 384
    sat_arr = np.asarray(sat_img.resize((sat_small_px, sat_small_px), Image.Resampling.BILINEAR), dtype=np.int16)
    R, G, B = sat_arr[:, :, 0], sat_arr[:, :, 1], sat_arr[:, :, 2]

    # Strict satellite water mask: blue water, teal/turquoise ocean water, bright sandy surf/foam
    blue_mask = B > R + 6
    teal_mask = (G > R + 10) & (B > R - 5) & (G - B < 25)
    rgb_min = np.minimum(np.minimum(R, G), B)
    rgb_max = np.maximum(np.maximum(R, G), B)
    surf_mask = (rgb_min > 165) & ((rgb_max - rgb_min) < 35)
    raw_water_mask = blue_mask | teal_mask | surf_mask

    # Morphological dilation (6px radius) so trees never sit on the shoreline or in surf
    dilate_r = 6
    yy, xx = np.ogrid[-dilate_r : dilate_r + 1, -dilate_r : dilate_r + 1]
    disk = (xx * xx + yy * yy) <= (dilate_r * dilate_r)
    ocean_mask = binary_dilation(raw_water_mask, structure=disk)

    # Strict dark/olive tropical canopy vegetation color (never cyan/teal water or sandy beach)
    veg_mask = (
        (G > R + 10)
        & (G > B + 15)
        & (G >= 35)
        & (G <= 165)
        & (R < 130)
        & (B < 105)
        & (~ocean_mask)
    )

    def _is_ocean(lx: float, lnorth: float) -> bool:
        u = (lx + half_m) / (2.0 * half_m)
        v = (half_m - lnorth) / (2.0 * half_m)
        px = int(np.clip(u * sat_small_px, 0, sat_small_px - 1))
        py = int(np.clip(v * sat_small_px, 0, sat_small_px - 1))
        return bool(ocean_mask[py, px])

    # Build STRtree exclusion masks
    bldg_buffers = [p.buffer(2.0) for p in building_polys if not p.is_empty]
    water_buffers = [p.buffer(6.0) for p in water_polys if not p.is_empty]
    bldg_tree = STRtree(bldg_buffers) if bldg_buffers else None
    water_tree = STRtree(water_buffers) if water_buffers else None

    rej_border = 0
    rej_sat_water = 0
    rej_elev = 0
    rej_bldg = 0
    rej_osm_water = 0
    rej_spacing = 0

    def _check_exclusion(lx: float, lnorth: float, elev_m: float) -> bool:
        nonlocal rej_border, rej_sat_water, rej_elev, rej_bldg, rej_osm_water
        if abs(lx) > limit or abs(lnorth) > limit:
            rej_border += 1
            return True
        if elev_m <= elev_thresh_m:
            rej_elev += 1
            return True
        if _is_ocean(lx, lnorth):
            rej_sat_water += 1
            return True
        pt = Point(lx, lnorth)
        if water_tree is not None and len(water_tree.query(pt, predicate="intersects")) > 0:
            rej_osm_water += 1
            return True
        if bldg_tree is not None and len(bldg_tree.query(pt, predicate="intersects")) > 0:
            rej_bldg += 1
            return True
        return False

    candidates: list[tuple[float, float]] = []

    # Source 1: OSM individual trees
    tree_nodes = _fetch_overpass_nodes(west, south, east, north, ['node["natural"="tree"]'])
    for lon, lat, _ in tree_nodes:
        lx, lnorth = wgs_to_local.transform(lon, lat)
        candidates.append((float(lx), float(lnorth)))

    # Source 2: OSM forest / wood / park polygons (jittered interior sampling)
    green_polys = _fetch_overpass_polygons(
        west, south, east, north,
        ['way["landuse"="forest"]', 'way["natural"="wood"]', 'way["leisure"="park"]'],
    )
    clip_rect = shapely_box(-limit, -limit, limit, limit)
    for geom, _ in green_polys:
        ext_x, ext_y = wgs_to_local.transform(*zip(*geom.exterior.coords))
        lp = Polygon(list(zip(ext_x, ext_y)))
        if not lp.is_valid:
            lp = lp.buffer(0)
        clipped = lp.intersection(clip_rect)
        if clipped.is_empty:
            continue
        subs = [clipped] if isinstance(clipped, Polygon) else (list(clipped.geoms) if isinstance(clipped, MultiPolygon) else [])
        for sp in subs:
            minx, miny, maxx, maxy = sp.bounds
            n_try = int(min(180, max(6, sp.area / 180.0)))
            for _ in range(n_try):
                rx = float(rng.uniform(minx, maxx))
                ry = float(rng.uniform(miny, maxy))
                if sp.contains(Point(rx, ry)):
                    candidates.append((rx, ry))

    # Source 3: Esri satellite green-pixel sampling (ExG)
    ys_veg, xs_veg = np.where(veg_mask)
    if len(xs_veg) > 0:
        n_sat = min(max_trees * 6, len(xs_veg))
        pick = rng.choice(len(xs_veg), size=n_sat, replace=False)
        px_to_m = (2.0 * half_m) / float(sat_small_px)
        for idx in pick:
            px = float(xs_veg[idx]) + float(rng.uniform(-0.5, 0.5))
            py = float(ys_veg[idx]) + float(rng.uniform(-0.5, 0.5))
            lx = -half_m + px * px_to_m
            lnorth = half_m - py * px_to_m
            candidates.append((lx, lnorth))

    # Filter exclusions & enforce minimum spacing (batch DEM lookup for all candidates)
    accepted: list[tuple[float, float]] = []
    accepted_elevs: list[float] = []
    if candidates:
        cand_arr = np.asarray(candidates, dtype=np.float64)
        cand_mx, cand_my = local_to_3857.transform(cand_arr[:, 0], cand_arr[:, 1])
        cand_elevs = dem_interp(np.column_stack([cand_my, cand_mx]))
    else:
        cand_elevs = np.array([], dtype=np.float64)

    for idx_c, (lx, lnorth) in enumerate(candidates):
        if len(accepted) >= max_trees:
            break
        elev_m = float(cand_elevs[idx_c])
        if _check_exclusion(lx, lnorth, elev_m):
            continue
        if accepted:
            dists = np.hypot(
                np.array([p[0] for p in accepted]) - lx,
                np.array([p[1] for p in accepted]) - lnorth,
            )
            if float(np.min(dists)) < min_spacing_m:
                rej_spacing += 1
                continue
        accepted.append((lx, lnorth))
        accepted_elevs.append(elev_m)

    if not accepted:
        print(
            f"      -> Procedural trees: 0 placed (candidates={len(candidates)}, relief={terrain_relief:.1f}m, "
            f"elev_thresh={elev_thresh_m:.1f}m; rejected: elev={rej_elev}, sat_water={rej_sat_water}, "
            f"osm_water={rej_osm_water}, bldg={rej_bldg}, border={rej_border}, spacing={rej_spacing})"
        )
        return None, None

    print(
        f"      -> Procedural trees: {len(accepted)} placed (OSM nodes={len(tree_nodes)}, "
        f"green polys={len(green_polys)}, veg px={len(xs_veg)}, "
        f"DEM elev=[{min(accepted_elevs):.2f}m, {max(accepted_elevs):.2f}m], "
        f"relief={terrain_relief:.1f}m, thresh={elev_thresh_m:.1f}m; "
        f"rejected: elev={rej_elev}, sat_water={rej_sat_water}, "
        f"osm_water={rej_osm_water}, bldg={rej_bldg}, border={rej_border}, spacing={rej_spacing})"
    )

    trunk_meshes: list[trimesh.Trimesh] = []
    foliage_meshes: list[trimesh.Trimesh] = []

    elevs = np.asarray(accepted_elevs, dtype=np.float64)

    for i, (lx, lnorth) in enumerate(accepted):
        y_base = float(elevs[i]) - min_elev - 0.3
        z = -lnorth
        yaw = float(rng.uniform(0.0, 2.0 * math.pi))
        if rng.random() < 0.60:
            height = float(rng.uniform(9.5, 14.5))
            lean = float(rng.uniform(1.0, 2.6))
            tm, fm = _make_palm_geometry(lx, y_base, z, height, yaw, lean, rng)
        else:
            height = float(rng.uniform(6.5, 11.5))
            tm, fm = _make_canopy_tree_geometry(lx, y_base, z, height, yaw, rng)
        trunk_meshes.append(tm)
        foliage_meshes.append(fm)

    trunks_all = trimesh.util.concatenate(trunk_meshes)
    trunks_all.visual.material = PBRMaterial(
        name="TreeTrunks",
        baseColorFactor=[112, 86, 62, 255],
        roughnessFactor=0.90,
        metallicFactor=0.0,
    )
    foliage_all = trimesh.util.concatenate(foliage_meshes)
    foliage_all.visual.material = PBRMaterial(
        name="TreeFoliage",
        baseColorFactor=[62, 118, 48, 255],
        roughnessFactor=0.86,
        metallicFactor=0.0,
    )
    return trunks_all, foliage_all


def attach_landmark(
    scene: trimesh.Scene,
    landmark_path: Path,
    landmark_lat: float,
    landmark_lon: float,
    scale: float,
    wgs_to_local: pyproj.Transformer,
    local_to_3857: pyproj.Transformer,
    dem_interp: RegularGridInterpolator,
    min_elev: float,
) -> None:
    """Load external hero .glb landmark, snap its base onto exact DEM elevation, and add to scene."""
    if not landmark_path.exists():
        raise FileNotFoundError(f"Landmark GLB not found: {landmark_path}")

    lm_scene = trimesh.load(str(landmark_path), force="scene")
    bounds = lm_scene.bounds
    if bounds is None:
        raise ValueError(f"Landmark GLB has empty bounds: {landmark_path}")

    center_xz = (bounds[0] + bounds[1]) * 0.5
    min_y = bounds[0][1]

    lx, lnorth = wgs_to_local.transform(landmark_lon, landmark_lat)
    mx, my = local_to_3857.transform(lx, lnorth)
    elev_y = float(dem_interp([[my, mx]])[0]) - min_elev

    # Transform: center X/Z at 0, place min_y at 0, scale, then translate to (lx, elev_y, -lnorth)
    T_center = trimesh.transformations.translation_matrix([-center_xz[0], -min_y, -center_xz[2]])
    T_scale = trimesh.transformations.scale_matrix(scale)
    T_place = trimesh.transformations.translation_matrix([lx, elev_y, -lnorth])
    M = T_place @ T_scale @ T_center

    for name, geom in lm_scene.geometry.items():
        g_copy = geom.copy()
        g_copy.apply_transform(M)
        scene.add_geometry(g_copy, node_name=f"landmark_{name}")


def build_diorama(
    center_lon: float,
    center_lat: float,
    output_path: Path,
    size_m: float = 1500.0,
    grid_n: int = 160,
    landmark: Optional[Path] = None,
    landmark_lat: Optional[float] = None,
    landmark_lon: Optional[float] = None,
    landmark_scale: float = 1.0,
    textured_buildings: bool = True,
    trees: bool = True,
    max_trees: int = 450,
    tree_seed: int = 42,
    sat_px: int = 1920,
) -> Path:
    """Reconstruct a single 3D terrain + satellite + OSM buildings + trees .glb diorama."""
    half_m = size_m / 2.0
    wgs_to_local, local_to_wgs, local_to_3857, _ = make_local_transformers(center_lon, center_lat)

    west, south = local_to_wgs.transform(-half_m, -half_m)
    east, north = local_to_wgs.transform(half_m, half_m)

    print(f"Building diorama at ({center_lon:.4f}, {center_lat:.4f}), bbox=[{west:.5f}, {south:.5f}, {east:.5f}, {north:.5f}]")
    print("  1/5 Fetching Terrarium DEM elevation tiles...")
    dem_interp, _, _ = decode_terrarium_dem(west, south, east, north, zoom=14)

    print(f"  2/5 Fetching Esri World Imagery satellite tiles ({sat_px}px)...")
    sat_img = fetch_satellite_texture(west, south, east, north, zoom=17, target_px=sat_px)

    print("  3/5 Building terrain mesh + diorama skirt...")
    terrain_mesh, skirt_mesh, min_elev = build_terrain_and_skirt(
        half_m=half_m,
        grid_n=grid_n,
        dem_interp=dem_interp,
        local_to_3857=local_to_3857,
        sat_image=sat_img,
    )

    scene = trimesh.Scene()
    scene.add_geometry(terrain_mesh, node_name="terrain")
    scene.add_geometry(skirt_mesh, node_name="diorama_skirt")

    print(f"  4/5 Fetching & extruding OSM buildings (textured={textured_buildings}) + water...")
    building_meshes, building_polys = build_osm_buildings(
        west=west,
        south=south,
        east=east,
        north=north,
        half_m=half_m,
        wgs_to_local=wgs_to_local,
        local_to_3857=local_to_3857,
        dem_interp=dem_interp,
        min_elev=min_elev,
        textured=textured_buildings,
    )
    if building_meshes:
        total_v = sum(len(m.vertices) for m in building_meshes.values())
        total_f = sum(len(m.faces) for m in building_meshes.values())
        print(f"      -> Buildings: {len(building_meshes)} meshes, {len(building_polys)} footprints, {total_v} verts, {total_f} faces")
        for node_name, mesh in building_meshes.items():
            scene.add_geometry(mesh, node_name=node_name)
    else:
        print("      -> No OSM buildings found in bbox.")

    water_mesh, water_polys = build_osm_water(
        west=west,
        south=south,
        east=east,
        north=north,
        half_m=half_m,
        wgs_to_local=wgs_to_local,
        local_to_3857=local_to_3857,
        dem_interp=dem_interp,
        min_elev=min_elev,
    )
    if water_mesh is not None:
        print(f"      -> Water polygons mesh: {len(water_mesh.vertices)} verts, {len(water_mesh.faces)} faces")
        scene.add_geometry(water_mesh, node_name="osm_water")

    if trees:
        print(f"  5/5 Generating terrain-constrained procedural trees (max={max_trees}, seed={tree_seed})...")
        trunks_mesh, foliage_mesh = build_procedural_trees(
            west=west,
            south=south,
            east=east,
            north=north,
            half_m=half_m,
            wgs_to_local=wgs_to_local,
            local_to_3857=local_to_3857,
            dem_interp=dem_interp,
            min_elev=min_elev,
            sat_img=sat_img,
            building_polys=building_polys,
            water_polys=water_polys,
            max_trees=max_trees,
            seed=tree_seed,
        )
        if trunks_mesh is not None and foliage_mesh is not None:
            print(
                f"      -> tree_trunks: {len(trunks_mesh.vertices)}v/{len(trunks_mesh.faces)}f, "
                f"tree_foliage: {len(foliage_mesh.vertices)}v/{len(foliage_mesh.faces)}f"
            )
            scene.add_geometry(trunks_mesh, node_name="tree_trunks")
            scene.add_geometry(foliage_mesh, node_name="tree_foliage")
        else:
            print("      -> No valid tree positions found.")
    else:
        print("  5/5 Skipping procedural trees (--no-trees).")

    if landmark is not None:
        l_lat = landmark_lat if landmark_lat is not None else center_lat
        l_lon = landmark_lon if landmark_lon is not None else center_lon
        print(f"  [+] Snapping landmark {landmark} at ({l_lon:.5f}, {l_lat:.5f}) scale={landmark_scale}...")
        attach_landmark(
            scene=scene,
            landmark_path=landmark,
            landmark_lat=l_lat,
            landmark_lon=l_lon,
            scale=landmark_scale,
            wgs_to_local=wgs_to_local,
            local_to_3857=local_to_3857,
            dem_interp=dem_interp,
            min_elev=min_elev,
        )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    glb_bytes = scene.export(file_type="glb")
    output_path.write_bytes(glb_bytes)
    size_mb = len(glb_bytes) / (1024.0 * 1024.0)
    print(f"  [ok] Exported {output_path} ({size_mb:.2f} MB)")
    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build terrain-constrained 3D .glb dioramas for TripMate.")
    parser.add_argument(
        "--stop",
        choices=list(PRESET_STOPS.keys()),
        help="Preset destination stop to build (kochi, varkala, alleppey).",
    )
    parser.add_argument("--all", action="store_true", help="Build all preset stops (kochi, varkala, alleppey).")
    parser.add_argument("--output", type=Path, help="Output .glb file path (for single stop).")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR, help="Output directory for --all.")
    parser.add_argument("--size-m", type=float, default=1500.0, help="Bounding box size in meters (default: 1500).")
    parser.add_argument("--grid-n", type=int, default=160, help="Terrain grid resolution per side (default: 160).")
    parser.add_argument(
        "--textured-buildings",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Use procedural PBR textured walls and roofs for OSM buildings (default: on).",
    )
    parser.add_argument(
        "--trees",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Populate terrain-constrained procedural trees (default: on).",
    )
    parser.add_argument("--max-trees", type=int, default=450, help="Maximum procedural trees per diorama (default: 450).")
    parser.add_argument("--tree-seed", type=int, default=42, help="Random seed for procedural trees (default: 42).")
    parser.add_argument("--sat-px", type=int, default=1920, help="Satellite texture size in pixels (default: 1920).")
    parser.add_argument("--landmark", type=Path, default=None, help="Optional hero .glb landmark to snap onto terrain.")
    parser.add_argument("--lat", type=float, default=None, help="Latitude for --landmark (or custom center without --stop).")
    parser.add_argument("--lon", type=float, default=None, help="Longitude for --landmark (or custom center without --stop).")
    parser.add_argument("--scale", type=float, default=1.0, help="Uniform scale for --landmark (default: 1.0).")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    if args.all:
        for slug, info in PRESET_STOPS.items():
            out_path = args.output_dir / f"{slug}.glb"
            build_diorama(
                center_lon=float(info["lon"]),
                center_lat=float(info["lat"]),
                output_path=out_path,
                size_m=args.size_m,
                grid_n=args.grid_n,
                textured_buildings=args.textured_buildings,
                trees=args.trees,
                max_trees=args.max_trees,
                tree_seed=args.tree_seed,
                sat_px=args.sat_px,
            )
        return 0

    if args.stop:
        info = PRESET_STOPS[args.stop]
        out_path = args.output or (args.output_dir / f"{args.stop}.glb")
        build_diorama(
            center_lon=float(info["lon"]),
            center_lat=float(info["lat"]),
            output_path=out_path,
            size_m=args.size_m,
            grid_n=args.grid_n,
            landmark=args.landmark,
            landmark_lat=args.lat,
            landmark_lon=args.lon,
            landmark_scale=args.scale,
            textured_buildings=args.textured_buildings,
            trees=args.trees,
            max_trees=args.max_trees,
            tree_seed=args.tree_seed,
            sat_px=args.sat_px,
        )
        return 0

    if args.lat is not None and args.lon is not None and args.output is not None:
        build_diorama(
            center_lon=args.lon,
            center_lat=args.lat,
            output_path=args.output,
            size_m=args.size_m,
            grid_n=args.grid_n,
            landmark=args.landmark,
            landmark_lat=args.lat,
            landmark_lon=args.lon,
            landmark_scale=args.scale,
            textured_buildings=args.textured_buildings,
            trees=args.trees,
            max_trees=args.max_trees,
            tree_seed=args.tree_seed,
            sat_px=args.sat_px,
        )
        return 0

    print("Error: specify --all, --stop <name>, or (--lat, --lon, --output).", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
