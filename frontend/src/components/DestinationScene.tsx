/**
 * DestinationScene — an immersive Three.js 3D scene that renders when the
 * traveller taps "Explore in 3D" on any place.
 *
 * The scene is procedurally generated from the place's lat/lng and name so it
 * works for any destination without needing a 3D asset library.  It builds a
 * landscape appropriate to the region (coast, hills, or city) using:
 *   - Terrain mesh with elevation noise
 *   - Sky gradient hemisphere
 *   - Water plane with animated shimmer for coastal places
 *   - Floating name label billboard
 *   - Animated bear mascot (floating sphere proxy)
 *   - Orbit controls (drag to rotate, pinch/scroll to zoom)
 *
 * Falls back to a plain gradient card if WebGL is unavailable.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { TripPlace } from "@/lib/trip";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Deterministic pseudo-random from a seed string. */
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
    return ((h >>> 0) / 0xffffffff);
  };
}

/** Simple value-noise height function for terrain. */
function terrainHeight(x: number, z: number, rng: () => number, scale = 1): number {
  // Three octaves of smooth noise approximated with sin/cos
  const nx = x * 0.3 * scale;
  const nz = z * 0.3 * scale;
  return (
    Math.sin(nx * 1.2 + rng() * 0.5) * 0.9 +
    Math.sin(nz * 1.8 + rng() * 0.5) * 0.6 +
    Math.sin((nx + nz) * 0.9 + rng() * 0.3) * 0.4
  );
}

/** Classify place into scene type based on name and coordinates. */
function classifyPlace(name: string, lat: number, lng: number): "coast" | "hills" | "city" {
  const lower = name.toLowerCase();
  if (
    lower.includes("beach") || lower.includes("coast") || lower.includes("bay") ||
    lower.includes("lake") || lower.includes("backwater") || lower.includes("sea") ||
    lower.includes("river") || lower.includes("dam") || lower.includes("fishing") ||
    (lat < 15 && lng > 73 && lng < 78) // Kerala coast region
  ) return "coast";
  if (
    lower.includes("hill") || lower.includes("mountain") || lower.includes("peak") ||
    lower.includes("munnar") || lower.includes("tea") || lower.includes("forest") ||
    lower.includes("national park") || lower.includes("wildlife")
  ) return "hills";
  return "city";
}

/** Build colour palette per scene type. */
function palette(type: "coast" | "hills" | "city") {
  if (type === "coast") return {
    skyTop: 0x87ceeb, skyBottom: 0xfff0d0,
    ground: 0xd4a96a, groundFar: 0xb8956a,
    water: 0x3a8fbf, waterEmissive: 0x1a5f8f,
    accent: 0x2e9e5b, fog: 0xd4e8f0,
  };
  if (type === "hills") return {
    skyTop: 0x6ba3c8, skyBottom: 0xc8e6c0,
    ground: 0x4a7c59, groundFar: 0x2d5a3d,
    water: 0x5b9bd5, waterEmissive: 0x2a6090,
    accent: 0x8bc34a, fog: 0xc8dcc8,
  };
  return {
    skyTop: 0x7090c0, skyBottom: 0xffd090,
    ground: 0x8b7355, groundFar: 0x6b5335,
    water: 0x4a90d9, waterEmissive: 0x205080,
    accent: 0xe0962a, fog: 0xd0d8e8,
  };
}

// ---------------------------------------------------------------------------
// Scene builder
// ---------------------------------------------------------------------------

function buildScene(
  canvas: HTMLCanvasElement,
  place: TripPlace,
  onReady: () => void,
): () => void {
  const type = classifyPlace(place.name, place.lat, place.lng);
  const colors = palette(type);
  const rngSeed = `${place.name}${Math.round(place.lat * 100)}${Math.round(place.lng * 100)}`;
  const rng = seededRng(rngSeed);

  // Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // Scene & fog
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(colors.fog, 0.045);
  scene.background = new THREE.Color(colors.skyBottom);

  // Camera
  const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 200);
  camera.position.set(0, 6, 14);
  camera.lookAt(0, 1, 0);

  // Sky hemisphere
  const hemi = new THREE.HemisphereLight(colors.skyTop, colors.skyBottom, 1.2);
  scene.add(hemi);

  // Sun directional light
  const sun = new THREE.DirectionalLight(0xfff5e0, 1.6);
  sun.position.set(8, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 60;
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  scene.add(sun);

  // Sky dome (simple gradient sphere)
  const skyGeo = new THREE.SphereGeometry(90, 16, 8);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(colors.skyTop) },
      bottomColor: { value: new THREE.Color(colors.skyBottom) },
      offset: { value: 20 },
      exponent: { value: 0.6 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos + vec3(0.0, offset, 0.0)).y;
        gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
      }
    `,
    side: THREE.BackSide,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // ---- Terrain ----
  const terrainSize = 40;
  const terrainSegs = 48;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes["position"] as THREE.BufferAttribute;
  const heightScale = type === "hills" ? 2.8 : type === "coast" ? 0.6 : 1.4;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.sqrt(x * x + z * z);
    // Flatten the center area so the camera has a clear foreground
    const flatFactor = Math.min(1, dist / 6);
    const h = terrainHeight(x, z, rng, 1) * heightScale * flatFactor;
    if (type === "coast" && x > 2) {
      posAttr.setY(i, Math.min(h, -0.1));
    } else {
      posAttr.setY(i, h);
    }
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshLambertMaterial({ color: colors.ground });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ---- Water (coast/hills) ----
  if (type === "coast" || type === "hills") {
    const waterGeo = new THREE.PlaneGeometry(terrainSize * 0.9, terrainSize * 0.5);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: colors.water,
      emissive: colors.waterEmissive,
      emissiveIntensity: 0.15,
      roughness: 0.1,
      metalness: 0.3,
      transparent: true,
      opacity: 0.82,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(type === "coast" ? 10 : 0, -0.08, 0);
    water.receiveShadow = true;
    water.userData["isWater"] = true;
    scene.add(water);
  }

  // ---- Vegetation / buildings ----
  const accentColor = new THREE.Color(colors.accent);
  const treeCount = type === "city" ? 8 : 20;
  for (let i = 0; i < treeCount; i++) {
    const x = (rng() - 0.5) * 24;
    const z = (rng() - 0.5) * 24;
    if (Math.abs(x) < 3 && Math.abs(z) < 3) continue; // keep center clear

    if (type === "city") {
      // Simple box buildings
      const h = 1.5 + rng() * 4;
      const geo = new THREE.BoxGeometry(0.8 + rng() * 0.8, h, 0.8 + rng() * 0.8);
      const mat = new THREE.MeshLambertMaterial({
        color: new THREE.Color(0.6 + rng() * 0.3, 0.6 + rng() * 0.3, 0.65 + rng() * 0.3),
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, h / 2 - 0.1, z);
      mesh.castShadow = true;
      scene.add(mesh);
    } else {
      // Cone trees
      const treeH = 1.2 + rng() * 2.2;
      const trunkGeo = new THREE.CylinderGeometry(0.07, 0.1, treeH * 0.4, 5);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      const foliageGeo = new THREE.ConeGeometry(0.5 + rng() * 0.4, treeH, 7);
      const foliageMat = new THREE.MeshLambertMaterial({
        color: accentColor.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.2),
      });
      const foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = treeH * 0.5;
      foliage.castShadow = true;
      const group = new THREE.Group();
      group.add(trunk);
      group.add(foliage);
      group.position.set(x, 0, z);
      scene.add(group);
    }
  }

  // ---- Bear mascot (glowing sphere proxy) ----
  const bearGeo = new THREE.SphereGeometry(0.45, 16, 16);
  const bearMat = new THREE.MeshStandardMaterial({
    color: 0xc8a26e,
    roughness: 0.5,
    metalness: 0.1,
    emissive: 0xc8a26e,
    emissiveIntensity: 0.3,
  });
  const bear = new THREE.Mesh(bearGeo, bearMat);
  bear.position.set(0, 1.5, 0);
  bear.castShadow = true;
  scene.add(bear);

  // Bear ears
  const earGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const earMat = new THREE.MeshStandardMaterial({ color: 0xb08050, roughness: 0.6 });
  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.3, 0.4, -0.1);
  bear.add(earL);
  const earR = earL.clone();
  earR.position.set(0.3, 0.4, -0.1);
  bear.add(earR);

  // Bear backpack (small box)
  const packGeo = new THREE.BoxGeometry(0.3, 0.35, 0.18);
  const packMat = new THREE.MeshStandardMaterial({ color: 0x7c4ddb, roughness: 0.7 });
  const pack = new THREE.Mesh(packGeo, packMat);
  pack.position.set(0, 0.05, -0.42);
  bear.add(pack);

  // ---- Floating name label ----
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512;
  labelCanvas.height = 96;
  const ctx = labelCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 96);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  const radius = 18;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(512 - radius, 0);
  ctx.quadraticCurveTo(512, 0, 512, radius);
  ctx.lineTo(512, 96 - radius);
  ctx.quadraticCurveTo(512, 96, 512 - radius, 96);
  ctx.lineTo(radius, 96);
  ctx.quadraticCurveTo(0, 96, 0, 96 - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 42px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(place.name.length > 20 ? place.name.slice(0, 18) + "…" : place.name, 256, 48);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  const labelGeo = new THREE.PlaneGeometry(3.2, 0.6);
  const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(0, 3.2, 0);
  label.renderOrder = 999;
  scene.add(label);

  // ---- Simple orbit controls (no dependency) ----
  let isDragging = false;
  let prevX = 0, prevY = 0;
  let theta = 0, phi = Math.PI / 5;
  let radius2 = 14;
  const minPhi = 0.1, maxPhi = Math.PI / 2.2;
  const minRadius = 5, maxRadius = 28;
  const target = new THREE.Vector3(0, 1.5, 0);

  function updateCamera() {
    camera.position.set(
      target.x + radius2 * Math.sin(phi) * Math.sin(theta),
      target.y + radius2 * Math.cos(phi),
      target.z + radius2 * Math.sin(phi) * Math.cos(theta),
    );
    camera.lookAt(target);
  }
  updateCamera();

  const el = canvas;
  const onPointerDown = (e: PointerEvent) => { isDragging = true; prevX = e.clientX; prevY = e.clientY; el.setPointerCapture(e.pointerId); };
  const onPointerUp = () => { isDragging = false; };
  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    theta -= (e.clientX - prevX) * 0.008;
    phi = Math.max(minPhi, Math.min(maxPhi, phi - (e.clientY - prevY) * 0.006));
    prevX = e.clientX; prevY = e.clientY;
    updateCamera();
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    radius2 = Math.max(minRadius, Math.min(maxRadius, radius2 + e.deltaY * 0.02));
    updateCamera();
  };
  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1) { isDragging = true; prevX = e.touches[0]!.clientX; prevY = e.touches[0]!.clientY; }
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    theta -= (e.touches[0]!.clientX - prevX) * 0.008;
    phi = Math.max(minPhi, Math.min(maxPhi, phi - (e.touches[0]!.clientY - prevY) * 0.006));
    prevX = e.touches[0]!.clientX; prevY = e.touches[0]!.clientY;
    updateCamera();
  };
  const onTouchEnd = () => { isDragging = false; };
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("touchstart", onTouchStart, { passive: true });
  el.addEventListener("touchmove", onTouchMove, { passive: true });
  el.addEventListener("touchend", onTouchEnd);

  // ---- Resize handler ----
  const onResize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(canvas);

  // ---- Animation loop ----
  let frameId = 0;
  let time = 0;
  onReady();

  const animate = () => {
    frameId = requestAnimationFrame(animate);
    time += 0.016;

    // Bear float animation
    bear.position.y = 1.5 + Math.sin(time * 1.4) * 0.18;
    bear.rotation.y = time * 0.5;

    // Label always faces camera
    label.position.y = bear.position.y + 1.8;
    label.lookAt(camera.position);

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData["isWater"]) {
        const mat = obj.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.12 + Math.sin(time * 1.8) * 0.06;
      }
    });

    // Slow auto-rotate when idle
    if (!isDragging) {
      theta += 0.003;
      updateCamera();
    }

    renderer.render(scene, camera);
  };
  animate();

  // Cleanup
  return () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    el.removeEventListener("pointerdown", onPointerDown);
    el.removeEventListener("pointerup", onPointerUp);
    el.removeEventListener("pointermove", onPointerMove);
    el.removeEventListener("wheel", onWheel);
    el.removeEventListener("touchstart", onTouchStart);
    el.removeEventListener("touchmove", onTouchMove);
    el.removeEventListener("touchend", onTouchEnd);
    renderer.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };
}

// ---------------------------------------------------------------------------
// React component
// ---------------------------------------------------------------------------

type Props = {
  place: TripPlace;
};

export function DestinationScene({ place }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setLoading(true);
    setError(false);
    let cleanup: (() => void) | undefined;
    try {
      cleanup = buildScene(canvas, place, () => setLoading(false));
    } catch {
      setError(true);
      setLoading(false);
    }
    return () => cleanup?.();
  }, [place]);

  if (error) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-sky-800 to-sky-950 text-white">
        <p className="text-4xl">🌍</p>
        <p className="mt-3 text-lg font-semibold">{place.name}</p>
        <p className="mt-1 max-w-xs text-center text-sm opacity-70">{place.blurb}</p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0">
      {loading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-sky-900 text-white">
          <div className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
          <p className="mt-3 text-sm opacity-80">Building your 3D world…</p>
        </div>
      )}
      <canvas ref={canvasRef} className="size-full touch-none" />
      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-black/40 px-3 py-1 text-xs text-white/80 backdrop-blur-sm">
        ✨ Illustrative 3D preview
      </div>
    </div>
  );
}
