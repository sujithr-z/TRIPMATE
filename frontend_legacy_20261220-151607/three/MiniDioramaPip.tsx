'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface MiniDioramaPipProps {
  stopName: string;
  modelUrl: string;
  phaseProgress: number; // 0..1 dwell countdown progress
  remainingSec?: number;
  onExpand: () => void;
  onContinue: () => void;
}

type PipStatus = 'loading' | 'glb' | 'fallback';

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
 * Compact floating 3D diorama preview (PiP) shown while the traveler pauses at a destination.
 * Uses a low-power, non-antialiased WebGLRenderer to stay light on GPU memory alongside MapLibre/Cesium.
 * Gracefully degrades to a clean card with "Open Full 3D" if WebGL context creation fails or is lost.
 */
export function MiniDioramaPip({
  stopName,
  modelUrl,
  phaseProgress,
  remainingSec,
  onExpand,
  onContinue,
}: MiniDioramaPipProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<PipStatus>('loading');
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'low-power',
        alpha: false,
      });
    } catch {
      setStatus('fallback');
      setFallbackReason('3D preview unavailable in this browser context.');
      return;
    }

    const width = container.clientWidth || 260;
    const height = container.clientHeight || 138;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x1f121d);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setStatus('fallback');
      setFallbackReason('WebGL preview paused to save GPU memory.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 400);
    camera.position.set(12, 8, 12);

    const sun = new THREE.DirectionalLight(0xfff0d4, 2.0);
    sun.position.set(14, 20, 10);
    world.add(sun);
    world.add(new THREE.HemisphereLight(0xdff2ff, 0x3b2c20, 0.9));

    const target = new THREE.Vector3(0, 0.5, 0);
    let orbitRadius = 16;
    let orbitHeight = 8;
    let angle = 0.6;
    let loadedRoot: THREE.Object3D | null = null;
    let cancelled = false;
    let rafId: number | null = null;
    let lastTs: number | null = null;

    const abortController = new AbortController();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    setStatus('loading');
    setFallbackReason(null);

    const loadGlb = async () => {
      try {
        const timeoutId = window.setTimeout(() => abortController.abort(), 8000);
        const head = await fetch(modelUrl, {
          method: 'HEAD',
          signal: abortController.signal,
        });
        window.clearTimeout(timeoutId);

        if (!head.ok) {
          throw new Error(`Model unavailable (${head.status})`);
        }

        const gltf = await gltfLoader.loadAsync(modelUrl);
        if (cancelled) {
          disposeObjectTree(gltf.scene);
          return;
        }

        loadedRoot = gltf.scene;
        const box = new THREE.Box3().setFromObject(loadedRoot);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 12 / maxDim;

        loadedRoot.scale.setScalar(scale);
        loadedRoot.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        world.add(loadedRoot);

        const scaledSize = size.multiplyScalar(scale);
        target.set(0, Math.max(0.4, scaledSize.y * 0.25), 0);
        orbitRadius = Math.max(8, Math.max(scaledSize.x, scaledSize.z) * 1.15);
        orbitHeight = Math.max(4.5, scaledSize.y * 1.2 + orbitRadius * 0.48);

        setStatus('glb');
      } catch {
        if (!cancelled) {
          setStatus('fallback');
          setFallbackReason('No local 3D model preview for this stop.');
        }
      }
    };

    void loadGlb();

    const resizeObserver = new ResizeObserver(() => {
      if (cancelled) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const renderLoop = (now: number) => {
      if (cancelled) return;
      const dt = lastTs === null ? 0 : Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      angle += dt * 0.28;

      camera.position.set(
        target.x + Math.cos(angle) * orbitRadius,
        target.y + orbitHeight,
        target.z + Math.sin(angle) * orbitRadius
      );
      camera.lookAt(target);
      renderer.render(world, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelled = true;
      abortController.abort();
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      if (loadedRoot) {
        world.remove(loadedRoot);
        disposeObjectTree(loadedRoot);
        loadedRoot = null;
      }
      dracoLoader.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  const pctRemaining = Math.max(0, Math.min(100, (1 - phaseProgress) * 100));

  return (
    <div
      className="absolute bottom-24 left-4 z-30 flex h-[170px] w-[260px] flex-col overflow-hidden rounded-2xl bg-[#1f121d]/95 text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md md:left-[268px]"
      role="region"
      aria-label={`${stopName} 3D stop preview`}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1.5 border-b border-white/10 px-2.5 py-1.5 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
          <span className="truncate font-bold">{stopName}</span>
          {remainingSec !== undefined && remainingSec > 0 && (
            <span className="shrink-0 font-mono text-[10px] text-white/60">
              {remainingSec}s
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onExpand}
            title="Open Full 3D"
            aria-label={`Expand ${stopName} 3D diorama`}
            className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] leading-none transition-colors hover:bg-white/20"
          >
            ⤢
          </button>
          <button
            type="button"
            onClick={onContinue}
            aria-label="Continue route playback"
            className="rounded-md bg-orange-500/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white transition-colors hover:bg-orange-400"
          >
            Continue ›
          </button>
        </div>
      </div>

      {/* 3D Viewport / Fallback */}
      <div className="relative flex-1 overflow-hidden bg-[#1a0f18]">
        {status !== 'fallback' && <div ref={hostRef} className="h-full w-full" />}

        {status === 'loading' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1a0f18]/75 text-[11px] font-medium text-white/80">
            Loading 3D preview…
          </div>
        )}

        {status === 'fallback' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-3 text-center">
            <span className="text-[11px] leading-snug text-white/75">
              {fallbackReason ?? '3D preview unavailable.'}
            </span>
            <button
              type="button"
              onClick={onExpand}
              className="rounded-full bg-[var(--plum)] px-3 py-1 text-[11px] font-bold text-white shadow transition-transform hover:scale-105"
            >
              Open Full 3D
            </button>
          </div>
        )}

        {/* Honest label badge */}
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/90 ring-1 ring-white/15 backdrop-blur-sm">
          {status === 'glb' ? '3D Diorama' : 'Preview'}
        </div>
      </div>

      {/* Dwell countdown bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-orange-400 to-amber-300 transition-[width] duration-100 ease-linear"
          style={{ width: `${pctRemaining}%` }}
        />
      </div>
    </div>
  );
}
