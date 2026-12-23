import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Eye, Layers, RotateCcw, Sun } from 'lucide-react';
import type { ArchitectureArchetype } from '../types/platform';

interface ThreeArchitectureViewerProps {
  archetype: ArchitectureArchetype;
  primaryColor: string;
  accentColor: string;
  propertyName: string;
  stateName: string;
  heightClass?: string;
}

type LightingPreset = 'golden' | 'morning' | 'twilight';
type CameraPreset = 'overview' | 'courtyard' | 'interior' | 'aerial';

const ARCHETYPE_LABELS: Record<ArchitectureArchetype, string> = {
  rajasthan_palace: 'Rajputana Jharokha Palace',
  kerala_nalukettu: 'Kerala Nalukettu Villa',
  goa_coastal: 'Goan Balcão Coastal Villa',
  himalayan_chalet: 'Himalayan Kath-Kuni Chalet',
  heritage_courtyard: 'Heritage Courtyard Haveli',
};

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [9.2, 5.4, 9.6], target: [0, 1.5, 0] },
  courtyard: { pos: [0.4, 2.2, 6.8], target: [0, 1.4, 0] },
  interior: { pos: [4.2, 3.1, 4.4], target: [0, 1.3, 0] },
  aerial: { pos: [7.5, 11.2, 7.5], target: [0, 0.8, 0] },
};

// Scratch vectors outside render loop to guarantee zero per-frame GC
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralSurfaceTexture(
  baseHex: string,
  grainHex: string,
  pattern: 'stone' | 'wood' | 'tile' | 'plaster',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'stone') {
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  } else if (pattern === 'wood') {
    ctx.strokeStyle = grainHex;
    for (let y = 0; y < 256; y += 6) {
      ctx.globalAlpha = 0.25 + (y % 18) * 0.02;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + 2, 170, y - 2, 256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'tile') {
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.strokeRect(x, y, 32, 32);
      }
    }
  } else {
    for (let i = 0; i < 650; i += 1) {
      ctx.fillStyle = grainHex;
      ctx.globalAlpha = 0.08;
      ctx.fillRect((i * 73) % 256, (i * 137) % 256, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(20, 14, 10, 0.52)');
  grad.addColorStop(0.55, 'rgba(20, 14, 10, 0.22)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a composite 8–12 part procedural regional heritage suite pavilion
 * (primary silhouette plinth & walls, secondary roof/domes/columns, accent trim/lanterns/interior canopy).
 */
function buildRegionalPavilion(
  archetype: ArchitectureArchetype,
  primaryColorHex: string,
  accentColorHex: string,
  maxAnisotropy: number
): { root: THREE.Group; roofGroup: THREE.Group; lanternMat: THREE.MeshStandardMaterial; disposables: Array<{ dispose: () => void }> } {
  const root = new THREE.Group();
  const roofGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const stoneTex = createProceduralSurfaceTexture(
    archetype === 'rajasthan_palace'
      ? '#d8b791'
      : archetype === 'goa_coastal'
      ? '#f3f1ec'
      : archetype === 'himalayan_chalet'
      ? '#7c7770'
      : archetype === 'kerala_nalukettu'
      ? '#e8e0d2'
      : '#dfc7a7',
    archetype === 'goa_coastal' ? '#dcd7ce' : '#8b6a4b',
    archetype === 'goa_coastal' ? 'plaster' : 'stone',
    maxAnisotropy
  );
  disposables.push(stoneTex);

  const woodTex = createProceduralSurfaceTexture('#4a2d1d', '#2d190e', 'wood', maxAnisotropy);
  disposables.push(woodTex);

  const tileTex = createProceduralSurfaceTexture(
    archetype === 'kerala_nalukettu' || archetype === 'goa_coastal' ? '#9e4730' : '#4a525a',
    '#2a1a14',
    'tile',
    maxAnisotropy
  );
  disposables.push(tileTex);

  const masonryMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const darkTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.56,
      metalness: 0.08,
    })
  );
  const brassAccentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(accentColorHex || '#b5843a'),
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.5,
    })
  );
  const primaryTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(primaryColorHex || '#7a1f2b'),
      roughness: 0.48,
      metalness: 0.14,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.65,
      metalness: 0.08,
    })
  );
  const marbleFloorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4efe8,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.35,
    })
  );
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: archetype === 'goa_coastal' ? 0x1a7f9b : 0x1b5c61,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffa438,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.2,
    })
  );

  // 1. Primary Silhouette: Stepped Architectural Plinth (grounded at Y=0)
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.42, 6.4)), masonryMat);
  plinth.position.y = 0.21;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const upperDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.1, 0.08, 5.9)), marbleFloorMat);
  upperDeck.position.y = 0.46;
  upperDeck.receiveShadow = true;
  root.add(upperDeck);

  // 2. Reflective Courtyard Water Basin / Plunge Pool (front courtyard)
  const poolBorder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.14, 1.5)), masonryMat);
  poolBorder.position.set(0, 0.52, 2.05);
  poolBorder.receiveShadow = true;
  root.add(poolBorder);

  const poolWater = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.08, 1.15)), waterMat);
  poolWater.position.set(0, 0.57, 2.05);
  root.add(poolWater);

  // 3. Rear & Side Suite Walls (cutaway-friendly U-enclosure revealing luxury interior)
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 2.6, 0.28)), masonryMat);
  backWall.position.set(0, 1.78, -2.1);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.6, 3.6)), masonryMat);
  leftWall.position.set(-2.96, 1.78, -0.45);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.6, 3.6)), masonryMat);
  rightWall.position.set(2.96, 1.78, -0.45);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // 4. Decorative Regional Band / Dado Frieze along perimeter
  const frieze = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.35, 0.18, 0.34)), primaryTrimMat);
  frieze.position.set(0, 2.95, -2.1);
  root.add(frieze);

  // 5. Interior Luxury Suite Furniture (Four-Poster Canopy Bed + Rug + Bolsters visible when roof elevates)
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.04, 2.5)), primaryTrimMat);
  rug.position.set(0, 0.52, -0.55);
  root.add(rug);

  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.36, 2.2)), darkTimberMat);
  bedFrame.position.set(0, 0.72, -0.75);
  bedFrame.castShadow = true;
  root.add(bedFrame);

  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.24, 2.02)), marbleFloorMat);
  mattress.position.set(0, 0.98, -0.75);
  root.add(mattress);

  const bedRunner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.05, 0.56)), primaryTrimMat);
  bedRunner.position.set(0, 1.11, -0.15);
  root.add(bedRunner);

  // Four-poster canopy posts
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.95, 10));
  const postCoords: Array<[number, number]> = [
    [-0.95, -1.75],
    [0.95, -1.75],
    [-0.95, 0.25],
    [0.95, 0.25],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(postGeo, darkTimberMat);
    post.position.set(px, 1.5, pz);
    post.castShadow = true;
    root.add(post);
  }
  const canopyTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.08, 2.15)), darkTimberMat);
  canopyTop.position.set(0, 2.48, -0.75);
  root.add(canopyTop);

  // 6. Front Verandah Colonnade (4 fluted heritage pillars + carved capitals)
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 2.5, 12));
  const capGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.42));
  const colMaterial = archetype === 'kerala_nalukettu' || archetype === 'himalayan_chalet' ? darkTimberMat : masonryMat;
  for (const cx of [-2.85, -1.0, 1.0, 2.85]) {
    const col = new THREE.Mesh(colGeo, colMaterial);
    col.position.set(cx, 1.75, 1.15);
    col.castShadow = true;
    root.add(col);
    const cap = new THREE.Mesh(capGeo, brassAccentMat);
    cap.position.set(cx, 3.02, 1.15);
    root.add(cap);
  }

  // 7. Brass Courtyard Lanterns (accent detail, responds to Twilight mode)
  const lanternBodyGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 8));
  const lanternCapGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.14, 8));
  for (const [lx, lz] of [
    [-2.5, 2.55],
    [2.5, 2.55],
    [-1.4, 1.15],
    [1.4, 1.15],
  ]) {
    const lBody = new THREE.Mesh(lanternBodyGeo, lanternMat);
    lBody.position.set(lx, 0.68, lz);
    root.add(lBody);
    const lCap = new THREE.Mesh(lanternCapGeo, brassAccentMat);
    lCap.position.set(lx, 0.89, lz);
    root.add(lCap);
  }

  // 8. Archetype-Specific Roof & Architectural Crown (elevates cleanly in Cutaway / Exploded View!)
  if (archetype === 'rajasthan_palace') {
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.7, 0.24, 4.0)), masonryMat);
    cornice.position.set(0, 3.2, -0.45);
    cornice.castShadow = true;
    roofGroup.add(cornice);

    // Scalloped parapet railing
    const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.32, 3.7)), primaryTrimMat);
    parapet.position.set(0, 3.48, -0.45);
    roofGroup.add(parapet);

    // Central Rajputana Chhatri Pavilion (LatheGeometry lotus dome + 4 slender pillars + brass kalash finial)
    const domePoints = [
      new THREE.Vector2(0.01, 1.05),
      new THREE.Vector2(0.22, 0.92),
      new THREE.Vector2(0.75, 0.72),
      new THREE.Vector2(1.12, 0.35),
      new THREE.Vector2(1.05, 0.0),
    ];
    const domeGeo = trackGeo(new THREE.LatheGeometry(domePoints, 24));
    const mainDome = new THREE.Mesh(domeGeo, masonryMat);
    mainDome.position.set(0, 4.35, -0.45);
    mainDome.castShadow = true;
    roofGroup.add(mainDome);

    const kalash = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.42, 12)), brassAccentMat);
    kalash.position.set(0, 5.6, -0.45);
    roofGroup.add(kalash);

    const chhatriPillarGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.88, 10));
    for (const [cx, cz] of [
      [-0.72, -1.17],
      [0.72, -1.17],
      [-0.72, 0.27],
      [0.72, 0.27],
    ]) {
      const p = new THREE.Mesh(chhatriPillarGeo, masonryMat);
      p.position.set(cx, 3.95, cz);
      roofGroup.add(p);
    }

    // Two flanking corner Jharokha cupolas
    const smallDomeGeo = trackGeo(new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58));
    for (const sx of [-2.45, 2.45]) {
      const sd = new THREE.Mesh(smallDomeGeo, masonryMat);
      sd.position.set(sx, 3.72, 0.85);
      roofGroup.add(sd);
      const sf = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.06, 0.24, 8)), brassAccentMat);
      sf.position.set(sx, 4.26, 0.85);
      roofGroup.add(sf);
    }
  } else if (archetype === 'kerala_nalukettu') {
    // Double-tiered sloped Nalukettu Mangalore terracotta tile roof
    const lowerRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.1, 1.35, 4)), roofMat);
    lowerRoof.rotation.y = Math.PI / 4;
    lowerRoof.position.set(0, 3.78, -0.45);
    lowerRoof.castShadow = true;
    roofGroup.add(lowerRoof);

    const timberEave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.9, 0.16, 4.3)), darkTimberMat);
    timberEave.position.set(0, 3.12, -0.45);
    roofGroup.add(timberEave);

    const upperGable = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.8, 1.15, 4)), roofMat);
    upperGable.rotation.y = Math.PI / 4;
    upperGable.position.set(0, 4.65, -0.45);
    roofGroup.add(upperGable);

    const ridgeBrass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.45, 10)), brassAccentMat);
    ridgeBrass.position.set(0, 5.38, -0.45);
    roofGroup.add(ridgeBrass);
  } else if (archetype === 'goa_coastal') {
    // Indo-Portuguese terracotta pitched roof + cobalt Azulejo fascia
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.26, 4.2)), primaryTrimMat);
    fascia.position.set(0, 3.18, -0.45);
    roofGroup.add(fascia);

    const pitched = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.9, 1.6, 4)), roofMat);
    pitched.rotation.y = Math.PI / 4;
    pitched.position.set(0, 4.05, -0.45);
    pitched.castShadow = true;
    roofGroup.add(pitched);

    const dormer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.72, 1.1)), masonryMat);
    dormer.position.set(0, 3.72, 1.15);
    roofGroup.add(dormer);
  } else if (archetype === 'himalayan_chalet') {
    // Himalayan Kath-Kuni timber bands + steep slate mountain gable
    const timberBelt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.85, 0.28, 4.25)), darkTimberMat);
    timberBelt.position.set(0, 3.16, -0.45);
    roofGroup.add(timberBelt);

    const slateGable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 4.4, 2.2, 4)), roofMat);
    slateGable.rotation.y = Math.PI / 4;
    slateGable.position.set(0, 4.32, -0.45);
    slateGable.castShadow = true;
    roofGroup.add(slateGable);

    const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 1.45, 0.62)), masonryMat);
    chimney.position.set(1.9, 4.5, -1.4);
    roofGroup.add(chimney);
  } else {
    // Heritage Courtyard Haveli with carved timber cornice & central lantern skylight
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.26, 4.2)), darkTimberMat);
    cornice.position.set(0, 3.18, -0.45);
    roofGroup.add(cornice);

    const roofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.18, 3.8)), masonryMat);
    roofDeck.position.set(0, 3.4, -0.45);
    roofGroup.add(roofDeck);

    const lanternCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.68, 1.8)), primaryTrimMat);
    lanternCrown.position.set(0, 3.82, -0.45);
    roofGroup.add(lanternCrown);

    const brassCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.5, 0.62, 4)), brassAccentMat);
    brassCap.rotation.y = Math.PI / 4;
    brassCap.position.set(0, 4.45, -0.45);
    roofGroup.add(brassCap);
  }

  root.add(roofGroup);

  return { root, roofGroup, lanternMat, disposables };
}

export const ThreeArchitectureViewer: React.FC<ThreeArchitectureViewerProps> = ({
  archetype,
  primaryColor,
  accentColor,
  propertyName,
  stateName,
  heightClass = 'h-[520px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeArchetype, setActiveArchetype] = useState<ArchitectureArchetype>(archetype);
  const [lighting, setLighting] = useState<LightingPreset>('golden');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cutaway, setCutaway] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [webglError, setWebglError] = useState<boolean>(false);

  // Sync external theme archetype changes smoothly
  useEffect(() => {
    setActiveArchetype(archetype);
  }, [archetype]);

  // Refs shared with imperative WebGL engine so React state changes never tear down the canvas
  const stateRef = useRef({
    archetype: activeArchetype,
    primaryColor,
    accentColor,
    lighting,
    cutaway,
    cameraPreset,
    transitionActive: false,
  });

  const engineApiRef = useRef<{
    rebuildModel?: () => void;
    applyLighting?: () => void;
    requestRender?: () => void;
    startCameraTransition?: (preset: CameraPreset) => void;
  }>({});

  useEffect(() => {
    stateRef.current.archetype = activeArchetype;
    stateRef.current.primaryColor = primaryColor;
    stateRef.current.accentColor = accentColor;
    engineApiRef.current.rebuildModel?.();
  }, [activeArchetype, primaryColor, accentColor]);

  useEffect(() => {
    stateRef.current.lighting = lighting;
    engineApiRef.current.applyLighting?.();
  }, [lighting]);

  useEffect(() => {
    stateRef.current.cutaway = cutaway;
    engineApiRef.current.requestRender?.();
  }, [cutaway]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#efe7dc');
    scene.fog = new THREE.FogExp2('#efe7dc', 0.022);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / (container.clientHeight || 520),
      0.1,
      120
    );
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 19;

    // 3-Point Studio Lighting Rig (warm directional key + cool Hemisphere fill + subtle rim)
    const keyLight = new THREE.DirectionalLight('#ffdfb0', 2.2);
    keyLight.position.set(10, 14, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight('#c8dff5', '#967c62', 0.9);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight('#ffd8a8', 0.65);
    rimLight.position.set(-9, 6, -8);
    scene.add(rimLight);

    // Extended Ground & Contact Shadow Grounding (prevents floating & avoids indoor box walls)
    const groundGeo = new THREE.CircleGeometry(42, 48);
    const groundMat = new THREE.MeshStandardMaterial({ color: '#e6dccf', roughness: 0.92, metalness: 0.0 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    const contactTex = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(11.5, 10.0);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.005;
    scene.add(contactPlane);

    let currentModel: ReturnType<typeof buildRegionalPavilion> | null = null;
    let currentRoofY = 0;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // Smoothly damp roof cutaway height
        const targetRoofY = (stateRef.current.cutaway / 100) * 2.6;
        if (currentModel && Math.abs(currentRoofY - targetRoofY) > 0.004) {
          currentRoofY = isSoftwareGl
            ? targetRoofY
            : THREE.MathUtils.damp(currentRoofY, targetRoofY, 7, dt);
          currentModel.roofGroup.position.y = currentRoofY;
          if (Math.abs(currentRoofY - targetRoofY) > 0.005) needsMoreFrames = true;
        }

        // Smooth camera preset transition
        if (stateRef.current.transitionActive) {
          const preset = CAMERA_PRESETS[stateRef.current.cameraPreset];
          _camTargetPos.set(...preset.pos);
          _camTargetLook.set(...preset.target);
          if (isSoftwareGl) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            stateRef.current.transitionActive = false;
          } else {
            const alpha = 1 - Math.exp(-6.5 * dt);
            camera.position.lerp(_camTargetPos, alpha);
            controls.target.lerp(_camTargetLook, alpha);
            if (
              camera.position.distanceTo(_camTargetPos) < 0.04 &&
              controls.target.distanceTo(_camTargetLook) < 0.04
            ) {
              stateRef.current.transitionActive = false;
            } else {
              needsMoreFrames = true;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function applyLighting() {
      const mode = stateRef.current.lighting;
      if (mode === 'golden') {
        scene.background = new THREE.Color('#efe6d8');
        scene.fog = new THREE.FogExp2('#efe6d8', 0.02);
        groundMat.color.set('#e5d9c8');
        keyLight.color.set('#ffd9a0');
        keyLight.intensity = 2.3;
        keyLight.position.set(10, 11, 9);
        hemiFill.color.set('#cfe2f5');
        hemiFill.groundColor.set('#9b7c5e');
        hemiFill.intensity = 0.9;
        if (currentModel) currentModel.lanternMat.emissiveIntensity = 0.55;
      } else if (mode === 'morning') {
        scene.background = new THREE.Color('#edf2f6');
        scene.fog = new THREE.FogExp2('#edf2f6', 0.018);
        groundMat.color.set('#e4e7e2');
        keyLight.color.set('#fff6e8');
        keyLight.intensity = 2.4;
        keyLight.position.set(-8, 15, 10);
        hemiFill.color.set('#dceeff');
        hemiFill.groundColor.set('#8f958d');
        hemiFill.intensity = 1.05;
        if (currentModel) currentModel.lanternMat.emissiveIntensity = 0.15;
      } else {
        scene.background = new THREE.Color('#1a2232');
        scene.fog = new THREE.FogExp2('#1a2232', 0.028);
        groundMat.color.set('#232936');
        keyLight.color.set('#8aa4d6');
        keyLight.intensity = 0.95;
        keyLight.position.set(-6, 12, -8);
        hemiFill.color.set('#465a85');
        hemiFill.groundColor.set('#2c221d');
        hemiFill.intensity = 0.65;
        if (currentModel) currentModel.lanternMat.emissiveIntensity = 2.4;
      }
      requestRender();
    }

    function rebuildModel() {
      if (currentModel) {
        scene.remove(currentModel.root);
        currentModel.disposables.forEach((d) => d.dispose());
      }
      currentModel = buildRegionalPavilion(
        stateRef.current.archetype,
        stateRef.current.primaryColor,
        stateRef.current.accentColor,
        renderer.capabilities.getMaxAnisotropy()
      );
      currentModel.roofGroup.position.y = (stateRef.current.cutaway / 100) * 2.6;
      currentRoofY = currentModel.roofGroup.position.y;
      scene.add(currentModel.root);
      applyLighting();
    }

    engineApiRef.current = {
      rebuildModel,
      applyLighting,
      requestRender,
      startCameraTransition: (preset: CameraPreset) => {
        stateRef.current.cameraPreset = preset;
        stateRef.current.transitionActive = true;
        requestRender();
      },
    };

    rebuildModel();
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const onControlChange = () => requestRender();
    const onControlStart = () => {
      stateRef.current.transitionActive = false;
    };
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('start', onControlStart);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      if (currentModel) {
        currentModel.disposables.forEach((d) => d.dispose());
      }
      groundGeo.dispose();
      groundMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    engineApiRef.current.startCameraTransition?.(preset);
  };

  return (
    <div className={`relative w-full ${heightClass} overflow-hidden rounded-xl border border-stone-200 bg-stone-900`}>
      {/* Stable isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-900 text-stone-200 p-6 text-center">
          <p className="text-base font-medium">3D WebGL context unavailable on this device</p>
          <p className="text-sm text-stone-400 mt-1">
            {ARCHETYPE_LABELS[activeArchetype]} architectural study for {propertyName}
          </p>
        </div>
      )}

      {/* Minimal Top-Left Context Label (zero side panels) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-10 max-w-[calc(100%-1.25rem)] rounded-lg bg-stone-950/85 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-white border border-white/10">
        <p className="text-[11px] sm:text-xs text-stone-300 truncate">
          {stateName} · Interactive 3D Architectural Study
        </p>
        <p className="text-xs sm:text-sm font-medium truncate">{ARCHETYPE_LABELS[activeArchetype]}</p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (solid rgba, no backdrop-filter over WebGL) */}
      <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(920px,95%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-stone-950/90 px-3 py-1 text-xs font-medium text-stone-100 border border-white/15 hover:bg-stone-900 transition-colors whitespace-nowrap shrink-0"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="w-full max-h-[46vh] overflow-y-auto rounded-xl bg-stone-950/92 text-stone-100 border border-white/15 px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            {/* Architecture Archetype Selector */}
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-300 shrink-0" />
              <select
                aria-label="Architectural Style"
                value={activeArchetype}
                onChange={(e) => setActiveArchetype(e.target.value as ArchitectureArchetype)}
                className="bg-stone-900 text-stone-100 text-xs rounded-md border border-white/15 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400"
              >
                {Object.entries(ARCHETYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Roof Cutaway / Exploded View Slider */}
            <label className="flex items-center gap-2 text-xs text-stone-300 whitespace-nowrap">
              <span>Suite Cutaway</span>
              <input
                type="range"
                min={0}
                max={100}
                value={cutaway}
                onChange={(e) => setCutaway(Number(e.target.value))}
                className="w-24 accent-amber-400 cursor-pointer"
              />
              <span className="font-mono tabular-nums w-8 text-right">{cutaway}%</span>
            </label>

            {/* Lighting Presets */}
            <div className="flex items-center gap-1 bg-stone-900 rounded-md p-0.5 border border-white/10">
              <Sun className="w-3.5 h-3.5 text-amber-300 ml-1.5 mr-1 shrink-0" />
              {(['golden', 'morning', 'twilight'] as LightingPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLighting(preset)}
                  className={`px-2 py-1 text-xs rounded capitalize transition-colors whitespace-nowrap shrink-0 ${
                    lighting === preset
                      ? 'bg-amber-500 text-stone-950 font-medium'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Camera View Presets */}
            <div className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-stone-400 mr-0.5 shrink-0" />
              {(['overview', 'courtyard', 'interior', 'aerial'] as CameraPreset[]).map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => handleCameraPreset(cam)}
                  className={`px-2 py-1 text-xs rounded capitalize transition-colors whitespace-nowrap shrink-0 ${
                    cameraPreset === cam
                      ? 'bg-white text-stone-950 font-medium'
                      : 'bg-stone-900 text-stone-300 hover:text-white border border-white/10'
                  }`}
                >
                  {cam}
                </button>
              ))}
              <button
                type="button"
                title="Reset View"
                onClick={() => {
                  setCutaway(0);
                  handleCameraPreset('overview');
                }}
                className="p-1.5 rounded bg-stone-900 text-stone-300 hover:text-white border border-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
