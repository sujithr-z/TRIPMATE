import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const LOOP_DURATION_SECONDS = 24;
export const MIN_PLAYBACK_SPEED = 0.2;
export const MAX_PLAYBACK_SPEED = 3.0;
export const SPEED_STEP = 0.2;
export const FRAME_STEP = 0.02;

export function clampSpeed(speed: number): number {
  const rounded = Math.round(speed * 10) / 10;
  return Math.min(MAX_PLAYBACK_SPEED, Math.max(MIN_PLAYBACK_SPEED, rounded));
}

export function wrapProgress(progress: number): number {
  const mod = progress % 1;
  return mod < 0 ? mod + 1 : mod;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface BirdRig {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  orbitRadiusX: number;
  orbitRadiusZ: number;
  baseHeight: number;
  speed: number;
  phase: number;
  bobAmp: number;
  flapSpeed: number;
}

interface BoatRig {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  waterY: number;
  phase: number;
}

export interface DioramaAnimationOptions {
  world: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  initialPropsVisible?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onProgress?: (progress: number) => void;
  /** Minimum interval (ms) between throttled onProgress callbacks during playback. */
  progressThrottleMs?: number;
}

export interface DioramaAnimationController {
  configure: (framedSize: THREE.Vector3, target: THREE.Vector3) => void;
  update: (deltaSeconds: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => boolean;
  isPlaying: () => boolean;
  setSpeed: (speed: number) => number;
  getSpeed: () => number;
  setProgress: (progress: number) => void;
  getProgress: () => number;
  step: (delta: number) => void;
  setPropsVisible: (visible: boolean) => void;
  arePropsVisible: () => boolean;
  dispose: () => void;
}

function buildCameraCurves(framedSize: THREE.Vector3, target: THREE.Vector3) {
  const span = Math.max(framedSize.x, framedSize.z, 8);
  const h = Math.max(framedSize.y, 1.5);

  const rNear = span * 0.72;
  const rMid = span * 0.92;
  const rFar = span * 1.12;

  const cameraPoints = [
    new THREE.Vector3(target.x + rMid * 0.78, target.y + h * 1.35 + span * 0.34, target.z + rMid * 0.65),
    new THREE.Vector3(target.x + rFar * 0.08, target.y + h * 1.65 + span * 0.42, target.z + rFar * 0.92),
    new THREE.Vector3(target.x - rMid * 0.85, target.y + h * 1.1 + span * 0.28, target.z + rMid * 0.42),
    new THREE.Vector3(target.x - rNear * 0.82, target.y + h * 0.95 + span * 0.24, target.z - rNear * 0.64),
    new THREE.Vector3(target.x + rMid * 0.14, target.y + h * 1.5 + span * 0.38, target.z - rMid * 0.95),
    new THREE.Vector3(target.x + rNear * 0.86, target.y + h * 1.0 + span * 0.26, target.z - rNear * 0.38),
  ];

  const lookOffset = span * 0.08;
  const targetPoints = [
    new THREE.Vector3(target.x + lookOffset * 0.5, target.y + h * 0.1, target.z + lookOffset * 0.2),
    new THREE.Vector3(target.x, target.y + h * 0.16, target.z + lookOffset * 0.5),
    new THREE.Vector3(target.x - lookOffset * 0.5, target.y + h * 0.06, target.z),
    new THREE.Vector3(target.x - lookOffset * 0.35, target.y + h * 0.04, target.z - lookOffset * 0.45),
    new THREE.Vector3(target.x + lookOffset * 0.2, target.y + h * 0.14, target.z - lookOffset * 0.4),
    new THREE.Vector3(target.x + lookOffset * 0.55, target.y + h * 0.08, target.z - lookOffset * 0.1),
  ];

  const cameraCurve = new THREE.CatmullRomCurve3(cameraPoints, true, 'catmullrom', 0.5);
  const targetCurve = new THREE.CatmullRomCurve3(targetPoints, true, 'catmullrom', 0.5);
  return { cameraCurve, targetCurve };
}

function createBirds(
  parent: THREE.Group,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): BirdRig[] {
  const bodyGeo = new THREE.ConeGeometry(0.06, 0.24, 5);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(0.28, 0.018, 0.11);
  wingGeo.translate(0.14, 0, 0);

  const birdMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
    metalness: 0.05,
  });

  geometries.push(bodyGeo, wingGeo);
  materials.push(birdMat);

  const configs = [
    { rx: 0.34, rz: 0.28, hAdd: 1.35, speed: 1, phase: 0.0, bob: 0.12, flap: 7.2 },
    { rx: 0.42, rz: 0.32, hAdd: 1.65, speed: 1, phase: 1.65, bob: 0.15, flap: 6.4 },
    { rx: 0.29, rz: 0.36, hAdd: 1.95, speed: -1, phase: 3.1, bob: 0.1, flap: 7.8 },
    { rx: 0.46, rz: 0.26, hAdd: 2.18, speed: 1, phase: 4.5, bob: 0.14, flap: 6.9 },
  ];

  return configs.map((cfg) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, birdMat);
    group.add(body);

    const leftWing = new THREE.Mesh(wingGeo, birdMat);
    leftWing.position.set(0.02, 0.01, 0);
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, birdMat);
    rightWing.position.set(-0.02, 0.01, 0);
    rightWing.scale.x = -1;
    group.add(rightWing);

    parent.add(group);
    return {
      group,
      leftWing,
      rightWing,
      orbitRadiusX: cfg.rx,
      orbitRadiusZ: cfg.rz,
      baseHeight: cfg.hAdd,
      speed: cfg.speed,
      phase: cfg.phase,
      bobAmp: cfg.bob,
      flapSpeed: cfg.flap,
    };
  });
}

function createBoat(
  parent: THREE.Group,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): BoatRig {
  const group = new THREE.Group();

  const hullGeo = new THREE.BoxGeometry(0.42, 0.14, 0.96);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.78 });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.07;
  group.add(hull);

  const bowGeo = new THREE.ConeGeometry(0.29, 0.34, 4);
  bowGeo.rotateX(Math.PI / 2);
  bowGeo.rotateZ(Math.PI / 4);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.position.set(0, 0.07, 0.62);
  bow.scale.set(1.0, 0.45, 1.0);
  group.add(bow);

  const cabinGeo = new THREE.BoxGeometry(0.28, 0.18, 0.44);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
  const cabin = new THREE.Mesh(cabinGeo, cabinMat);
  cabin.position.set(0, 0.22, -0.06);
  group.add(cabin);

  const canopyGeo = new THREE.BoxGeometry(0.32, 0.04, 0.5);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xc24f32, roughness: 0.8 });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.32, -0.06);
  group.add(canopy);

  const mastGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.62, 6);
  const mast = new THREE.Mesh(mastGeo, hullMat);
  mast.position.set(0, 0.42, 0.2);
  group.add(mast);

  const sailGeo = new THREE.ConeGeometry(0.18, 0.46, 3);
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.7 });
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 0.46, 0.1);
  sail.scale.set(0.15, 1.0, 1.0);
  group.add(sail);

  geometries.push(hullGeo, bowGeo, cabinGeo, canopyGeo, mastGeo, sailGeo);
  materials.push(hullMat, cabinMat, canopyMat, sailMat);

  parent.add(group);
  return {
    group,
    centerX: -3.8,
    centerZ: 3.8,
    radiusX: 1.8,
    radiusZ: 1.1,
    waterY: 0.16,
    phase: 0.4,
  };
}

export function createDioramaAnimation(
  options: DioramaAnimationOptions
): DioramaAnimationController {
  const {
    world,
    camera,
    controls,
    initialPropsVisible = true,
    onPlayingChange,
    onProgress,
    progressThrottleMs = 66,
  } = options;

  let playing = !prefersReducedMotion();
  let speed = 1.0;
  let progress = 0;
  let propClock = 0;
  let lastProgressEmitMs = 0;

  let framedSize = new THREE.Vector3(12, 2.5, 12);
  let baseTarget = controls.target.clone();
  let { cameraCurve, targetCurve } = buildCameraCurves(framedSize, baseTarget);

  const tmpCamPos = new THREE.Vector3();
  const tmpTargetPos = new THREE.Vector3();

  const propsGroup = new THREE.Group();
  propsGroup.name = 'DioramaAnimatedProps';
  propsGroup.visible = initialPropsVisible;
  world.add(propsGroup);

  const propGeometries: THREE.BufferGeometry[] = [];
  const propMaterials: THREE.Material[] = [];
  const birds = createBirds(propsGroup, propGeometries, propMaterials);
  const boat = createBoat(propsGroup, propGeometries, propMaterials);

  const updateProps = (t: number, clockSec: number) => {
    const spanX = Math.max(framedSize.x, 8);
    const spanZ = Math.max(framedSize.z, 8);
    const twoPi = Math.PI * 2;

    for (const b of birds) {
      const angle = b.phase + b.speed * t * twoPi;
      const rx = spanX * b.orbitRadiusX;
      const rz = spanZ * b.orbitRadiusZ;
      const x = baseTarget.x + Math.cos(angle) * rx;
      const z = baseTarget.z + Math.sin(angle) * rz;
      const y = b.baseHeight + Math.sin(clockSec * 1.4 + b.phase) * b.bobAmp;
      b.group.position.set(x, y, z);

      // Face tangent direction of the elliptical loop
      const dx = -Math.sin(angle) * rx * b.speed;
      const dz = Math.cos(angle) * rz * b.speed;
      b.group.rotation.y = Math.atan2(dx, dz);
      b.group.rotation.z = -0.18 * b.speed;

      const flap = Math.sin(clockSec * b.flapSpeed + b.phase * 2) * 0.45;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    const boatAngle = boat.phase + t * twoPi;
    const bx = boat.centerX + Math.cos(boatAngle) * boat.radiusX;
    const bz = boat.centerZ + Math.sin(boatAngle) * boat.radiusZ;
    boat.group.position.set(
      bx,
      boat.waterY + Math.sin(clockSec * 2.1) * 0.03,
      bz
    );
    const bdx = -Math.sin(boatAngle) * boat.radiusX;
    const bdz = Math.cos(boatAngle) * boat.radiusZ;
    boat.group.rotation.y = Math.atan2(bdx, bdz);
    boat.group.rotation.z = Math.sin(clockSec * 1.7) * 0.04;
  };

  const applyCameraAt = (t: number) => {
    cameraCurve.getPointAt(t, tmpCamPos);
    targetCurve.getPointAt(t, tmpTargetPos);
    camera.position.copy(tmpCamPos);
    controls.target.copy(tmpTargetPos);
    controls.update();
  };

  const emitProgress = (force = false) => {
    if (!onProgress) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (force || now - lastProgressEmitMs >= progressThrottleMs) {
      lastProgressEmitMs = now;
      onProgress(progress);
    }
  };

  const setPlaying = (next: boolean) => {
    if (playing === next) return;
    playing = next;
    onPlayingChange?.(playing);
  };

  const handleControlsStart = () => {
    if (playing) {
      setPlaying(false);
    }
  };

  controls.addEventListener('start', handleControlsStart);

  const configure = (size: THREE.Vector3, target: THREE.Vector3) => {
    framedSize = size.clone();
    baseTarget = target.clone();
    const curves = buildCameraCurves(framedSize, baseTarget);
    cameraCurve = curves.cameraCurve;
    targetCurve = curves.targetCurve;

    const topY = Math.max(framedSize.y, 1.5);
    const heightOffsets = [1.35, 1.65, 1.95, 2.18];
    birds.forEach((b, idx) => {
      b.baseHeight = topY + heightOffsets[idx % heightOffsets.length];
    });

    const span = Math.max(framedSize.x, framedSize.z, 8);
    boat.centerX = baseTarget.x - span * 0.34;
    boat.centerZ = baseTarget.z + span * 0.34;
    boat.radiusX = span * 0.14;
    boat.radiusZ = span * 0.085;
    boat.waterY = Math.max(0.14, framedSize.y * 0.04);

    updateProps(progress, propClock);
    if (playing) {
      applyCameraAt(progress);
    }
  };

  const update = (deltaSeconds: number) => {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (playing) {
      progress = wrapProgress(progress + (dt * speed) / LOOP_DURATION_SECONDS);
      propClock += dt * speed;
      applyCameraAt(progress);
      emitProgress(false);
    }
    if (propsGroup.visible) {
      updateProps(progress, propClock);
    }
  };

  const setProgress = (next: number) => {
    progress = wrapProgress(next);
    propClock = progress * LOOP_DURATION_SECONDS;
    applyCameraAt(progress);
    updateProps(progress, propClock);
    emitProgress(true);
  };

  const step = (delta: number) => {
    setProgress(progress + delta);
  };

  const setSpeed = (next: number): number => {
    speed = clampSpeed(next);
    return speed;
  };

  const setPropsVisible = (visible: boolean) => {
    propsGroup.visible = visible;
    if (visible) {
      updateProps(progress, propClock);
    }
  };

  const dispose = () => {
    controls.removeEventListener('start', handleControlsStart);
    world.remove(propsGroup);
    for (const g of propGeometries) g.dispose();
    for (const m of propMaterials) m.dispose();
  };

  // Initialize props position immediately
  updateProps(progress, propClock);

  return {
    configure,
    update,
    setPlaying,
    togglePlaying: () => {
      const next = !playing;
      setPlaying(next);
      return next;
    },
    isPlaying: () => playing,
    setSpeed,
    getSpeed: () => speed,
    setProgress,
    getProgress: () => progress,
    step,
    setPropsVisible,
    arePropsVisible: () => propsGroup.visible,
    dispose,
  };
}
