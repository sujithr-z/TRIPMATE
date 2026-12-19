'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface DestinationSceneSpec {
  destination_id: string;
  title: string;
  is_illustrative: boolean;
  subtitle: string;
}

interface DestinationSceneProps {
  scene: DestinationSceneSpec;
  onClose: () => void;
}

/**
 * Interactive stylized coastal 3D scene (showcase: Varkala cliffs & ocean) built with Three.js.
 * Always displays an explicit illustrative preview badge when non-photogrammetric.
 */
export function DestinationScene({ scene, onClose }: DestinationSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x87ceeb);
    container.appendChild(renderer.domElement);

    const world = new THREE.Scene();
    world.fog = new THREE.FogExp2(0xd8efff, 0.035);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    let angle = 0.5;
    let radius = 14;
    let heightY = 6.5;

    const updateCamera = () => {
      camera.position.set(Math.sin(angle) * radius, heightY, Math.cos(angle) * radius);
      camera.lookAt(0, 1.2, 0);
    };
    updateCamera();

    // Lighting
    const sun = new THREE.DirectionalLight(0xfff0d4, 2.0);
    sun.position.set(10, 14, 8);
    world.add(sun);
    world.add(new THREE.AmbientLight(0xffffff, 0.65));

    // Ocean plane
    const oceanGeo = new THREE.PlaneGeometry(80, 80);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x1e6091,
      roughness: 0.25,
      metalness: 0.35,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    world.add(ocean);

    // Coastal cliff (stylized Varkala laterite cliff)
    const cliffGeo = new THREE.BoxGeometry(10, 3.2, 16);
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0xb56547, roughness: 0.9 });
    const cliff = new THREE.Mesh(cliffGeo, cliffMat);
    cliff.position.set(6, 1.6, 0);
    world.add(cliff);

    // Lush cliff top greenery
    const topGeo = new THREE.BoxGeometry(10.2, 0.6, 16.2);
    const topMat = new THREE.MeshStandardMaterial({ color: 0x2d8a64, roughness: 0.85 });
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.set(6, 3.4, 0);
    world.add(top);

    // Simple palm trees
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5335 });
    const leafGeo = new THREE.ConeGeometry(1.1, 1.2, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b9c5c });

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

    // Pointer drag orbit + wheel zoom
    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      angle -= (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
      updateCamera();
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      radius = Math.max(7, Math.min(26, radius + e.deltaY * 0.01));
      updateCamera();
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    let rafId = 0;
    const animate = () => {
      if (!dragging) {
        angle += 0.002;
        updateCamera();
      }
      renderer.render(world, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--plum-dark)] text-white">
      <div className="flex items-center justify-between bg-[var(--plum)]/90 px-5 py-3 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">{scene.title}</h2>
            {scene.is_illustrative && (
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/40">
                Illustrative 3D preview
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
      <div ref={containerRef} className="relative flex-1 cursor-grab active:cursor-grabbing" />
      <div className="bg-black/40 px-4 py-2 text-center text-xs text-white/80">
        Drag to rotate · Scroll to zoom · Stylized coastal terrain
      </div>
    </div>
  );
}
