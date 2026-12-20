'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import {
  createDioramaAnimation,
  FRAME_STEP,
  LOOP_DURATION_SECONDS,
  MAX_PLAYBACK_SPEED,
  MIN_PLAYBACK_SPEED,
  prefersReducedMotion,
  SPEED_STEP,
  type DioramaAnimationController,
} from './dioramaAnimation';

export interface DestinationSceneSpec {
  destination_id: string;
  title: string;
  is_illustrative: boolean;
  subtitle: string;
  model_url?: string | null;
}

interface DestinationSceneProps {
  scene: DestinationSceneSpec;
  onClose: () => void;
}

type SceneStatus = 'loading' | 'glb' | 'illustrative' | 'error';

/**
 * Builds the stylized procedural coastal fallback scene when no reconstructed .glb is available.
 * Tracks all created geometries and materials for deterministic disposal.
 */
function populateIllustrativeScene(
  world: THREE.Scene,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
) {
  const track = <G extends THREE.BufferGeometry, M extends THREE.Material>(g: G, m: M) => {
    geometries.push(g);
    materials.push(m);
    return new THREE.Mesh(g, m);
  };

  const ocean = track(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x1e6091, roughness: 0.25, metalness: 0.35 })
  );
  ocean.rotation.x = -Math.PI / 2;
  world.add(ocean);

  const cliff = track(
    new THREE.BoxGeometry(10, 3.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xb56547, roughness: 0.9 })
  );
  cliff.position.set(6, 1.6, 0);
  world.add(cliff);

  const top = track(
    new THREE.BoxGeometry(10.2, 0.6, 16.2),
    new THREE.MeshStandardMaterial({ color: 0x2d8a64, roughness: 0.85 })
  );
  top.position.set(6, 3.4, 0);
  world.add(top);

  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5335 });
  const leafGeo = new THREE.ConeGeometry(1.1, 1.2, 7);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b9c5c });
  geometries.push(trunkGeo, leafGeo);
  materials.push(trunkMat, leafMat);

  [
    [4.5, -3.5],
    [6.5, 0.5],
    [5.0, 4.2],
    [8.0, -2.0],
  ].forEach(([x, z]) => {
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(x, 4.8, z);
    world.add(trunk);
    const leaves = new THREE.Mesh(leafGeo, leafMat);
    leaves.position.set(x, 6.2, z);
    world.add(leaves);
  });
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Interactive 3D diorama viewer built with Three.js.
 * Loads a per-destination .glb (terrain + landmark mesh) via GLTFLoader + DRACOLoader when
 * available, or falls back to an explicitly labeled illustrative preview.
 */
export function DestinationScene({ scene, onClose }: DestinationSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<DioramaAnimationController | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);

  const [status, setStatus] = useState<SceneStatus>(scene.model_url ? 'loading' : 'illustrative');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState(1.0);
  const [propsVisible, setPropsVisible] = useState(true);

  const syncScrubberUi = (progress: number) => {
    if (scrubberRef.current) {
      scrubberRef.current.value = String(Math.round(progress * 1000));
    }
    if (timeLabelRef.current) {
      const secs = (progress * LOOP_DURATION_SECONDS).toFixed(1);
      timeLabelRef.current.textContent = `${secs}s / ${LOOP_DURATION_SECONDS}s`;
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setStatus('error');
      setErrorMsg('WebGL context could not be created. Close unused tabs and try again.');
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x87ceeb);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const world = new THREE.Scene();
    world.fog = new THREE.FogExp2(0xd8efff, 0.015);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 500);
    camera.position.set(10, 8, 12);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 2;
    controls.maxDistance = 60;
    controls.target.set(0, 1.2, 0);
    controls.update();

    const sun = new THREE.DirectionalLight(0xfff0d4, 2.1);
    sun.position.set(14, 20, 10);
    world.add(sun);
    world.add(new THREE.HemisphereLight(0xdff2ff, 0x3b2c20, 0.85));

    const animController = createDioramaAnimation({
      world,
      camera,
      controls,
      initialPropsVisible: propsVisible,
      progressThrottleMs: 66,
      onPlayingChange: (playing) => setIsPlaying(playing),
      onProgress: (p) => syncScrubberUi(p),
    });
    animController.setSpeed(speed);
    animRef.current = animController;
    setIsPlaying(animController.isPlaying());
    syncScrubberUi(0);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    let loadedRoot: THREE.Object3D | null = null;
    let cancelled = false;
    const abortController = new AbortController();

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const loadModelOrFallback = async () => {
      if (!scene.model_url) {
        populateIllustrativeScene(world, geometries, materials);
        animController.configure(
          new THREE.Vector3(16, 4.2, 16),
          new THREE.Vector3(2.5, 1.8, 0)
        );
        setStatus('illustrative');
        return;
      }

      setStatus('loading');
      setErrorMsg(null);

      try {
        // Check asset existence with AbortController timeout before parsing GLB.
        const timeoutId = window.setTimeout(() => abortController.abort(), 8000);
        const head = await fetch(scene.model_url, {
          method: 'HEAD',
          signal: abortController.signal,
        });
        window.clearTimeout(timeoutId);

        if (!head.ok) {
          throw new Error(`Model not found (${head.status})`);
        }

        const gltf = await gltfLoader.loadAsync(scene.model_url);
        if (cancelled) {
          disposeObjectTree(gltf.scene);
          return;
        }

        loadedRoot = gltf.scene;

        // Normalize scale and center at origin so any Blender/Trellis2 export frames cleanly.
        const box = new THREE.Box3().setFromObject(loadedRoot);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 14 / maxDim;

        loadedRoot.scale.setScalar(scale);
        loadedRoot.position.set(
          -center.x * scale,
          -box.min.y * scale,
          -center.z * scale
        );

        world.add(loadedRoot);

        // Frame camera around the normalized diorama
        const framedSize = size.clone().multiplyScalar(scale);
        const dist = Math.max(framedSize.x, framedSize.z, 6) * 1.15;
        const target = new THREE.Vector3(0, framedSize.y * 0.3, 0);
        camera.position.set(dist * 0.75, dist * 0.6, dist * 0.85);
        controls.target.copy(target);
        controls.update();

        animController.configure(framedSize, target);
        setStatus('glb');
      } catch {
        if (cancelled) return;
        if (scene.is_illustrative) {
          populateIllustrativeScene(world, geometries, materials);
          animController.configure(
            new THREE.Vector3(16, 4.2, 16),
            new THREE.Vector3(2.5, 1.8, 0)
          );
          setStatus('illustrative');
        } else {
          setStatus('error');
          setErrorMsg(`Could not load 3D diorama (${scene.model_url}).`);
        }
      }
    };

    void loadModelOrFallback();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    let lastTimeMs = performance.now();
    const animate = (nowMs: number) => {
      const deltaSeconds = Math.min(Math.max((nowMs - lastTimeMs) / 1000, 0), 0.1);
      lastTimeMs = nowMs;

      animController.update(deltaSeconds);
      controls.update();
      renderer.render(world, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      abortController.abort();
      cancelAnimationFrame(rafId);
      ro.disconnect();
      animController.dispose();
      animRef.current = null;
      controls.dispose();
      dracoLoader.dispose();
      if (loadedRoot) {
        disposeObjectTree(loadedRoot);
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.model_url, scene.is_illustrative, retryTick]);

  const handleTogglePlay = () => {
    const controller = animRef.current;
    if (!controller) return;
    setIsPlaying(controller.togglePlaying());
  };

  const handleSpeedChange = (delta: number) => {
    const controller = animRef.current;
    if (!controller) return;
    const next = controller.setSpeed(controller.getSpeed() + delta);
    setSpeed(next);
  };

  const handleStep = (delta: number) => {
    const controller = animRef.current;
    if (!controller) return;
    controller.setPlaying(false);
    controller.step(delta);
  };

  const handleScrub = (rawValue: string) => {
    const controller = animRef.current;
    if (!controller) return;
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    controller.setPlaying(false);
    controller.setProgress(value / 1000);
  };

  const handleToggleProps = () => {
    const controller = animRef.current;
    const next = !propsVisible;
    setPropsVisible(next);
    controller?.setPropsVisible(next);
  };

  const showControls = status === 'glb' || status === 'illustrative';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--plum-dark)] text-white">
      <div className="flex items-center justify-between bg-[var(--plum)]/90 px-5 py-3 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">{scene.title}</h2>
            {status === 'glb' && (
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
                3D Terrain + Landmark (.glb)
              </span>
            )}
            {status === 'illustrative' && (
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/40">
                Illustrative 3D preview
              </span>
            )}
            {status === 'loading' && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white/90">
                Loading 3D diorama…
              </span>
            )}
          </div>
          <p className="text-xs text-white/75">{scene.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-[var(--cream)] px-4 py-1.5 text-xs font-bold text-[var(--ink)] shadow"
        >
          Back to Map
        </button>
      </div>

      <div ref={containerRef} className="relative flex-1 cursor-grab active:cursor-grabbing">
        {status === 'error' && errorMsg && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1a0d16]/85 p-6">
            <div className="max-w-md rounded-3xl bg-[var(--cream)] p-6 text-center text-[var(--ink)] shadow-2xl">
              <h3 className="text-base font-bold">3D Diorama Unavailable</h3>
              <p className="mt-2 text-xs text-[var(--mut)]">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="mt-4 rounded-full bg-[var(--plum)] px-5 py-2 text-xs font-semibold text-white shadow"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-black/55 px-4 py-2.5 text-xs text-white/90 backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!showControls}
            onClick={handleTogglePlay}
            className="rounded-full bg-white/15 px-3 py-1 font-semibold hover:bg-white/25 disabled:opacity-40"
            aria-label={isPlaying ? 'Pause flyover' : 'Play flyover'}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            disabled={!showControls}
            onClick={() => handleStep(-FRAME_STEP)}
            className="rounded-full bg-white/10 px-2.5 py-1 hover:bg-white/20 disabled:opacity-40"
            title="Step backward"
            aria-label="Step backward"
          >
            −{FRAME_STEP.toFixed(2)}
          </button>
          <button
            type="button"
            disabled={!showControls}
            onClick={() => handleStep(FRAME_STEP)}
            className="rounded-full bg-white/10 px-2.5 py-1 hover:bg-white/20 disabled:opacity-40"
            title="Step forward"
            aria-label="Step forward"
          >
            +{FRAME_STEP.toFixed(2)}
          </button>
        </div>

        <div className="flex min-w-[180px] flex-1 items-center gap-2.5">
          <input
            ref={scrubberRef}
            type="range"
            min={0}
            max={1000}
            defaultValue={0}
            disabled={!showControls}
            onInput={(e) => handleScrub(e.currentTarget.value)}
            aria-label="Diorama timeline scrubber"
            className="h-1.5 flex-1 cursor-pointer accent-emerald-400 disabled:opacity-40"
          />
          <span
            ref={timeLabelRef}
            className="w-[74px] text-right font-mono text-[11px] tabular-nums text-white/75"
          >
            0.0s / {LOOP_DURATION_SECONDS}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-0.5">
            <button
              type="button"
              disabled={!showControls || speed <= MIN_PLAYBACK_SPEED}
              onClick={() => handleSpeedChange(-SPEED_STEP)}
              className="rounded-full px-2 py-0.5 font-semibold hover:bg-white/20 disabled:opacity-40"
              aria-label="Decrease speed"
            >
              −
            </button>
            <span className="min-w-[38px] text-center font-mono text-[11px] tabular-nums">
              {speed.toFixed(1)}x
            </span>
            <button
              type="button"
              disabled={!showControls || speed >= MAX_PLAYBACK_SPEED}
              onClick={() => handleSpeedChange(SPEED_STEP)}
              className="rounded-full px-2 py-0.5 font-semibold hover:bg-white/20 disabled:opacity-40"
              aria-label="Increase speed"
            >
              +
            </button>
          </div>

          <button
            type="button"
            disabled={!showControls}
            onClick={handleToggleProps}
            aria-pressed={propsVisible}
            className={`rounded-full px-3 py-1 font-semibold transition disabled:opacity-40 ${
              propsVisible
                ? 'bg-emerald-500/30 text-emerald-100 ring-1 ring-emerald-300/50'
                : 'bg-white/10 text-white/70 hover:bg-white/20'
            }`}
          >
            Props {propsVisible ? 'On' : 'Off'}
          </button>
        </div>
      </div>
    </div>
  );
}
