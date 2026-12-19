'use client';

import { useEffect, useRef } from 'react';

interface GlobeCanvasProps {
  onTap?: () => void;
}

export function GlobeCanvas({ onTap }: GlobeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PI = Math.PI;
    const landBlobs = [
      [78, 22, 22], [100, 35, 25], [20, 5, 22], [10, 48, 16],
      [-100, 45, 26], [-100, 20, 12], [-60, -12, 20], [135, -25, 15],
      [100, 60, 24], [-40, 72, 10], [120, 30, 14], [75, 10, 6],
    ];

    const TW = 384;
    const TH = 192;
    const tex = new Uint8ClampedArray(TW * TH * 3);
    const landMask = new Uint8Array(TW * TH);
    const clouds = new Uint8Array(TW * TH);

    const hash = (x: number, y: number, z: number) => {
      const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
      return h - Math.floor(h);
    };

    const valueNoise = (x: number, y: number, z: number) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const zi = Math.floor(z);
      const smooth = (t: number) => t * t * (3 - 2 * t);
      const u = smooth(x - xi);
      const v = smooth(y - yi);
      const w = smooth(z - zi);
      const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

      return lerp(
        lerp(
          lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), u),
          lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u),
          v
        ),
        lerp(
          lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u),
          lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u),
          v
        ),
        w
      );
    };

    const fbm = (x: number, y: number, z: number, octaves: number) => {
      let acc = 0;
      let freq = 1;
      let amp = 0.5;
      for (let i = 0; i < octaves; i++) {
        acc += amp * valueNoise(x * freq, y * freq, z * freq);
        freq *= 2;
        amp /= 2;
      }
      return acc;
    };

    const blobVectors = landBlobs.map(([lon, lat, rad]) => {
      const a = (lon * PI) / 180;
      const b = (lat * PI) / 180;
      return [
        Math.cos(b) * Math.sin(a),
        Math.sin(b),
        Math.cos(b) * Math.cos(a),
        ((rad * PI) / 180) * 1.15,
      ];
    });

    for (let j = 0; j < TH; j++) {
      for (let i = 0; i < TW; i++) {
        const lon = (i / TW - 0.5) * 2 * PI;
        const lat = (0.5 - j / TH) * PI;
        const x = Math.cos(lat) * Math.sin(lon);
        const y = Math.sin(lat);
        const z = Math.cos(lat) * Math.cos(lon);
        const k = j * TW + i;

        let blobWeight = 0;
        for (const q of blobVectors) {
          const ang = Math.acos(Math.min(1, x * q[0] + y * q[1] + z * q[2]));
          blobWeight = Math.max(blobWeight, 1 - ang / q[3]);
        }

        const n = fbm(x * 3, y * 3, z * 3, 5);
        const level = Math.max(blobWeight, 0) * 1.1 + (n - 0.5) * 0.95;
        const polarLat = (Math.abs(lat) * 180) / PI;
        const isLand = level > 0.4 || polarLat > 80;
        landMask[k] = isLand ? 1 : 0;

        let R: number;
        let G: number;
        let B: number;
        if (polarLat > 76 || (isLand && polarLat > 68)) {
          R = 238; G = 244; B = 250;
        } else if (isLand) {
          const m = fbm(x * 5 + 9, y * 5, z * 5, 4);
          const elev = level - 0.4;
          if (m < 0.46 && polarLat < 42) {
            R = 206 + m * 30; G = 176 + m * 30; B = 112;
          } else if (elev > 0.32) {
            R = 138; G = 124; B = 104;
          } else {
            R = 40 + m * 70; G = 112 + m * 60 - elev * 40; B = 52;
          }
        } else {
          const depth = Math.max(0, Math.min(1, (0.4 - level) / 0.5));
          R = 22 - depth * 14; G = 120 - depth * 80; B = 170 - depth * 80;
        }

        const o = k * 3;
        tex[o] = R;
        tex[o + 1] = G;
        tex[o + 2] = B;
        clouds[k] =
          Math.max(0, Math.min(1, (fbm(x * 2.4 + 5, y * 2.4, z * 2.4, 5) - 0.5) * 5)) * 255;
      }
    }

    const N = 360;
    const C = N / 2;
    const img = ctx.createImageData(N, N);
    const pixIdx: number[] = [];
    const nxArr: number[] = [];
    const nyArr: number[] = [];
    const nzArr: number[] = [];
    const shadeArr: number[] = [];
    const specRimArr: [number, number][] = [];

    const lightDir = [-0.55, 0.42, 0.72];
    const lightLen = Math.hypot(...lightDir);
    for (let i = 0; i < 3; i++) lightDir[i] /= lightLen;
    const halfVec = [lightDir[0], lightDir[1], lightDir[2] + 1];
    const halfLen = Math.hypot(...halfVec);

    for (let py = 0; py < N; py++) {
      for (let px = 0; px < N; px++) {
        const nx = (px + 0.5 - C) / C;
        const ny = -(py + 0.5 - C) / C;
        const d = nx * nx + ny * ny;
        if (d >= 1) continue;

        const nz = Math.sqrt(1 - d);
        const diffuse = Math.max(0, nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2]);
        pixIdx.push((py * N + px) * 4);
        nxArr.push(nx);
        nyArr.push(ny);
        nzArr.push(nz);
        shadeArr.push(0.14 + 0.95 * diffuse);
        specRimArr.push([
          Math.pow(
            Math.max(0, (nx * halfVec[0] + ny * halfVec[1] + nz * halfVec[2]) / halfLen),
            70
          ),
          Math.pow(1 - nz, 3),
        ]);
      }
    }

    let rotOffset = 0;
    let drag = false;
    let vx = 0;
    let vy = 0;
    let tilt = 0;
    let lastX = 0;
    let lastY = 0;
    let moved = 0;
    let rafId = 0;

    const draw = () => {
      const dt = img.data;
      const spinOffset = (rotOffset / (2 * PI)) * TW;
      const cloudShift = spinOffset * 0.35 + rotOffset * 8;
      const cosTilt = Math.cos(tilt);
      const sinTilt = Math.sin(tilt);

      for (let n = 0; n < pixIdx.length; n++) {
        const ny = nyArr[n];
        const nz = nzArr[n];
        const y2 = Math.max(-1, Math.min(1, ny * cosTilt + nz * sinTilt));
        const z2 = -ny * sinTilt + nz * cosTilt;
        const latIdx = Math.min(TH - 1, Math.max(0, ((0.5 - Math.asin(y2) / PI) * TH) | 0));
        const u = ((Math.atan2(nxArr[n], z2) / (2 * PI) + 0.5) * TW + spinOffset) % TW | 0;
        const k = latIdx * TW + u;
        const o = k * 3;
        const sh = shadeArr[n];
        const sp = specRimArr[n];

        let R = tex[o] * sh;
        let G = tex[o + 1] * sh;
        let B = tex[o + 2] * sh;

        if (!landMask[k] && sh > 0.3) {
          const spec = sp[0] * 255;
          R += spec; G += spec; B += spec;
        }

        const cloudAlpha = (clouds[latIdx * TW + (((u + cloudShift) % TW) | 0)] / 255) * 0.8;
        const cloudWhite = 255 * Math.min(1, sh + 0.1);
        R = R * (1 - cloudAlpha) + cloudWhite * cloudAlpha;
        G = G * (1 - cloudAlpha) + cloudWhite * cloudAlpha;
        B = B * (1 - cloudAlpha) + cloudWhite * cloudAlpha;

        const rim = sp[1];
        const q = pixIdx[n];
        dt[q] = R + rim * 70;
        dt[q + 1] = G + rim * 150;
        dt[q + 2] = B + rim * 255;
        dt[q + 3] = 255;
      }

      ctx.putImageData(img, 0, 0);

      if (!drag) {
        vx *= 0.95;
        vy *= 0.9;
        rotOffset += 0.004 + vx;
        tilt = Math.max(-1.1, Math.min(1.1, tilt + vy)) * 0.998;
      }

      rafId = requestAnimationFrame(draw);
    };

    const onDown = (e: PointerEvent) => {
      drag = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      vx = 0;
      vy = 0;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      rotOffset -= dx * 0.009;
      tilt = Math.max(-1.1, Math.min(1.1, tilt + dy * 0.006));
      vx = -dx * 0.0045;
      vy = dy * 0.003;
    };
    const onUp = () => {
      drag = false;
      if (moved < 5) onTapRef.current?.();
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <div id="globeWrap">
      <div className="glow" />
      <canvas ref={canvasRef} id="globe" width={360} height={360} aria-label="Rotating globe" />
    </div>
  );
}
