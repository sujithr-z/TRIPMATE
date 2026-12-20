'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface GlobeProps {
  className?: string;
  onReady?: () => void;
}

/**
 * Stylized procedural Three.js sphere (placeholder — not a textured/geographic Earth model).
 * Handles container resize via ResizeObserver and disposes all GPU resources on unmount.
 */
export function Globe({ className = '', onReady }: GlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 320;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 3.2;

    const sphereGeo = new THREE.SphereGeometry(1.1, 48, 48);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0x2c6eb5,
      roughness: 0.65,
      metalness: 0.1,
    });
    const globe = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(globe);

    const ringGeo = new THREE.RingGeometry(1.18, 1.24, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x9f7aea,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const atmosphere = new THREE.Mesh(ringGeo, ringMat);
    scene.add(atmosphere);

    const light = new THREE.DirectionalLight(0xfff5e4, 1.8);
    light.position.set(3, 2, 4);
    scene.add(light);
    scene.add(new THREE.AmbientLight(0x6b4fa8, 0.7));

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

    onReady?.();

    let rafId = 0;
    const animate = () => {
      globe.rotation.y += 0.004;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      sphereGeo.dispose();
      sphereMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onReady]);

  return <div ref={containerRef} className={`h-full w-full ${className}`} />;
}
