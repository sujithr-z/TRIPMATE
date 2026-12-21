/**
 * DestinationScene — immersive 3D view for a destination place.
 *
 * Mode A — ComfyUI/TripoSR (when backend is running):
 *   Snapshots the MapLibre canvas, sends it to /api/3d/generate, and renders
 *   the returned GLB with Three.js orbit controls.
 *
 * Mode B — Procedural (always available):
 *   Builds a landscape from lat/lng + place name using Three.js geometry.
 *   Used automatically when ComfyUI is not running (silent fallback).
 *
 * Falls back to a plain gradient card if WebGL is unavailable.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { TripPlace } from "@/lib/trip";
import { use3DScene } from "@/hooks/use-3d-scene";

// ---------------------------------------------------------------------------
// Helpers shared by both modes
// ---------------------------------------------------------------------------

function seededRng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >> 7;
    h ^= h << 17;
    return (h >>> 0) / 0xffffffff;
  };
}

function terrainHeight(x: number, z: number, rng: () => number, scale = 1): number {
  const nx = x * 0.3 * scale;
  const nz = z * 0.3 * scale;
  return (
    Math.sin(nx * 1.2 + rng() * 0.5) * 0.9 +
    Math.sin(nz * 1.8 + rng() * 0.5) * 0.6 +
    Math.sin((nx + nz) * 0.9 + rng() * 0.3) * 0.4
  );
}

function classifyPlace(name: string, lat: number, lng: number): "coast" | "hills" | "city" {
  const lower = name.toLowerCase();
  if (
    lower.includes("beach") || lower.includes("coast") || lower.includes("bay") ||
    lower.includes("lake") || lower.includes("backwater") || lower.includes("sea") ||
    lower.includes("river") || lower.includes("dam") || lower.includes("fishing") ||
    (lat < 15 && lng > 73 && lng < 78)
  ) return "coast";
  if (
    lower.includes("hill") || lower.includes("mountain") || lower.includes("peak") ||
    lower.includes("munnar") || lower.includes("tea") || lower.includes("forest") ||
    lower.includes("national park") || lower.includes("wildlife")
  ) return "hills";
  return "city";
}

function palette(type: "coast" | "hills" | "city") {
  if (type === "coast") return {
    skyTop: 0x87ceeb, skyBottom: 0xfff0d0,
    ground: 0xd4a96a, water: 0x3a8fbf, waterEmissive: 0x1a5f8f,
    accent: 0x2e9e5b, fog: 0xd4e8f0,
  };
  if (type === "hills") return {
    skyTop: 0x6ba3c8, skyBottom: 0xc8e6c0,
    ground: 0x4a7c59, water: 0x5b9bd5, waterEmissive: 0x2a6090,
    accent: 0x8bc34a, fog: 0xc8dcc8,
  };
  return {
    skyTop: 0x7090c0, skyBottom: 0xffd090,
    ground: 0x8b7355, water: 0x4a90d9, waterEmissive: 0x205080,
    accent: 0xe0962a, fog: 0xd0d8e8,
  };
}

/** Shared orbit control wiring. Returns cleanup fn. */
function attachOrbitControls(
  el: HTMLElement,
  onUpdate: (deltaTheta: number, deltaPhi: number) => void,
  onZoom: (delta: number) => void,
): () => void {
  let dragging = false;
  let prevX = 0, prevY = 0;
  const down = (e: PointerEvent) => { dragging = true; prevX = e.clientX; prevY = e.clientY; el.setPointerCapture(e.pointerId); };
  const up = () => { dragging = false; };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    onUpdate(-(e.clientX - prevX) * 0.008, -(e.clientY - prevY) * 0.006);
    prevX = e.clientX; prevY = e.clientY;
  };
  const wheel = (e: WheelEvent) => { e.preventDefault(); onZoom(e.deltaY * 0.02); };
  const tdown = (e: TouchEvent) => { if (e.touches.length === 1) { dragging = true; prevX = e.touches[0]!.clientX; prevY = e.touches[0]!.clientY; } };
  const tmove = (e: TouchEvent) => {
    if (!dragging || e.touches.length !== 1) return;
    onUpdate(-(e.touches[0]!.clientX - prevX) * 0.008, -(e.touches[0]!.clientY - prevY) * 0.006);
    prevX = e.touches[0]!.clientX; prevY = e.touches[0]!.clientY;
  };
  const tup = () => { dragging = false; };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointermove", move);
  el.addEventListener("wheel", wheel, { passive: false });
  el.addEventListener("touchstart", tdown, { passive: true });
  el.addEventListener("touchmove", tmove, { passive: true });
  el.addEventListener("touchend", tup);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("wheel", wheel);
    el.removeEventListener("touchstart", tdown);
    el.removeEventListener("touchmove", tmove);
    el.removeEventListener("touchend", tup);
  };
}

// ---------------------------------------------------------------------------
// Mode A — GLB scene (TripoSR output)
// ---------------------------------------------------------------------------

function buildGlbScene(
  canvas: HTMLCanvasElement,
  glbUrl: string,
  placeName: string,
  onReady: () => void,
  onError: () => void,
): () => void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.FogExp2(0xd4e8f0, 0.03);

  const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 500);
  camera.position.set(0, 8, 20);

  scene.add(new THREE.HemisphereLight(0x87ceeb, 0xfff0d0, 1.0));
  const sun = new THREE.DirectionalLight(0xfff5e0, 1.4);
  sun.position.set(10, 20, 10);
  sun.castShadow = true;
  scene.add(sun);

  // Label
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512; labelCanvas.height = 96;
  const ctx = labelCanvas.getContext("2d")!;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath(); ctx.roundRect(0, 0, 512, 96, 18); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 42px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(placeName.length > 20 ? placeName.slice(0, 18) + "…" : placeName, 256, 48);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(labelCanvas), transparent: true, depthWrite: false }),
  );
  label.renderOrder = 999;
  scene.add(label);

  let theta = 0, phi = Math.PI / 5, radius = 20;
  const target = new THREE.Vector3(0, 0, 0);
  const minPhi = 0.1, maxPhi = Math.PI / 2.2;

  function updateCamera() {
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    camera.lookAt(target);
  }
  updateCamera();

  let isDragging = false;
  const detachControls = attachOrbitControls(
    canvas,
    (dt, dp) => {
      isDragging = true;
      theta += dt;
      phi = Math.max(minPhi, Math.min(maxPhi, phi + dp));
      updateCamera();
      setTimeout(() => { isDragging = false; }, 150);
    },
    (dz) => {
      radius = Math.max(4, Math.min(60, radius + dz));
      updateCamera();
    },
  );

  const loader = new GLTFLoader();
  loader.load(
    glbUrl,
    (gltf) => {
      const model = gltf.scene;
      // Centre and auto-scale the model
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 12 / maxDim;
      model.scale.setScalar(scale);
      model.position.sub(centre.multiplyScalar(scale));
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      scene.add(model);

      // Position label above model
      const scaledBox = new THREE.Box3().setFromObject(model);
      label.position.set(0, scaledBox.max.y + 1.2, 0);
      target.set(0, scaledBox.getCenter(new THREE.Vector3()).y, 0);
      radius = scaledBox.getSize(new THREE.Vector3()).length() * 1.4;
      updateCamera();
      onReady();
    },
    undefined,
    (err) => {
      console.error("[DestinationScene] GLB load error:", err);
      onError();
    },
  );

  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(canvas);

  let frameId = 0;
  let time = 0;
  const animate = () => {
    frameId = requestAnimationFrame(animate);
    time += 0.016;
    label.lookAt(camera.position);
    if (!isDragging) { theta += 0.003; updateCamera(); }
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frameId);
    ro.disconnect();
    detachControls();
    renderer.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => m.dispose());
      }
    });
  };
}

// ---------------------------------------------------------------------------
// Mode B — Procedural scene (unchanged from original)
// ---------------------------------------------------------------------------

function buildProceduralScene(
  canvas: HTMLCanvasElement,
  place: TripPlace,
  onReady: () => void,
): () => void {
  const type = classifyPlace(place.name, place.lat, place.lng);
  const colors = palette(type);
  const rng = seededRng(`${place.name}${Math.round(place.lat * 100)}${Math.round(place.lng * 100)}`);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(colors.fog, 0.045);
  scene.background = new THREE.Color(colors.skyBottom);

  const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 200);
  camera.position.set(0, 6, 14);
  camera.lookAt(0, 1, 0);

  scene.add(new THREE.HemisphereLight(colors.skyTop, colors.skyBottom, 1.2));
  const sun = new THREE.DirectionalLight(0xfff5e0, 1.6);
  sun.position.set(8, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { near: 0.5, far: 60, left: -20, right: 20, top: 20, bottom: -20 });
  scene.add(sun);

  // Sky dome
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(colors.skyTop) },
      bottomColor: { value: new THREE.Color(colors.skyBottom) },
      offset: { value: 20 }, exponent: { value: 0.6 },
    },
    vertexShader: `varying vec3 vWorldPos;
      void main(){vWorldPos=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform vec3 topColor,bottomColor;uniform float offset,exponent;varying vec3 vWorldPos;
      void main(){float h=normalize(vWorldPos+vec3(0,offset,0)).y;gl_FragColor=vec4(mix(bottomColor,topColor,max(pow(max(h,0.0),exponent),0.0)),1.0);}`,
    side: THREE.BackSide,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(90, 16, 8), skyMat));

  // Terrain
  const terrainGeo = new THREE.PlaneGeometry(40, 40, 48, 48);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes["position"] as THREE.BufferAttribute;
  const hScale = type === "hills" ? 2.8 : type === "coast" ? 0.6 : 1.4;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    const dist = Math.sqrt(x * x + z * z);
    const flat = Math.min(1, dist / 6);
    const h = terrainHeight(x, z, rng, 1) * hScale * flat;
    posAttr.setY(i, type === "coast" && x > 2 ? Math.min(h, -0.1) : h);
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ color: colors.ground }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Water
  if (type === "coast" || type === "hills") {
    const waterMat = new THREE.MeshStandardMaterial({
      color: colors.water, emissive: colors.waterEmissive, emissiveIntensity: 0.15,
      roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.82,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(36, 20), waterMat);
    water.rotateX(-Math.PI / 2);
    water.position.set(type === "coast" ? 10 : 0, -0.08, 0);
    water.receiveShadow = true;
    water.userData["isWater"] = true;
    scene.add(water);
  }

  // Trees / buildings
  const accentColor = new THREE.Color(colors.accent);
  const count = type === "city" ? 8 : 20;
  for (let i = 0; i < count; i++) {
    const x = (rng() - 0.5) * 24, z = (rng() - 0.5) * 24;
    if (Math.abs(x) < 3 && Math.abs(z) < 3) continue;
    if (type === "city") {
      const h = 1.5 + rng() * 4;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.8 + rng() * 0.8, h, 0.8 + rng() * 0.8),
        new THREE.MeshLambertMaterial({ color: new THREE.Color(0.6 + rng() * 0.3, 0.6 + rng() * 0.3, 0.65 + rng() * 0.3) }),
      );
      mesh.position.set(x, h / 2 - 0.1, z);
      mesh.castShadow = true;
      scene.add(mesh);
    } else {
      const treeH = 1.2 + rng() * 2.2;
      const group = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, treeH * 0.4, 5), new THREE.MeshLambertMaterial({ color: 0x6b4226 }));
      const foliage = new THREE.Mesh(
        new THREE.ConeGeometry(0.5 + rng() * 0.4, treeH, 7),
        new THREE.MeshLambertMaterial({ color: accentColor.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.2) }),
      );
      foliage.position.y = treeH * 0.5;
      foliage.castShadow = true;
      group.add(trunk); group.add(foliage);
      group.position.set(x, 0, z);
      scene.add(group);
    }
  }

  // Bear mascot
  const bear = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8a26e, roughness: 0.5, metalness: 0.1, emissive: 0xc8a26e, emissiveIntensity: 0.3 }),
  );
  bear.position.set(0, 1.5, 0);
  bear.castShadow = true;
  scene.add(bear);
  const earMat = new THREE.MeshStandardMaterial({ color: 0xb08050, roughness: 0.6 });
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), earMat);
  earL.position.set(-0.3, 0.4, -0.1); bear.add(earL);
  const earR = earL.clone(); earR.position.set(0.3, 0.4, -0.1); bear.add(earR);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.18), new THREE.MeshStandardMaterial({ color: 0x7c4ddb, roughness: 0.7 }));
  pack.position.set(0, 0.05, -0.42); bear.add(pack);

  // Label
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512; labelCanvas.height = 96;
  const ctx = labelCanvas.getContext("2d")!;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath(); ctx.roundRect(0, 0, 512, 96, 18); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 42px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(place.name.length > 20 ? place.name.slice(0, 18) + "…" : place.name, 256, 48);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(labelCanvas), transparent: true, depthWrite: false }),
  );
  label.position.set(0, 3.2, 0);
  label.renderOrder = 999;
  scene.add(label);

  // Orbit controls
  let theta = 0, phi = Math.PI / 5, radius = 14;
  const target = new THREE.Vector3(0, 1.5, 0);
  const minPhi = 0.1, maxPhi = Math.PI / 2.2;
  let isDragging = false;
  function updateCamera() {
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    camera.lookAt(target);
  }
  updateCamera();
  const detach = attachOrbitControls(
    canvas,
    (dt, dp) => {
      isDragging = true;
      theta += dt; phi = Math.max(minPhi, Math.min(maxPhi, phi + dp));
      updateCamera();
      setTimeout(() => { isDragging = false; }, 150);
    },
    (dz) => { radius = Math.max(5, Math.min(28, radius + dz)); updateCamera(); },
  );

  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(canvas);

  let frameId = 0, time = 0;
  onReady();
  const animate = () => {
    frameId = requestAnimationFrame(animate);
    time += 0.016;
    bear.position.y = 1.5 + Math.sin(time * 1.4) * 0.18;
    bear.rotation.y = time * 0.5;
    label.position.y = bear.position.y + 1.8;
    label.lookAt(camera.position);
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData["isWater"]) {
        (obj.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + Math.sin(time * 1.8) * 0.06;
      }
    });
    if (!isDragging) { theta += 0.003; updateCamera(); }
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frameId);
    ro.disconnect();
    detach();
    renderer.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => m.dispose());
      }
    });
  };
}

// ---------------------------------------------------------------------------
// React component
// ---------------------------------------------------------------------------

type Props = {
  place: TripPlace;
  /** Pass a ref to the MapLibre canvas for snapshotting. Optional. */
  mapCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
};

export function DestinationScene({ place, mapCanvasRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [webglError, setWebglError] = useState(false);

  // Null ref when caller doesn't provide one (hook handles null gracefully)
  const nullRef = useRef<HTMLCanvasElement | null>(null);
  const scene3d = use3DScene(place, mapCanvasRef ?? nullRef);

  // Which mode to render: GLB when ready, procedural otherwise
  const useGlb = scene3d.status === "ready" && !!scene3d.glbUrl;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // If we're still generating and haven't decided yet, show loader
    if (scene3d.status === "generating" || scene3d.status === "snapshotting") return;

    setLoading(true);
    setWebglError(false);
    let cleanup: (() => void) | undefined;

    try {
      if (useGlb && scene3d.glbUrl) {
        cleanup = buildGlbScene(
          canvas,
          scene3d.glbUrl,
          place.name,
          () => setLoading(false),
          () => { /* GLB load error — keep procedural loading state, harmless */ setLoading(false); },
        );
      } else {
        cleanup = buildProceduralScene(canvas, place, () => setLoading(false));
      }
    } catch {
      setWebglError(true);
      setLoading(false);
    }

    return () => cleanup?.();
    // Re-run when mode switches or place changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, useGlb, scene3d.glbUrl]);

  if (webglError) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-sky-800 to-sky-950 text-white">
        <p className="text-4xl">🌍</p>
        <p className="mt-3 text-lg font-semibold">{place.name}</p>
        <p className="mt-1 max-w-xs text-center text-sm opacity-70">{place.blurb}</p>
      </div>
    );
  }

  const isGenerating = scene3d.status === "generating" || scene3d.status === "snapshotting";

  return (
    <div className="absolute inset-0">
      {/* Spinner shown while generating GPU scene or building procedural scene */}
      {(loading || isGenerating) && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-sky-900 text-white">
          <div className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
          <p className="mt-3 text-sm opacity-80">{scene3d.progressLabel}</p>
        </div>
      )}

      <canvas ref={canvasRef} className="size-full touch-none" />

      {/* Badge: GPU-generated vs illustrative */}
      {!loading && !isGenerating && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs text-white/80 backdrop-blur-sm">
          {useGlb ? (
            <>
              <span className="size-1.5 rounded-full bg-green-400" />
              GPU-generated scene
              {scene3d.cached && <span className="opacity-60"> · cached</span>}
              {scene3d.elapsedS && !scene3d.cached && (
                <span className="opacity-60"> · {scene3d.elapsedS}s</span>
              )}
            </>
          ) : (
            <>
              <span className="size-1.5 rounded-full bg-white/50" />
              Illustrative 3D preview
            </>
          )}
        </div>
      )}

      {/* Retry button when ComfyUI was available but errored */}
      {scene3d.status === "error" && !loading && (
        <button
          onClick={scene3d.retry}
          className="absolute bottom-4 right-4 z-10 rounded-full bg-black/50 px-4 py-2 text-xs text-white backdrop-blur-sm hover:bg-black/70"
        >
          Retry GPU scene
        </button>
      )}
    </div>
  );
}
