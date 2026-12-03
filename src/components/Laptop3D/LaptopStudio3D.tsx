import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CSS3DObject,
  CSS3DRenderer,
} from 'three/addons/renderers/CSS3DRenderer.js';
import {
  BookOpen,
  FolderArchive,
  Lock,
  Monitor,
  PanelLeft,
  RotateCcw,
  Unlock,
  User,
  Video,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import {
  cancelVirtualPointerDrag,
  dispatchVirtualLeftDown,
  dispatchVirtualLeftRelease,
  dispatchVirtualMove,
  dispatchVirtualRightClick,
} from '../../core/VirtualPointerEngine';
import { DesktopEnvironment } from '../OS/DesktopEnvironment';
import { BootAndLockScreens } from '../Workstation/BootAndLockScreens';
import {
  buildKeyboardAtlasTexture,
  KEYBOARD_DECK_D,
  KEYBOARD_DECK_W,
  KEYBOARD_KEY_GAP,
  KEYBOARD_KEYS_3D,
  KEYBOARD_ROW_HEIGHT_UNITS,
  KEYBOARD_TOTAL_ROW_HEIGHT_UNITS,
  KEYBOARD_TOTAL_UNITS,
  KeyDef3D,
} from './keyboardLayout3D';

type CameraPreset =
  | 'front_typing'
  | 'screen_close'
  | 'keyboard_close'
  | 'right_charger'
  | 'left_usb';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Elevated ergonomic framing so the 124°-130° reclined HD screen & large curved keys fit portrait & desktop cleanly
  front_typing: { pos: [0, 10.2, 11.4], target: [0, 1.55, 0.25] },
  screen_close: { pos: [0, 7.8, 3.8], target: [0, 3.7, -6.5] },
  keyboard_close: { pos: [0, 7.6, 4.9], target: [0, 0.5, -0.55] },
  right_charger: { pos: [12.8, 4.2, 4.4], target: [6.4, 0.3, -1.7] },
  left_usb: { pos: [-12.8, 4.2, 4.6], target: [-6.4, 0.3, 0.5] },
};

function getResponsivePresetPose(preset: CameraPreset, aspect: number) {
  const base = CAMERA_PRESETS[preset];
  if (
    (preset !== 'front_typing' &&
      preset !== 'screen_close' &&
      preset !== 'keyboard_close') ||
    aspect >= 1.28
  ) {
    return { pos: base.pos, target: base.target, fov: 40 };
  }
  const safeAspect = Math.max(0.42, aspect);
  const fov = THREE.MathUtils.clamp(40 + (1.28 - safeAspect) * 16, 40, 52);
  const scaleCoeff =
    preset === 'screen_close' ? 0.86 : preset === 'keyboard_close' ? 0.86 : 0.92;
  const distScale = Math.max(1, scaleCoeff / safeAspect);
  const target = base.target;
  const dx = (base.pos[0] - target[0]) * distScale;
  const dy = (base.pos[1] - target[1]) * distScale;
  const dz = (base.pos[2] - target[2]) * distScale;
  return {
    pos: [target[0] + dx, target[1] + dy, target[2] + dz] as [number, number, number],
    target,
    fov,
  };
}

/**
 * Generates a tactile, semi-3D curved & sculpted keycap geometry with rounded corners,
 * tapered chamfered skirt, and ergonomic pillowed dome top mapped cleanly to its UV cell.
 */
function createSculptedKeycapGeometry(
  kw: number,
  kh: number,
  kd: number,
  uv: { u0: number; v0: number; u1: number; v1: number },
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(kw, kh, kd, 6, 2, 6);
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  const halfW = kw / 2;
  const halfH = kh / 2;
  const halfD = kd / 2;

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const nx = THREE.MathUtils.clamp(vx / halfW, -1, 1);
    const ny = THREE.MathUtils.clamp(vy / halfH, -1, 1);
    const nz = THREE.MathUtils.clamp(vz / halfD, -1, 1);

    // Map top face (+Y) UVs to exact atlas key cell before tapering
    if (normAttr.getY(i) > 0.5) {
      const u = uv.u0 + (nx * 0.5 + 0.5) * (uv.u1 - uv.u0);
      const v = uv.v1 - (nz * 0.5 + 0.5) * (uv.v1 - uv.v0);
      uvAttr.setXY(i, u, v);
    }

    // Taper from wider bottom skirt (1.0) to wide sculpted key top (0.93)
    const taper = ny > 0.5 ? 0.93 : ny > -0.2 ? 0.968 : 1.0;

    // Gentle rounded-corner tuck on outer corners
    const cornerDist = Math.max(0, Math.abs(nx) - 0.68) * Math.max(0, Math.abs(nz) - 0.68);
    const cornerScale = 1 - cornerDist * 0.45;

    let nextX = vx * taper * cornerScale;
    let nextZ = vz * taper * cornerScale;
    let nextY = vy;

    // Semi-3D pillowed curved top cushion + soft beveled edge roll
    if (ny > 0.5) {
      const dome =
        0.028 *
        Math.cos(nx * Math.PI * 0.42) *
        Math.cos(nz * Math.PI * 0.42);
      const edgeDrop =
        (Math.abs(nx) > 0.92 || Math.abs(nz) > 0.92) ? -0.012 : 0;
      nextY += dome + edgeDrop;
    }

    posAttr.setXYZ(i, nextX, nextY, nextZ);
  }

  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createPowerIconTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  // Crisp glowing power symbol ⏻
  const cx = 128;
  const cy = 66;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, -Math.PI * 0.32, Math.PI * 1.32, false);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 36);
  ctx.lineTo(cx, cy - 6);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function drawFallbackScreenCanvas(
  canvas: HTMLCanvasElement,
  powerPhase: string,
  bootProgress: number,
  batteryLevel: number,
  chargerConnected: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  if (powerPhase === 'off') {
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (powerPhase === 'bios') {
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('HP Pavilion Firmware BIOS v2.4', 24, 42);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px monospace';
    ctx.fillText('Checking System Memory... 16384 MB OK', 24, 72);
    ctx.fillText('Windows 10 Pro Partition (16.0 GB)... OK', 24, 96);
    ctx.fillText(
      `Power: ${chargerConnected ? 'AC + Battery' : 'Battery'} (${batteryLevel}%)`,
      24,
      120,
    );
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 146, 220, 10);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(24, 146, Math.round((220 * Math.min(100, bootProgress)) / 100), 10);
    return;
  }

  if (powerPhase === 'booting' || powerPhase === 'shutting_down') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#005a9e');
    bg.addColorStop(0.5, '#0078d7');
    bg.addColorStop(1, '#004578');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    const cx = w / 2;
    const cy = h / 2 - 22;
    ctx.fillRect(cx - 22, cy - 22, 20, 20);
    ctx.fillRect(cx + 2, cy - 22, 20, 20);
    ctx.fillRect(cx - 22, cy + 2, 20, 20);
    ctx.fillRect(cx + 2, cy + 2, 20, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Windows 10 Pro', cx, cy + 56);
    ctx.textAlign = 'left';
    return;
  }

  // Lock or Desktop warm tiger backdrop fallback behind live CSS3D DOM
  const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.45, w * 0.65);
  g.addColorStop(0, '#fbbf24');
  g.addColorStop(0.55, '#c2410c');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (powerPhase === 'desktop') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, h - 32, w, 32);
  }
}

const _targetVec = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.22);
const _planeHit = new THREE.Vector3();

function createIntelStickerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 176);
  g.addColorStop(0, '#0284c7');
  g.addColorStop(1, '#0369a1');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 176);
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic bold 42px Inter, system-ui, sans-serif';
  ctx.fillText('intel', 24, 62);
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('inside', 24, 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx.fillText('CORE i3', 24, 146);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createBezelLogoTexture(
  text: string,
  w: number,
  h: number,
  font: string,
  circleBadge = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  if (circleBadge) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  } else {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeskWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2dac7';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(155, 138, 110, 0.14)';
  for (let y = 0; y < 512; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(y * 0.1) * 2);
    ctx.lineTo(512, y + Math.cos(y * 0.08) * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

interface LaptopStudio3DProps {
  onOpenMenu?: () => void;
  onOpenCurriculum?: () => void;
  onOpenRecorder?: () => void;
  onOpenProfile?: () => void;
  onOpenExport?: () => void;
  onOpenPcMirror?: () => void;
  recordingActive?: boolean;
}

export const LaptopStudio3D: React.FC<LaptopStudio3DProps> = ({
  onOpenMenu,
  onOpenCurriculum,
  onOpenRecorder,
  onOpenProfile,
  onOpenExport,
  onOpenPcMirror,
  recordingActive,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const cssMountRef = useRef<HTMLDivElement | null>(null);

  const [screenMountEl, setScreenMountEl] = useState<HTMLDivElement | null>(null);
  const [cameraLocked, setCameraLocked] = useState(true);
  const [preset, setPreset] = useState<CameraPreset>('front_typing');
  const [lidAngleDeg, setLidAngleDeg] = useState<number>(124);
  const [lidDockCollapsed, setLidDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const boot = useSimulatorStore((s) => s.boot);
  const desktop = useSimulatorStore((s) => s.desktop);
  const pressPowerButton = useSimulatorStore((s) => s.pressPowerButton);
  const toggleCharger = useSimulatorStore((s) => s.toggleCharger);
  const toggleUsb = useSimulatorStore((s) => s.toggleUsb);
  const inspectHardwarePart = useSimulatorStore((s) => s.inspectHardwarePart);
  const moveVirtualCursor = useSimulatorStore((s) => s.moveVirtualCursor);
  const triggerVirtualKey = useSimulatorStore((s) => s.triggerVirtualKey);
  const setWorkspaceView = useSimulatorStore((s) => s.setWorkspaceView);

  const stateRef = useRef({
    hardware,
    boot,
    cameraLocked,
    preset,
    lidAngleDeg,
  });
  stateRef.current = { hardware, boot, cameraLocked, preset, lidAngleDeg };

  const controlsApiRef = useRef<{
    zoomBy: (factor: number) => void;
    applyPreset: (p: CameraPreset) => void;
    setLidAngle: (deg: number) => void;
    requestRender: () => void;
    syncScreenSurface: () => void;
  } | null>(null);

  // Sync CSS3D visibility, lid openness, and WebGL backup screen surface
  useEffect(() => {
    if (screenMountEl) {
      screenMountEl.style.pointerEvents = 'none';
      screenMountEl.style.opacity =
        boot.powerPhase === 'off' || lidAngleDeg < 16 ? '0' : '1';
    }
    controlsApiRef.current?.syncScreenSurface();
    controlsApiRef.current?.requestRender();
  }, [
    boot.powerPhase,
    boot.bootProgress,
    boot.biosSetupOpen,
    boot.pinAttempt,
    desktop.wallpaperId,
    hardware.chargerConnected,
    hardware.usbConnected,
    hardware.batteryLevel,
    cameraLocked,
    preset,
    lidAngleDeg,
    screenMountEl,
  ]);

  useEffect(() => {
    const stage = stageRef.current;
    const webglMount = webglMountRef.current;
    const cssMount = cssMountRef.current;
    if (!stage || !webglMount || !cssMount) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const initW = stage.clientWidth || 1000;
    const initH = stage.clientHeight || 640;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initW, initH);

    webglMount.innerHTML = '';
    renderer.domElement.style.touchAction = 'none';
    webglMount.appendChild(renderer.domElement);

    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(initW, initH);
    cssRenderer.domElement.style.position = 'absolute';
    cssRenderer.domElement.style.inset = '0';
    cssRenderer.domElement.style.pointerEvents = 'none';
    cssRenderer.domElement.style.direction = 'ltr';
    cssRenderer.domElement.style.textAlign = 'left';
    const cssViewEl = cssRenderer.domElement.firstElementChild as HTMLElement | null;
    const cssCamEl = cssViewEl?.firstElementChild as HTMLElement | null;
    if (cssViewEl) {
      cssViewEl.style.position = 'absolute';
      cssViewEl.style.left = '0px';
      cssViewEl.style.top = '0px';
      cssViewEl.style.direction = 'ltr';
    }
    if (cssCamEl) {
      cssCamEl.style.position = 'absolute';
      cssCamEl.style.left = '0px';
      cssCamEl.style.top = '0px';
      cssCamEl.style.direction = 'ltr';
    }
    cssMount.innerHTML = '';
    cssMount.appendChild(cssRenderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd9d4ca);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const initPose = getResponsivePresetPose('front_typing', initW / initH);
    const camera = new THREE.PerspectiveCamera(initPose.fov, initW / initH, 0.1, 140);
    camera.position.set(...initPose.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.rotateSpeed = 0.32;
    controls.zoomSpeed = 0.42;
    controls.panSpeed = 0.38;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 4.2;
    controls.maxDistance = 42;
    controls.target.set(...initPose.target);
    controls.enabled = !stateRef.current.cameraLocked;

    // Room Lighting (warm natural room + soft bounce)
    const hemi = new THREE.HemisphereLight(0xfefcf7, 0x8b7e6d, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
    keyLight.position.set(-7, 16, 13);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    fillLight.position.set(10, 8, 8);
    scene.add(fillLight);

    // 1. 3D Room & Desk Environment (with full 160° lid clearance)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const deskTex = createDeskWoodTexture(maxAniso);
    const deskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.8, 30),
      new THREE.MeshStandardMaterial({
        map: deskTex,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    deskMesh.position.set(0, -0.4, -2.0);
    deskMesh.receiveShadow = true;
    scene.add(deskMesh);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd8d3c8,
      roughness: 0.92,
      metalness: 0.0,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(56, 28), wallMat);
    backWall.position.set(0, 11, -16.5);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-16, 11, -2.0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Dark Walnut Wardrobe on back-right (with full 160° lid clearance)
    const wardrobeGroup = new THREE.Group();
    const wardrobeBody = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 16, 3.6),
      new THREE.MeshStandardMaterial({
        color: 0x1e1916,
        roughness: 0.48,
        metalness: 0.12,
      }),
    );
    wardrobeBody.position.set(6.4, 7.6, -14.5);
    wardrobeGroup.add(wardrobeBody);

    const handleMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      metalness: 0.85,
      roughness: 0.25,
    });
    const handle1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 3.4, 12),
      handleMat,
    );
    handle1.position.set(5.0, 7.6, -12.62);
    const handle2 = handle1.clone();
    handle2.position.set(5.8, 7.6, -12.62);
    wardrobeGroup.add(handle1, handle2);
    scene.add(wardrobeGroup);

    // 2. HP Pavilion g4 Laptop Chassis
    const laptopGroup = new THREE.Group();
    scene.add(laptopGroup);

    const silverChassisMat = new THREE.MeshPhysicalMaterial({
      color: 0xb6bbc2,
      metalness: 0.72,
      roughness: 0.34,
      clearcoat: 0.22,
    });
    const bezelBlackMat = new THREE.MeshStandardMaterial({
      color: 0x14171c,
      roughness: 0.45,
      metalness: 0.15,
    });
    const keyboardWellMat = new THREE.MeshStandardMaterial({
      color: 0x0c0f14,
      roughness: 0.78,
      metalness: 0.06,
    });
    const keyBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1b2029,
      roughness: 0.44,
      metalness: 0.12,
    });
    const portMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.22,
    });

    const baseWidth = 13.6;
    const baseDepth = 9.0;
    const baseHeight = 0.44;

    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth),
      silverChassisMat,
    );
    baseMesh.position.set(0, baseHeight / 2, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    laptopGroup.add(baseMesh);

    // Dark recessed keyboard well (expanded edge-to-edge for larger tactile keys)
    const wellWidth = 13.36;
    const wellDepth = 5.66;
    const wellMesh = new THREE.Mesh(
      new THREE.BoxGeometry(wellWidth, 0.06, wellDepth),
      keyboardWellMat,
    );
    wellMesh.position.set(0, baseHeight - 0.01, -0.88);
    wellMesh.receiveShadow = true;
    laptopGroup.add(wellMesh);

    // Intel Core i3 Sticker on front-right palm rest
    const intelSticker = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.65),
      new THREE.MeshBasicMaterial({ map: createIntelStickerTexture(maxAniso) }),
    );
    intelSticker.rotation.x = -Math.PI / 2;
    intelSticker.position.set(5.1, baseHeight + 0.005, 3.25);
    laptopGroup.add(intelSticker);

    // Pavilion series deck badge top-right above keyboard
    const deckBrand = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.24),
      new THREE.MeshBasicMaterial({
        map: createBezelLogoTexture(
          'HP Pavilion series',
          256,
          40,
          '600 22px Inter, sans-serif',
        ),
        transparent: true,
      }),
    );
    deckBrand.rotation.x = -Math.PI / 2;
    deckBrand.position.set(5.1, baseHeight + 0.005, -3.96);
    laptopGroup.add(deckBrand);

    // 3. Top-Left HP Power Button (⏻ icon) + Generous Non-Overlapping Hitbox + LED
    const powerBtnGroup = new THREE.Group();
    const powerBtnBaseY = baseHeight + 0.032;
    powerBtnGroup.position.set(-5.45, powerBtnBaseY, -4.02);
    laptopGroup.add(powerBtnGroup);

    const powerBtnRing = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.045, 0.46),
      bezelBlackMat,
    );
    powerBtnRing.position.set(0, -0.01, 0);
    powerBtnGroup.add(powerBtnRing);

    const powerBtnMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.35,
    });
    const powerBtnMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.095, 0.36),
      powerBtnMat,
    );
    powerBtnMesh.userData = { interactKind: 'power_button' };
    powerBtnGroup.add(powerBtnMesh);

    const powerIconTex = createPowerIconTexture(maxAniso);
    const powerIconMat = new THREE.MeshStandardMaterial({
      map: powerIconTex,
      emissiveMap: powerIconTex,
      emissive: new THREE.Color(0xcbd5e1),
      emissiveIntensity: 0.55,
      roughness: 0.28,
    });
    const powerIconTop = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.32),
      powerIconMat,
    );
    powerIconTop.rotation.x = -Math.PI / 2;
    powerIconTop.position.set(0, 0.052, 0);
    powerIconTop.userData = { interactKind: 'power_button' };
    powerBtnGroup.add(powerIconTop);

    // Hit target sized cleanly behind Row 0 so tapping Esc/F1 never triggers power button
    const powerBtnHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.52, 0.62),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.001,
        depthWrite: false,
      }),
    );
    powerBtnHitMesh.position.set(0, 0.16, 0);
    powerBtnHitMesh.userData = { interactKind: 'power_button' };
    powerBtnGroup.add(powerBtnHitMesh);

    const powerLedDotMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.2,
    });
    const powerLedDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      powerLedDotMat,
    );
    powerLedDot.position.set(-4.7, baseHeight + 0.032, -4.02);
    powerLedDot.userData = { interactKind: 'power_button' };
    laptopGroup.add(powerLedDot);

    // 4. Enlarged Precision Touchpad + Large Responsive Physical Left & Right Buttons
    const createRoundedRectGeo = (w: number, d: number, r: number, depth: number) => {
      const shape = new THREE.Shape();
      const hw = w / 2;
      const hd = d / 2;
      shape.moveTo(-hw + r, -hd);
      shape.lineTo(hw - r, -hd);
      shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
      shape.lineTo(hw, hd - r);
      shape.quadraticCurveTo(hw, hd, hw - r, hd);
      shape.lineTo(-hw + r, hd);
      shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
      shape.lineTo(-hw, -hd + r);
      shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      const extrude = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments: 10,
      });
      extrude.rotateX(-Math.PI / 2);
      return extrude;
    };

    const touchpadRing = new THREE.Mesh(
      createRoundedRectGeo(5.12, 1.72, 0.22, 0.014),
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.48,
        metalness: 0.45,
      }),
    );
    touchpadRing.position.set(-0.15, baseHeight + 0.001, 2.78);
    laptopGroup.add(touchpadRing);

    const touchpadPad = new THREE.Mesh(
      createRoundedRectGeo(4.94, 1.56, 0.18, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0x1a202c,
        roughness: 0.36,
        metalness: 0.14,
      }),
    );
    touchpadPad.position.set(-0.15, baseHeight + 0.005, 2.78);
    touchpadPad.userData = { interactKind: 'touchpad' };
    laptopGroup.add(touchpadPad);

    const touchpadHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.16, 0.22, 1.7),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.001,
        depthWrite: false,
      }),
    );
    touchpadHitMesh.position.set(-0.15, baseHeight + 0.1, 2.78);
    touchpadHitMesh.userData = { interactKind: 'touchpad' };
    laptopGroup.add(touchpadHitMesh);

    const leftBtnMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b2,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0,
      metalness: 0.55,
      roughness: 0.32,
    });
    const rightBtnMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b2,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0,
      metalness: 0.55,
      roughness: 0.32,
    });

    const btnBaseY = baseHeight + 0.024;
    const leftClickBtn = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.11, 0.66),
      leftBtnMat,
    );
    leftClickBtn.position.set(-1.42, btnBaseY, 3.98);
    leftClickBtn.userData = { interactKind: 'left_click_btn' };
    laptopGroup.add(leftClickBtn);

    const rightClickBtn = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.11, 0.66),
      rightBtnMat,
    );
    rightClickBtn.position.set(1.12, btnBaseY, 3.98);
    rightClickBtn.userData = { interactKind: 'right_click_btn' };
    laptopGroup.add(rightClickBtn);

    const leftClickLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.28),
      new THREE.MeshBasicMaterial({
        map: createBezelLogoTexture('L', 96, 48, '700 32px Inter, sans-serif'),
        transparent: true,
        opacity: 0.72,
      }),
    );
    leftClickLabel.rotation.x = -Math.PI / 2;
    leftClickLabel.position.set(0, 0.058, 0);
    leftClickLabel.userData = { interactKind: 'left_click_btn' };
    leftClickBtn.add(leftClickLabel);

    const rightClickLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.28),
      new THREE.MeshBasicMaterial({
        map: createBezelLogoTexture('R', 96, 48, '700 32px Inter, sans-serif'),
        transparent: true,
        opacity: 0.72,
      }),
    );
    rightClickLabel.rotation.x = -Math.PI / 2;
    rightClickLabel.position.set(0, 0.058, 0);
    rightClickLabel.userData = { interactKind: 'right_click_btn' };
    rightClickBtn.add(rightClickLabel);

    const leftClickHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.52, 0.34, 0.84),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.001,
        depthWrite: false,
      }),
    );
    leftClickHitMesh.position.set(-1.42, baseHeight + 0.14, 3.98);
    leftClickHitMesh.userData = { interactKind: 'left_click_btn' };
    laptopGroup.add(leftClickHitMesh);

    const rightClickHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.52, 0.34, 0.84),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.001,
        depthWrite: false,
      }),
    );
    rightClickHitMesh.position.set(1.12, baseHeight + 0.14, 3.98);
    rightClickHitMesh.userData = { interactKind: 'right_click_btn' };
    laptopGroup.add(rightClickHitMesh);

    // Subtle divider line between L/R physical mouse buttons
    const btnGap = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.116, 0.66),
      bezelBlackMat,
    );
    btnGap.position.set(-0.15, btnBaseY + 0.002, 3.98);
    laptopGroup.add(btnGap);

    // 5. Full 84-Key Animated Sculpted Semi-3D Curved Bilingual Keyboard
    const { texture: atlasTex, getCellUV } = buildKeyboardAtlasTexture(
      maxAniso,
      !isSoftwareGl,
    );
    const atlasMat = new THREE.MeshStandardMaterial({
      map: atlasTex,
      emissive: 0xffffff,
      emissiveMap: atlasTex,
      emissiveIntensity: 0.56,
      roughness: 0.32,
      metalness: 0.06,
    });

    const deckInnerW = KEYBOARD_DECK_W;
    const deckInnerD = KEYBOARD_DECK_D;
    const unitW = deckInnerW / KEYBOARD_TOTAL_UNITS;
    const totalRowHeightUnits = KEYBOARD_TOTAL_ROW_HEIGHT_UNITS;
    const unitD = deckInnerD / totalRowHeightUnits;
    const keyGap = KEYBOARD_KEY_GAP;
    const rowTopZ = -0.88 - deckInnerD / 2;

    const rowOffsetsZ: number[] = [];
    const rowHeights = KEYBOARD_ROW_HEIGHT_UNITS;
    let zAccum = rowTopZ;
    rowHeights.forEach((rh, idx) => {
      rowOffsetsZ[idx] = zAccum + (rh * unitD) / 2;
      zAccum += rh * unitD;
    });

    const keyInteractables: THREE.Object3D[] = [];
    const keyAnimMap = new Map<
      string,
      { group: THREE.Group; baseY: number; targetDepress: number }
    >();
    const physicalCodeToKeyDefs = new Map<string, KeyDef3D[]>();

    KEYBOARD_KEYS_3D.forEach((kDef, idx) => {
      const kw = kDef.widthUnits * unitW - keyGap;
      const kd = kDef.heightUnits * unitD - keyGap;
      const kh = 0.155;

      const keyGroup = new THREE.Group();
      const kx = -deckInnerW / 2 + (kDef.xUnits + kDef.widthUnits / 2) * unitW;
      const kz = rowOffsetsZ[kDef.row];
      const baseY = baseHeight + 0.04;
      keyGroup.position.set(kx, baseY, kz);

      const sculptedGeo = createSculptedKeycapGeometry(
        kw,
        kh,
        kd,
        getCellUV(idx),
      );
      const sculptedKeyMesh = new THREE.Mesh(sculptedGeo, [
        keyBaseMat,
        keyBaseMat,
        atlasMat,
        keyBaseMat,
        keyBaseMat,
        keyBaseMat,
      ]);
      sculptedKeyMesh.userData = { interactKind: 'key', keyDef: kDef };

      keyGroup.add(sculptedKeyMesh);
      laptopGroup.add(keyGroup);

      keyInteractables.push(sculptedKeyMesh);
      keyAnimMap.set(kDef.id, { group: keyGroup, baseY, targetDepress: 0 });

      kDef.physicalCodes.forEach((code) => {
        const list = physicalCodeToKeyDefs.get(code) || [];
        list.push(kDef);
        physicalCodeToKeyDefs.set(code, list);
      });
    });

    // 6. Side Ports + Draggable AC Charger (Right) & USB Drive/Cable (Left)
    // Right DC Port
    const dcPort = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16),
      portMetalMat,
    );
    dcPort.rotation.z = Math.PI / 2;
    dcPort.position.set(baseWidth / 2 + 0.01, 0.22, -2.25);
    laptopGroup.add(dcPort);

    const chargeLedMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
    });
    const chargeLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      chargeLedMat,
    );
    chargeLed.position.set(baseWidth / 2 + 0.02, 0.24, -1.9);
    laptopGroup.add(chargeLed);

    // Draggable 3D Charger Plug (Right Side)
    const chargerPlugGroup = new THREE.Group();
    const chargerSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.21, 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.45 }),
    );
    chargerSleeve.rotation.z = Math.PI / 2;
    chargerSleeve.position.set(0.4, 0, 0);
    chargerSleeve.userData = { interactKind: 'charger_plug' };

    const chargerTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.34, 16),
      portMetalMat,
    );
    chargerTip.rotation.z = Math.PI / 2;
    chargerTip.position.set(-0.2, 0, 0);
    chargerTip.userData = { interactKind: 'charger_plug' };

    chargerPlugGroup.add(chargerSleeve, chargerTip);
    chargerPlugGroup.position.set(
      stateRef.current.hardware.chargerConnected ? 7.02 : 8.7,
      0.22,
      -2.25,
    );
    scene.add(chargerPlugGroup);

    const chargerCableMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.65,
    });
    let chargerCableMesh: THREE.Mesh | null = null;
    const updateChargerCable = () => {
      if (chargerCableMesh) {
        scene.remove(chargerCableMesh);
        chargerCableMesh.geometry.dispose();
      }
      const p = chargerPlugGroup.position;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(p.x + 0.85, p.y, p.z),
        new THREE.Vector3(p.x + 2.1, 0.14, p.z + 0.35),
        new THREE.Vector3(p.x + 3.4, 0.07, p.z - 0.6),
        new THREE.Vector3(12.2, 0.06, -4.8),
      ]);
      chargerCableMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 22, 0.075, 10, false),
        chargerCableMat,
      );
      chargerCableMesh.castShadow = true;
      scene.add(chargerCableMesh);
    };
    updateChargerCable();

    // Left USB Port
    const usbPortMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.15, 0.56),
      portMetalMat,
    );
    usbPortMesh.position.set(-baseWidth / 2 - 0.01, 0.22, 0.65);
    laptopGroup.add(usbPortMesh);

    // Draggable 3D White USB Plug + White Curved Cable (Photo 1 left side)
    const usbPlugGroup = new THREE.Group();
    const usbWhiteBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.22, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32 }),
    );
    usbWhiteBody.position.set(-0.35, 0, 0);
    usbWhiteBody.userData = { interactKind: 'usb_plug' };

    const usbMetalTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.13, 0.34),
      portMetalMat,
    );
    usbMetalTip.position.set(0.2, 0, 0);
    usbMetalTip.userData = { interactKind: 'usb_plug' };

    usbPlugGroup.add(usbWhiteBody, usbMetalTip);
    usbPlugGroup.position.set(
      stateRef.current.hardware.usbConnected ? -7.06 : -8.8,
      0.22,
      0.65,
    );
    scene.add(usbPlugGroup);

    const usbCableMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
    });
    let usbCableMesh: THREE.Mesh | null = null;
    const updateUsbCable = () => {
      if (usbCableMesh) {
        scene.remove(usbCableMesh);
        usbCableMesh.geometry.dispose();
      }
      const p = usbPlugGroup.position;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(p.x - 0.78, p.y, p.z),
        new THREE.Vector3(p.x - 2.0, 0.1, p.z + 0.9),
        new THREE.Vector3(p.x - 2.3, 0.07, p.z + 2.9),
        new THREE.Vector3(-9.4, 0.06, 5.2),
      ]);
      usbCableMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 22, 0.065, 10, false),
        usbCableMat,
      );
      usbCableMesh.castShadow = true;
      scene.add(usbCableMesh);
    };
    updateUsbCable();

    // 7. Articulated Display Lid (0° shut flat -> 160° wide recline), Hinges, Badge & CSS3D Screen
    let currentLidAngleDeg = stateRef.current.lidAngleDeg;
    const lidGroup = new THREE.Group();
    const applyLidAngleTransform = (deg: number) => {
      const clamped = THREE.MathUtils.clamp(deg, 0, 160);
      lidGroup.rotation.x = ((90 - clamped) * Math.PI) / 180;
      const closeFactor = Math.max(0, Math.cos((clamped * Math.PI) / 180));
      lidGroup.position.set(
        0,
        baseHeight - 0.02 + closeFactor * 0.36,
        -baseDepth / 2 + 0.12 - closeFactor * 0.08,
      );
    };
    applyLidAngleTransform(currentLidAngleDeg);
    laptopGroup.add(lidGroup);

    // Silver left & right hinges
    const hingeGeo = new THREE.BoxGeometry(0.75, 0.34, 0.34);
    const leftHinge = new THREE.Mesh(hingeGeo, silverChassisMat);
    leftHinge.position.set(-5.25, 0.08, 0.04);
    leftHinge.userData = { interactKind: 'lid_hinge' };
    const rightHinge = new THREE.Mesh(hingeGeo, silverChassisMat);
    rightHinge.position.set(5.25, 0.08, 0.04);
    rightHinge.userData = { interactKind: 'lid_hinge' };
    lidGroup.add(leftHinge, rightHinge);

    const lidW = 13.6;
    const lidH = 8.45;
    const lidBack = new THREE.Mesh(
      new THREE.BoxGeometry(lidW, lidH, 0.24),
      bezelBlackMat,
    );
    lidBack.position.set(0, lidH / 2 + 0.14, -0.05);
    lidBack.castShadow = true;
    lidBack.userData = { interactKind: 'lid_hinge' };
    lidGroup.add(lidBack);

    // Subtle top lid grip bar so dragging top edge cleanly opens/closes/reclines lid 0°..130°
    const topLidGripMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.24, 0.36),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.4,
        metalness: 0.45,
      }),
    );
    topLidGripMesh.position.set(0, lidH + 0.14, -0.02);
    topLidGripMesh.userData = { interactKind: 'lid_hinge' };
    lidGroup.add(topLidGripMesh);

    // Matte dark LCD screen backing plane + synchronized WebGL fallback CanvasTexture
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 512;
    fallbackCanvas.height = 288;
    drawFallbackScreenCanvas(
      fallbackCanvas,
      stateRef.current.boot.powerPhase,
      stateRef.current.boot.bootProgress,
      stateRef.current.hardware.batteryLevel,
      stateRef.current.hardware.chargerConnected,
    );
    const fallbackTex = new THREE.CanvasTexture(fallbackCanvas);
    fallbackTex.colorSpace = THREE.SRGBColorSpace;
    fallbackTex.anisotropy = Math.min(4, maxAniso);

    const screenBackingMat = new THREE.MeshStandardMaterial({
      color: 0x05070b,
      map: fallbackTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: fallbackTex,
      emissiveIntensity:
        stateRef.current.boot.powerPhase === 'off' || currentLidAngleDeg < 16
          ? 0
          : 0.92,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    const screenBacking = new THREE.Mesh(
      new THREE.PlaneGeometry(12.8, 7.2),
      screenBackingMat,
    );
    screenBacking.position.set(0, 4.48, 0.075);
    lidGroup.add(screenBacking);

    const syncScreenSurface = () => {
      const st = stateRef.current;
      drawFallbackScreenCanvas(
        fallbackCanvas,
        st.boot.powerPhase,
        st.boot.bootProgress,
        st.hardware.batteryLevel,
        st.hardware.chargerConnected,
      );
      fallbackTex.needsUpdate = true;
      screenBackingMat.emissiveIntensity =
        st.boot.powerPhase === 'off' || currentLidAngleDeg < 16 ? 0 : 0.92;
    };

    // Bottom HP circular badge + Pavilion g4 text
    const hpBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.48),
      new THREE.MeshBasicMaterial({
        map: createBezelLogoTexture('hp', 128, 128, 'italic bold 66px Inter, sans-serif', true),
        transparent: true,
      }),
    );
    hpBadge.position.set(0, 0.5, 0.075);
    lidGroup.add(hpBadge);

    const pavBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.28),
      new THREE.MeshBasicMaterial({
        map: createBezelLogoTexture('Pavilion g4', 256, 48, '500 30px Inter, sans-serif'),
        transparent: true,
      }),
    );
    pavBadge.position.set(5.25, 0.5, 0.075);
    lidGroup.add(pavBadge);

    // Top-center Webcam + realistic gray privacy tape (Photo 1 signature!)
    const tapeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.36),
      new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.85,
        metalness: 0.02,
      }),
    );
    tapeMesh.position.set(0, 8.32, 0.076);
    lidGroup.add(tapeMesh);

    const webcamLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.2 }),
    );
    webcamLens.position.set(0, 8.32, 0.078);
    lidGroup.add(webcamLens);

    // Live Windows 10 Pro CSS3DObject Screen (800x450 scaled by 0.016 = 12.8 x 7.2 world units for crisp HD legibility)
    const screenEl = document.createElement('div');
    screenEl.dataset.pcCssScreen = 'true';
    screenEl.style.width = '800px';
    screenEl.style.height = '450px';
    screenEl.style.left = '0px';
    screenEl.style.top = '0px';
    screenEl.style.margin = '0px';
    screenEl.style.direction = 'ltr';
    screenEl.style.transformOrigin = '50% 50%';
    screenEl.style.backfaceVisibility = 'visible';
    screenEl.style.willChange = 'transform';
    screenEl.style.overflow = 'hidden';
    screenEl.style.background = '#05070b';
    screenEl.style.borderRadius = '4px';
    screenEl.style.opacity =
      stateRef.current.boot.powerPhase === 'off' || currentLidAngleDeg < 16
        ? '0'
        : '1';

    const cssScreenObj = new CSS3DObject(screenEl);
    // Keep pointerEvents strictly 'none' so 3D touch/zoom/orbit never gets hijacked;
    // VirtualPointerEngine temporarily overrides it during virtual cursor hit-testing.
    screenEl.style.pointerEvents = 'none';
    cssScreenObj.position.set(0, 4.48, 0.088);
    cssScreenObj.scale.set(0.016, 0.016, 0.016);
    lidGroup.add(cssScreenObj);
    setScreenMountEl(screenEl);

    // All raycastable 3D interactive meshes
    const interactables: THREE.Object3D[] = [
      powerBtnHitMesh,
      powerBtnMesh,
      powerIconTop,
      powerLedDot,
      leftClickHitMesh,
      rightClickHitMesh,
      leftClickBtn,
      rightClickBtn,
      touchpadHitMesh,
      touchpadPad,
      chargerSleeve,
      chargerTip,
      usbWhiteBody,
      usbMetalTip,
      topLidGripMesh,
      lidBack,
      leftHinge,
      rightHinge,
      ...keyInteractables,
    ];

    // Render loop + Animation Scheduler
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let userDraggingOrbit = false;
    let cameraAnimating = false;
    let lastTime = performance.now();

    let chargerLastX = chargerPlugGroup.position.x;
    let chargerLastZ = chargerPlugGroup.position.z;
    let usbLastX = usbPlugGroup.position.x;
    let usbLastZ = usbPlugGroup.position.z;
    let activeDragPlug: null | 'charger' | 'usb' = null;
    let activeDragLid = false;
    let dragLidStartY = 0;
    let dragLidStartAngle = stateRef.current.lidAngleDeg;
    let leftBtnDownAt = 0;
    let leftBtnTargetDepress = 0;
    let rightBtnTargetDepress = 0;
    let powerBtnTargetDepress = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min(0.08, (now - lastTime) / 1000);
        lastTime = now;

        const st = stateRef.current;
        let needsAnother = false;

        // Animate 78 individual keys
        keyAnimMap.forEach((k) => {
          const goalY = k.baseY - k.targetDepress;
          if (Math.abs(k.group.position.y - goalY) > 0.002) {
            k.group.position.y = THREE.MathUtils.damp(
              k.group.position.y,
              goalY,
              26,
              delta,
            );
            needsAnother = true;
          } else {
            k.group.position.y = goalY;
          }
        });

        // Animate L/R physical mouse buttons with emissive feedback
        const lGoalY = btnBaseY - leftBtnTargetDepress;
        leftBtnMat.emissiveIntensity = leftBtnTargetDepress > 0 ? 0.55 : 0;
        if (Math.abs(leftClickBtn.position.y - lGoalY) > 0.002) {
          leftClickBtn.position.y = THREE.MathUtils.damp(
            leftClickBtn.position.y,
            lGoalY,
            24,
            delta,
          );
          needsAnother = true;
        } else {
          leftClickBtn.position.y = lGoalY;
        }

        const rGoalY = btnBaseY - rightBtnTargetDepress;
        rightBtnMat.emissiveIntensity = rightBtnTargetDepress > 0 ? 0.55 : 0;
        if (Math.abs(rightClickBtn.position.y - rGoalY) > 0.002) {
          rightClickBtn.position.y = THREE.MathUtils.damp(
            rightClickBtn.position.y,
            rGoalY,
            24,
            delta,
          );
          needsAnother = true;
        } else {
          rightClickBtn.position.y = rGoalY;
        }

        const pGoalY = powerBtnBaseY - powerBtnTargetDepress;
        if (Math.abs(powerBtnGroup.position.y - pGoalY) > 0.002) {
          powerBtnGroup.position.y = THREE.MathUtils.damp(
            powerBtnGroup.position.y,
            pGoalY,
            24,
            delta,
          );
          needsAnother = true;
        } else {
          powerBtnGroup.position.y = pGoalY;
        }

        // Smoothly damp Charger & USB plugs unless user is actively dragging them
        if (activeDragPlug !== 'charger') {
          const targetX = st.hardware.chargerConnected ? 7.02 : 8.7;
          const targetZ = -2.25;
          if (
            Math.abs(chargerPlugGroup.position.x - targetX) > 0.01 ||
            Math.abs(chargerPlugGroup.position.z - targetZ) > 0.01
          ) {
            chargerPlugGroup.position.x = THREE.MathUtils.damp(
              chargerPlugGroup.position.x,
              targetX,
              12,
              delta,
            );
            chargerPlugGroup.position.z = THREE.MathUtils.damp(
              chargerPlugGroup.position.z,
              targetZ,
              12,
              delta,
            );
            needsAnother = true;
          } else {
            chargerPlugGroup.position.set(targetX, 0.22, targetZ);
          }
        }
        if (
          Math.abs(chargerPlugGroup.position.x - chargerLastX) > 0.004 ||
          Math.abs(chargerPlugGroup.position.z - chargerLastZ) > 0.004
        ) {
          updateChargerCable();
          chargerLastX = chargerPlugGroup.position.x;
          chargerLastZ = chargerPlugGroup.position.z;
        }

        if (activeDragPlug !== 'usb') {
          const targetX = st.hardware.usbConnected ? -7.06 : -8.8;
          const targetZ = 0.65;
          if (
            Math.abs(usbPlugGroup.position.x - targetX) > 0.01 ||
            Math.abs(usbPlugGroup.position.z - targetZ) > 0.01
          ) {
            usbPlugGroup.position.x = THREE.MathUtils.damp(
              usbPlugGroup.position.x,
              targetX,
              12,
              delta,
            );
            usbPlugGroup.position.z = THREE.MathUtils.damp(
              usbPlugGroup.position.z,
              targetZ,
              12,
              delta,
            );
            needsAnother = true;
          } else {
            usbPlugGroup.position.set(targetX, 0.22, targetZ);
          }
        }
        if (
          Math.abs(usbPlugGroup.position.x - usbLastX) > 0.004 ||
          Math.abs(usbPlugGroup.position.z - usbLastZ) > 0.004
        ) {
          updateUsbCable();
          usbLastX = usbPlugGroup.position.x;
          usbLastZ = usbPlugGroup.position.z;
        }

        // LEDs
        if (st.boot.powerPhase !== 'off') {
          powerBtnMat.color.setHex(0xe0f2fe);
          powerBtnMat.emissive.setHex(0x38bdf8);
          powerBtnMat.emissiveIntensity = 1.2;
          powerIconMat.emissive.setHex(0x38bdf8);
          powerIconMat.emissiveIntensity = 1.35;
          powerLedDotMat.color.setHex(0xf8fafc);
          powerLedDotMat.emissive.setHex(0x38bdf8);
          powerLedDotMat.emissiveIntensity = 1.4;
        } else {
          powerBtnMat.color.setHex(0x334155);
          powerBtnMat.emissiveIntensity = 0;
          powerIconMat.emissive.setHex(0x94a3b8);
          powerIconMat.emissiveIntensity = 0.35;
          powerLedDotMat.color.setHex(0x475569);
          powerLedDotMat.emissiveIntensity = 0;
        }

        if (st.hardware.chargerConnected) {
          chargeLedMat.color.setHex(
            st.hardware.batteryLevel >= 90 ? 0x22c55e : 0xf59e0b,
          );
          chargeLedMat.emissive.setHex(
            st.hardware.batteryLevel >= 90 ? 0x16a34a : 0xd97706,
          );
          chargeLedMat.emissiveIntensity = 1.5;
        } else {
          chargeLedMat.color.setHex(0x334155);
          chargeLedMat.emissiveIntensity = 0;
        }

        // Smoothly damp articulated lid angle (0° shut flat onto keyboard -> 130° reclined)
        const targetLidDeg = stateRef.current.lidAngleDeg;
        if (Math.abs(currentLidAngleDeg - targetLidDeg) > 0.08) {
          currentLidAngleDeg = activeDragLid
            ? targetLidDeg
            : THREE.MathUtils.damp(currentLidAngleDeg, targetLidDeg, 12, delta);
          needsAnother = true;
        } else {
          currentLidAngleDeg = targetLidDeg;
        }
        applyLidAngleTransform(currentLidAngleDeg);
        const screenVisible = st.boot.powerPhase !== 'off' && currentLidAngleDeg >= 16;
        screenEl.style.opacity = screenVisible ? '1' : '0';
        screenBackingMat.emissiveIntensity = screenVisible ? 0.92 : 0;

        controls.enabled = !st.cameraLocked && !activeDragPlug && !activeDragLid;

        // Smooth camera preset damping when triggered programmatically
        if (cameraAnimating && !userDraggingOrbit) {
          const p = getResponsivePresetPose(st.preset, camera.aspect);
          if (Math.abs(camera.fov - p.fov) > 0.1) {
            camera.fov = THREE.MathUtils.damp(camera.fov, p.fov, 5, delta);
            camera.updateProjectionMatrix();
            needsAnother = true;
          }
          _targetVec.set(...p.pos);
          _targetLook.set(...p.target);
          if (
            camera.position.distanceTo(_targetVec) > 0.04 ||
            controls.target.distanceTo(_targetLook) > 0.04
          ) {
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              p.pos[0],
              5,
              delta,
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              p.pos[1],
              5,
              delta,
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              p.pos[2],
              5,
              delta,
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              p.target[0],
              5,
              delta,
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              p.target[1],
              5,
              delta,
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              p.target[2],
              5,
              delta,
            );
            needsAnother = true;
          } else {
            cameraAnimating = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);
        cssRenderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAnother) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const zoomBy = (factor: number) => {
      cameraAnimating = false;
      const offset = camera.position.clone().sub(controls.target);
      const len = offset.length();
      const nextLen = THREE.MathUtils.clamp(len * factor, 4.2, 42);
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
      requestRender();
    };

    const applyPreset = (p: CameraPreset) => {
      stateRef.current.preset = p;
      cameraAnimating = true;
      requestRender();
    };

    const setLidAngle = (deg: number) => {
      stateRef.current.lidAngleDeg = THREE.MathUtils.clamp(deg, 0, 160);
      requestRender();
    };

    controlsApiRef.current = {
      zoomBy,
      applyPreset,
      setLidAngle,
      requestRender,
      syncScreenSurface,
    };

    controls.addEventListener('start', () => {
      userDraggingOrbit = true;
      cameraAnimating = false;
    });
    controls.addEventListener('end', () => {
      userDraggingOrbit = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycast & Direct Hardware Interactions (3D Keys, Touchpad, L/R Buttons, Charger, USB, Power)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let activeTouchpadSlide = false;
    let lastTouchpadClient = { x: 0, y: 0 };
    let touchpadMovedDist = 0;

    let activeLeftBtn = false;
    let activeRightBtn = false;
    let activeKeyAnimId: string | null = null;
    let downClient = { x: 0, y: 0 };

    const setPointerRay = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    };

    const onPointerDown = (e: PointerEvent) => {
      downClient = { x: e.clientX, y: e.clientY };
      setPointerRay(e);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length === 0) return;

      // Prioritize power button, then physical L/R mouse buttons so taps never miss
      const powerHit = hits.find(
        (h) => h.object.userData?.interactKind === 'power_button',
      );
      const clickBtnHit = hits.find(
        (h) =>
          h.object.userData?.interactKind === 'left_click_btn' ||
          h.object.userData?.interactKind === 'right_click_btn',
      );
      let chosenHit = powerHit || clickBtnHit || hits[0];

      // If multiple keys were hit along an edge, pick the key whose center is closest to hit.point
      if (chosenHit.object.userData?.interactKind === 'key') {
        const keyHits = hits.filter((h) => h.object.userData?.interactKind === 'key');
        if (keyHits.length > 1) {
          const wp = new THREE.Vector3();
          let best = keyHits[0];
          let bestDist = Infinity;
          keyHits.forEach((khit) => {
            khit.object.getWorldPosition(wp);
            const d = wp.distanceToSquared(khit.point);
            if (d < bestDist) {
              bestDist = d;
              best = khit;
            }
          });
          chosenHit = best;
        }
      }

      const data = chosenHit.object.userData as {
        interactKind?: string;
        keyDef?: KeyDef3D;
      };

      const tryCapture = (pid: number) => {
        try {
          renderer.domElement.setPointerCapture(pid);
        } catch {
          // ignore if pointer is synthetic or already released
        }
      };

      // Prevent browser from blurring active <textarea>/<input> inside the laptop screen
      e.preventDefault();
      e.stopPropagation();

      if (data.interactKind === 'touchpad') {
        controls.enabled = false;
        activeTouchpadSlide = true;
        lastTouchpadClient = { x: e.clientX, y: e.clientY };
        touchpadMovedDist = 0;
        tryCapture(e.pointerId);
      } else if (data.interactKind === 'left_click_btn') {
        controls.enabled = false;
        activeLeftBtn = true;
        leftBtnDownAt = performance.now();
        leftBtnTargetDepress = 0.042;
        dispatchVirtualLeftDown();
        tryCapture(e.pointerId);
        requestRender();
      } else if (data.interactKind === 'right_click_btn') {
        controls.enabled = false;
        activeRightBtn = true;
        rightBtnTargetDepress = 0.042;
        tryCapture(e.pointerId);
        requestRender();
      } else if (data.interactKind === 'key' && data.keyDef) {
        controls.enabled = false;
        const kAnim = keyAnimMap.get(data.keyDef.id);
        if (kAnim) {
          kAnim.targetDepress = 0.056;
          activeKeyAnimId = data.keyDef.id;
        }
        triggerVirtualKey(data.keyDef.keyCode);
        requestRender();
      } else if (data.interactKind === 'power_button') {
        controls.enabled = false;
        powerBtnTargetDepress = 0.04;
        inspectHardwarePart('power_button');
        pressPowerButton();
        syncScreenSurface();
        requestRender();
      } else if (data.interactKind === 'lid_hinge') {
        controls.enabled = false;
        activeDragLid = true;
        dragLidStartY = e.clientY;
        dragLidStartAngle = stateRef.current.lidAngleDeg;
        tryCapture(e.pointerId);
        requestRender();
      } else if (data.interactKind === 'charger_plug') {
        controls.enabled = false;
        activeDragPlug = 'charger';
        inspectHardwarePart('charger');
        tryCapture(e.pointerId);
        requestRender();
      } else if (data.interactKind === 'usb_plug') {
        controls.enabled = false;
        activeDragPlug = 'usb';
        inspectHardwarePart('usb_drive');
        tryCapture(e.pointerId);
        requestRender();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeDragLid) {
        const nextAngle = THREE.MathUtils.clamp(
          dragLidStartAngle - (e.clientY - dragLidStartY) * 0.45,
          0,
          160,
        );
        stateRef.current.lidAngleDeg = nextAngle;
        setLidAngleDeg(Math.round(nextAngle));
        requestRender();
        return;
      }

      if (activeTouchpadSlide) {
        const dxPx = e.clientX - lastTouchpadClient.x;
        const dyPx = e.clientY - lastTouchpadClient.y;
        lastTouchpadClient = { x: e.clientX, y: e.clientY };
        touchpadMovedDist += Math.hypot(dxPx, dyPx);
        // Scale 3D touchpad slide cleanly across 100% of screen width/height
        moveVirtualCursor(dxPx * 0.42, dyPx * 0.56);
        dispatchVirtualMove();
        return;
      }

      if (activeDragPlug) {
        setPointerRay(e);
        if (raycaster.ray.intersectPlane(_deskPlane, _planeHit)) {
          if (activeDragPlug === 'charger') {
            chargerPlugGroup.position.x = THREE.MathUtils.clamp(
              _planeHit.x,
              6.92,
              10.6,
            );
            chargerPlugGroup.position.z = THREE.MathUtils.clamp(
              _planeHit.z,
              -3.9,
              2.0,
            );
          } else {
            usbPlugGroup.position.x = THREE.MathUtils.clamp(
              _planeHit.x,
              -10.6,
              -6.94,
            );
            usbPlugGroup.position.z = THREE.MathUtils.clamp(
              _planeHit.z,
              -3.2,
              3.5,
            );
          }
          requestRender();
        }
        return;
      }

      // Hover cursor feedback
      setPointerRay(e);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const kind = hits[0].object.userData.interactKind;
        renderer.domElement.style.cursor =
          kind === 'charger_plug' || kind === 'usb_plug'
            ? 'grab'
            : kind === 'lid_hinge'
            ? 'ns-resize'
            : 'pointer';
      } else {
        renderer.domElement.style.cursor = stateRef.current.cameraLocked
          ? 'default'
          : 'grab';
      }
    };

    const releaseAllStuckPointers = () => {
      activeLeftBtn = false;
      activeRightBtn = false;
      activeTouchpadSlide = false;
      activeDragLid = false;
      activeDragPlug = null;
      leftBtnTargetDepress = 0;
      rightBtnTargetDepress = 0;
      powerBtnTargetDepress = 0;
      if (activeKeyAnimId) {
        const kAnim = keyAnimMap.get(activeKeyAnimId);
        if (kAnim) kAnim.targetDepress = 0;
        activeKeyAnimId = null;
      }
      cancelVirtualPointerDrag();
      controls.enabled = !stateRef.current.cameraLocked;
      requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (powerBtnTargetDepress > 0) {
        powerBtnTargetDepress = 0;
        requestRender();
      }

      if (activeDragLid) {
        activeDragLid = false;
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        controls.enabled = !stateRef.current.cameraLocked;
        requestRender();
        return;
      }

      if (activeKeyAnimId) {
        const kAnim = keyAnimMap.get(activeKeyAnimId);
        if (kAnim) kAnim.targetDepress = 0;
        activeKeyAnimId = null;
        requestRender();
      }

      if (activeTouchpadSlide) {
        activeTouchpadSlide = false;
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        // Quick tap on touchpad works like a laptop tap-to-click
        if (touchpadMovedDist < 7) {
          dispatchVirtualLeftDown();
          dispatchVirtualLeftRelease(true);
        }
        controls.enabled = !stateRef.current.cameraLocked;
        return;
      }

      if (activeLeftBtn) {
        activeLeftBtn = false;
        leftBtnTargetDepress = 0;
        const heldMs = performance.now() - leftBtnDownAt;
        dispatchVirtualLeftRelease(heldMs < 1200);
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        controls.enabled = !stateRef.current.cameraLocked;
        requestRender();
        return;
      }

      if (activeRightBtn) {
        activeRightBtn = false;
        rightBtnTargetDepress = 0;
        dispatchVirtualRightClick();
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        controls.enabled = !stateRef.current.cameraLocked;
        requestRender();
        return;
      }

      if (activeDragPlug) {
        const kind = activeDragPlug;
        activeDragPlug = null;
        const distDragged = Math.hypot(
          e.clientX - downClient.x,
          e.clientY - downClient.y,
        );
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        if (kind === 'charger') {
          if (distDragged < 8) {
            toggleCharger();
          } else {
            const distToPort = Math.hypot(
              chargerPlugGroup.position.x - 7.02,
              chargerPlugGroup.position.z - -2.25,
            );
            toggleCharger(distToPort < 1.35);
          }
        } else {
          if (distDragged < 8) {
            toggleUsb();
          } else {
            const distToPort = Math.hypot(
              usbPlugGroup.position.x - -7.06,
              usbPlugGroup.position.z - 0.65,
            );
            toggleUsb(distToPort < 1.35);
          }
        }

        controls.enabled = !stateRef.current.cameraLocked;
        requestRender();
      }
    };

    const preventContextMenu = (ev: MouseEvent) => ev.preventDefault();

    renderer.domElement.addEventListener('pointerdown', onPointerDown, true);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', releaseAllStuckPointers, true);
    window.addEventListener('blur', releaseAllStuckPointers);
    renderer.domElement.addEventListener('contextmenu', preventContextMenu);

    // Sync Physical Device Keyboard -> 3D keycap animation + OS input
    const onPhysicalKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const insideHostExternalInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable) &&
        !active.closest('[data-pc-screen-root="true"]');
      if (insideHostExternalInput) return;

      const matched = physicalCodeToKeyDefs.get(e.code);
      if (matched && matched.length > 0) {
        matched.forEach((kd) => {
          const anim = keyAnimMap.get(kd.id);
          if (anim) anim.targetDepress = 0.046;
        });
        requestRender();
      }

      // If an input inside the virtual Windows screen has native focus,
      // let native typing handle printable characters so there's zero double typing.
      const insideScreenInput =
        active &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') &&
        Boolean(active.closest('[data-pc-screen-root="true"]'));

      if (!insideScreenInput) {
        if (e.key === 'Meta' || e.key === 'OS') {
          e.preventDefault();
          triggerVirtualKey('Win');
        } else if (
          stateRef.current.boot.powerPhase === 'lock' &&
          (/^[0-9]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Enter')
        ) {
          e.preventDefault();
          triggerVirtualKey(e.key);
        } else if (
          e.key === 'Escape' ||
          e.key === 'F2' ||
          e.key === 'F10'
        ) {
          triggerVirtualKey(e.key);
        }
      }
    };

    const onPhysicalKeyUp = (e: KeyboardEvent) => {
      const matched = physicalCodeToKeyDefs.get(e.code);
      if (matched && matched.length > 0) {
        matched.forEach((kd) => {
          const anim = keyAnimMap.get(kd.id);
          if (anim) anim.targetDepress = 0;
        });
        requestRender();
      }
    };

    window.addEventListener('keydown', onPhysicalKeyDown);
    window.addEventListener('keyup', onPhysicalKeyUp);

    const handleResize = () => {
      const w = stage.clientWidth || 1000;
      const h = stage.clientHeight || 640;
      const aspect = w / h;
      camera.aspect = aspect;
      if (
        (stateRef.current.preset === 'front_typing' ||
          stateRef.current.preset === 'screen_close' ||
          stateRef.current.preset === 'keyboard_close') &&
        stateRef.current.cameraLocked
      ) {
        const pose = getResponsivePresetPose(stateRef.current.preset, aspect);
        camera.fov = pose.fov;
        camera.position.set(...pose.pos);
        controls.target.set(...pose.target);
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      cssRenderer.setSize(w, h);
      requestRender();
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(stage);
    window.addEventListener('resize', handleResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onPhysicalKeyDown);
      window.removeEventListener('keyup', onPhysicalKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, true);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', releaseAllStuckPointers, true);
      window.removeEventListener('blur', releaseAllStuckPointers);
      renderer.domElement.removeEventListener('contextmenu', preventContextMenu);
      fallbackTex.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [
    inspectHardwarePart,
    moveVirtualCursor,
    pressPowerButton,
    toggleCharger,
    toggleUsb,
    triggerVirtualKey,
  ]);

  return (
    <div
      ref={stageRef}
      data-pc-simulator-stage="true"
      className="relative w-full h-[calc(100vh-1.5rem)] min-h-[580px] rounded-2xl overflow-hidden bg-[#D9D4CA] border border-slate-300 shadow-2xl select-none"
    >
      {!webglUnavailable ? (
        <>
          <div ref={webglMountRef} className="absolute inset-0 z-[5]" />
          <div
            ref={cssMountRef}
            className="absolute inset-0 z-[10] pointer-events-none"
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 gap-3 p-6 text-center bg-slate-100">
          <Monitor className="w-10 h-10 text-sky-600" />
          <p className="text-sm">
            {language === 'ar'
              ? 'العرض ثلاثي الأبعاد غير مدعوم — يمكنك استخدام محطة العمل التفاعلية.'
              : '3D WebGL unavailable — switch to 2D Interactive Workstation.'}
          </p>
        </div>
      )}

      {/* Portal Live Windows 11 DOM Directly Inside 3D Bezel */}
      {screenMountEl &&
        createPortal(
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="w-full h-full overflow-hidden"
          >
            {boot.powerPhase === 'desktop' ? (
              <DesktopEnvironment nonTouchScreen />
            ) : (
              <BootAndLockScreens immersive3D />
            )}
          </div>,
          screenMountEl,
        )}

      {/* Unified Non-Overlapping Top Bar (Menu + Camera Controls) */}
      <div className="absolute top-2 inset-x-2 z-30 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
        {(onOpenMenu ||
          onOpenCurriculum ||
          onOpenRecorder ||
          onOpenProfile ||
          onOpenExport ||
          onOpenPcMirror) ? (
          <div className="flex flex-wrap items-center gap-1 bg-slate-900/80 border border-white/15 rounded-xl p-1 text-[11px] text-slate-100 shadow-lg pointer-events-auto">
            {onOpenMenu && (
              <button
                type="button"
                onClick={onOpenMenu}
                className="px-2 py-1 rounded-lg hover:bg-slate-800 font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <PanelLeft className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">
                  {language === 'ar' ? 'القائمة والدروس' : 'Menu & Lessons'}
                </span>
                <span className="sm:hidden">
                  {language === 'ar' ? 'القائمة' : 'Menu'}
                </span>
              </button>
            )}
            {onOpenCurriculum && (
              <button
                type="button"
                onClick={onOpenCurriculum}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200"
                title={language === 'ar' ? 'مركز التعلم' : 'Learning Center'}
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenPcMirror && (
              <button
                type="button"
                onClick={onOpenPcMirror}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-sky-300"
                title={language === 'ar' ? 'عرض الكمبيوتر الحقيقي' : 'Real PC Mirror'}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenRecorder && (
              <button
                type="button"
                onClick={onOpenRecorder}
                className={`p-1.5 rounded-lg transition-colors ${
                  recordingActive
                    ? 'bg-red-600 text-white'
                    : 'hover:bg-slate-800 text-red-300'
                }`}
                title={language === 'ar' ? 'تسجيل الشاشة' : 'Screen Recorder'}
              >
                <Video className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200"
                title={language === 'ar' ? 'بيانات المتعلم' : 'Trainee Profile'}
              >
                <User className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenExport && (
              <button
                type="button"
                onClick={onOpenExport}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-emerald-300"
                title={language === 'ar' ? 'تصدير ZIP / HTML' : 'Export ZIP / HTML'}
              >
                <FolderArchive className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-1 bg-slate-900/80 border border-white/15 rounded-xl p-1 text-[11px] text-slate-100 shadow-lg pointer-events-auto max-w-full">
          <button
            type="button"
            onClick={() => setCameraLocked((v) => !v)}
            className={`px-2 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
              cameraLocked
                ? 'bg-sky-600 text-white'
                : 'hover:bg-slate-800 text-amber-300'
            }`}
            title={
              cameraLocked
                ? language === 'ar'
                  ? 'الكاميرا مقفلة لثبات الشاشة — اضغط للتحريك'
                  : 'Camera locked — click to unlock'
                : language === 'ar'
                ? 'الكاميرا حرة — اضغط للقفل'
                : 'Camera unlocked — click to lock'
            }
          >
            {cameraLocked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
            <span>
              {cameraLocked
                ? language === 'ar'
                  ? 'مقفلة'
                  : 'Locked'
                : language === 'ar'
                ? 'تحريك حر'
                : 'Unlocked'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => controlsApiRef.current?.zoomBy(0.93)}
            className="p-1 rounded-lg hover:bg-slate-800"
            title={language === 'ar' ? 'تكبير' : 'Zoom In'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => controlsApiRef.current?.zoomBy(1.08)}
            className="p-1 rounded-lg hover:bg-slate-800"
            title={language === 'ar' ? 'تصغير' : 'Zoom Out'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-white/15 mx-0.5" />

          {(
            [
              { id: 'front_typing', ar: 'الكل', en: 'All' },
              { id: 'screen_close', ar: 'الشاشة HD', en: 'Screen HD' },
              { id: 'keyboard_close', ar: 'الكيبورد', en: 'Keyboard' },
              { id: 'right_charger', ar: 'الشاحن', en: 'Charger' },
              { id: 'left_usb', ar: 'USB', en: 'USB' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => {
                setPreset(cam.id);
                controlsApiRef.current?.applyPreset(cam.id);
              }}
              className={`px-2 py-1 rounded-lg whitespace-nowrap transition-colors ${
                preset === cam.id
                  ? 'bg-white/20 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {language === 'ar' ? cam.ar : cam.en}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setPreset('front_typing');
              controlsApiRef.current?.applyPreset('front_typing');
            }}
            className="p-1 rounded-lg hover:bg-slate-800"
            title={language === 'ar' ? 'إعادة ضبط المنظور' : 'Reset View'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceView('workstation')}
            className="px-2 py-1 rounded-lg hover:bg-slate-800 text-slate-300 whitespace-nowrap"
            title={language === 'ar' ? 'عرض 2D الكامل' : '2D Workstation'}
          >
            2D
          </button>
        </div>
      </div>

      {/* Collapsible Bottom Lid Hinge Dock (0° Shut onto Keyboard -> 130° Reclined) */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none max-w-[96vw]">
        <button
          type="button"
          onClick={() => setLidDockCollapsed((v) => !v)}
          className="pointer-events-auto px-3 py-0.5 rounded-t-lg bg-slate-900/85 border border-b-0 border-white/15 text-[10px] text-slate-200 hover:bg-slate-800 shadow"
        >
          {lidDockCollapsed
            ? language === 'ar'
              ? `▴ الشاشة (${lidAngleDeg}°)`
              : `▴ Lid (${lidAngleDeg}°)`
            : language === 'ar'
            ? '▾ إخفاء'
            : '▾ Hide'}
        </button>
        {!lidDockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-slate-900/90 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-slate-100 shadow-xl">
            <span className="font-semibold text-sky-300 whitespace-nowrap tabular-nums">
              {language === 'ar'
                ? `ميلان الشاشة: ${lidAngleDeg}°`
                : `Screen Tilt: ${lidAngleDeg}°`}
            </span>
            <input
              type="range"
              min={0}
              max={160}
              value={lidAngleDeg}
              onChange={(e) => {
                const val = Number(e.target.value);
                setLidAngleDeg(val);
                controlsApiRef.current?.setLidAngle(val);
              }}
              className="w-28 sm:w-36 accent-sky-500 cursor-pointer"
              aria-label={language === 'ar' ? 'زاوية فتح وإمالة الشاشة' : 'Screen lid angle'}
            />
            <div className="flex items-center gap-1">
              {[
                { deg: 0, ar: 'إغلاق 0°', en: 'Shut 0°' },
                { deg: 124, ar: 'كتابة 124°', en: 'Type 124°' },
                { deg: 145, ar: '145°', en: '145°' },
                { deg: 160, ar: '160°', en: '160°' },
              ].map((btn) => (
                <button
                  key={btn.deg}
                  type="button"
                  onClick={() => {
                    setLidAngleDeg(btn.deg);
                    controlsApiRef.current?.setLidAngle(btn.deg);
                  }}
                  className={`px-2 py-0.5 rounded-md whitespace-nowrap transition-colors ${
                    Math.abs(lidAngleDeg - btn.deg) <= 2
                      ? 'bg-sky-600 text-white font-semibold'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {language === 'ar' ? btn.ar : btn.en}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
