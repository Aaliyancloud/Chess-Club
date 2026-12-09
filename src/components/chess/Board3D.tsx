import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess, Square, PieceSymbol, Color } from 'chess.js';
import { RotateCcw, Eye } from 'lucide-react';

export interface Board3DProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  onMove: (move: { from: string; to: string; promotion?: string }) => boolean | void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const _vec3 = new THREE.Vector3();

function squareToWorld(sq: string): { x: number; z: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = parseInt(sq[1], 10) - 1;
  return {
    x: (fileIdx - 3.5) * 1.0,
    z: (3.5 - rankIdx) * 1.0,
  };
}

function createWoodTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 42; i++) {
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const y = (i / 42) * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 8, 170, y - Math.cos(i) * 8, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStauntonPiece(
  type: PieceSymbol,
  color: Color,
  whiteMat: THREE.Material,
  blackMat: THREE.Material,
  feltMat: THREE.Material,
  goldAccentMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = color === 'w' ? whiteMat : blackMat;

  // Felt base pad (bottom-center pivot at y=0)
  const feltGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24);
  const feltMesh = new THREE.Mesh(feltGeo, feltMat);
  feltMesh.position.y = 0.02;
  group.add(feltMesh);

  if (type === 'p') {
    const pts = [
      new THREE.Vector2(0.32, 0.04),
      new THREE.Vector2(0.32, 0.12),
      new THREE.Vector2(0.24, 0.2),
      new THREE.Vector2(0.14, 0.56),
      new THREE.Vector2(0.22, 0.62),
      new THREE.Vector2(0.11, 0.67),
      new THREE.Vector2(0.0, 0.68),
    ];
    const stem = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), bodyMat);
    stem.castShadow = true;
    stem.receiveShadow = true;
    group.add(stem);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), bodyMat);
    head.position.y = 0.82;
    head.castShadow = true;
    group.add(head);
  } else if (type === 'r') {
    const pts = [
      new THREE.Vector2(0.35, 0.04),
      new THREE.Vector2(0.35, 0.14),
      new THREE.Vector2(0.25, 0.24),
      new THREE.Vector2(0.2, 0.78),
      new THREE.Vector2(0.28, 0.88),
      new THREE.Vector2(0.28, 1.04),
      new THREE.Vector2(0.0, 1.04),
    ];
    const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), bodyMat);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    // 4 Battlement merlons
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), bodyMat);
      merlon.position.set(Math.cos(ang) * 0.2, 1.09, Math.sin(ang) * 0.2);
      merlon.rotation.y = -ang;
      merlon.castShadow = true;
      group.add(merlon);
    }
  } else if (type === 'n') {
    const basePts = [
      new THREE.Vector2(0.35, 0.04),
      new THREE.Vector2(0.35, 0.14),
      new THREE.Vector2(0.26, 0.25),
      new THREE.Vector2(0.22, 0.34),
      new THREE.Vector2(0.0, 0.34),
    ];
    const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 24), bodyMat);
    base.castShadow = true;
    group.add(base);

    // Sculpted extruded knight silhouette
    const shape = new THREE.Shape();
    shape.moveTo(-0.18, 0.32);
    shape.lineTo(0.2, 0.32);
    shape.quadraticCurveTo(0.24, 0.72, 0.1, 0.98);
    shape.lineTo(0.04, 1.15);
    shape.lineTo(-0.04, 1.04);
    shape.lineTo(-0.24, 0.92);
    shape.lineTo(-0.22, 0.78);
    shape.lineTo(-0.04, 0.78);
    shape.quadraticCurveTo(-0.12, 0.56, -0.18, 0.32);

    const headGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    headGeo.translate(0, 0, -0.11);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.rotation.y = color === 'w' ? -Math.PI / 2 : Math.PI / 2;
    head.castShadow = true;
    group.add(head);

    // Subtle collar ring
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 10, 24), goldAccentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.33;
    group.add(collar);
  } else if (type === 'b') {
    const pts = [
      new THREE.Vector2(0.35, 0.04),
      new THREE.Vector2(0.35, 0.14),
      new THREE.Vector2(0.24, 0.24),
      new THREE.Vector2(0.14, 0.76),
      new THREE.Vector2(0.23, 0.84),
      new THREE.Vector2(0.12, 0.9),
      new THREE.Vector2(0.18, 1.12),
      new THREE.Vector2(0.08, 1.26),
      new THREE.Vector2(0.0, 1.28),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), bodyMat);
    body.castShadow = true;
    group.add(body);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), goldAccentMat);
    finial.position.y = 1.33;
    group.add(finial);
  } else if (type === 'q') {
    const pts = [
      new THREE.Vector2(0.38, 0.04),
      new THREE.Vector2(0.38, 0.15),
      new THREE.Vector2(0.26, 0.26),
      new THREE.Vector2(0.16, 0.96),
      new THREE.Vector2(0.27, 1.06),
      new THREE.Vector2(0.18, 1.14),
      new THREE.Vector2(0.26, 1.36),
      new THREE.Vector2(0.0, 1.36),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
    body.castShadow = true;
    group.add(body);

    const crownOrb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), goldAccentMat);
    crownOrb.position.y = 1.44;
    group.add(crownOrb);

    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), goldAccentMat);
      point.position.set(Math.cos(ang) * 0.22, 1.39, Math.sin(ang) * 0.22);
      group.add(point);
    }
  } else if (type === 'k') {
    const pts = [
      new THREE.Vector2(0.39, 0.04),
      new THREE.Vector2(0.39, 0.16),
      new THREE.Vector2(0.27, 0.28),
      new THREE.Vector2(0.17, 1.04),
      new THREE.Vector2(0.28, 1.14),
      new THREE.Vector2(0.18, 1.24),
      new THREE.Vector2(0.24, 1.42),
      new THREE.Vector2(0.0, 1.42),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
    body.castShadow = true;
    group.add(body);

    // Royal Cross Finial
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), goldAccentMat);
    vBar.position.y = 1.56;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), goldAccentMat);
    hBar.position.y = 1.6;
    group.add(vBar, hBar);
  }

  return group;
}

export const Board3D: React.FC<Board3DProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  onMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [selectedSq, setSelectedSq] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [cameraPreset, setCameraPreset] = useState<'player' | 'top' | 'angle'>('player');

  // Mutable refs so scene does NOT tear down on React state changes
  const propsRef = useRef({ fen, orientation, interactive, allowedColor, lastMove, onMove });
  propsRef.current = { fen, orientation, interactive, allowedColor, lastMove, onMove };

  const selectedSqRef = useRef<Square | null>(null);
  selectedSqRef.current = selectedSq;

  const sceneApiRef = useRef<{
    syncBoard: () => void;
    setPreset: (preset: 'player' | 'top' | 'angle') => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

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
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8EFF9');
    scene.fog = new THREE.Fog('#E8EFF9', 16, 36);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const defaultZ = propsRef.current.orientation === 'w' ? 7.2 : -7.2;
    camera.position.set(0, 7.6, defaultZ);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 5.5;
    controls.maxDistance = 15;
    controls.enablePan = false;
    controls.target.set(0, 0.2, 0);

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight('#DCEBFF', '#6B5240', 0.7);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E4', 2.0);
    keyLight.position.set(6, 11, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.8);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    // Procedural Board Textures
    const lightTileTex = createWoodTexture('#F3E5CE', '#DFC9A6');
    const darkTileTex = createWoodTexture('#4B6A9B', '#37517B');
    const frameWoodTex = createWoodTexture('#3B271D', '#241610');
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    lightTileTex.anisotropy = maxAniso;
    darkTileTex.anisotropy = maxAniso;
    frameWoodTex.anisotropy = maxAniso;

    // Board Pedestal Frame
    const frameGeo = new THREE.BoxGeometry(9.0, 0.45, 9.0);
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      roughness: 0.45,
      metalness: 0.08,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = -0.24;
    frameMesh.receiveShadow = true;
    scene.add(frameMesh);

    // Subtle brass trim
    const trimGeo = new THREE.BoxGeometry(8.2, 0.05, 8.2);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#D4A843',
      roughness: 0.25,
      metalness: 0.8,
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = -0.025;
    scene.add(trimMesh);

    // 64 Interactive Board Squares
    const lightSqMat = new THREE.MeshStandardMaterial({ map: lightTileTex, roughness: 0.35 });
    const darkSqMat = new THREE.MeshStandardMaterial({ map: darkTileTex, roughness: 0.35 });
    const squareMeshes = new Map<string, THREE.Mesh>();
    const highlightMeshes = new Map<string, THREE.Mesh>();
    const clickableSquares: THREE.Object3D[] = [];

    const sqGeo = new THREE.BoxGeometry(1.0, 0.06, 1.0);
    const ringGeo = new THREE.RingGeometry(0.18, 0.32, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (let r = 1; r <= 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sqName = `${FILES[f]}${r}`;
        const isLight = (f + r) % 2 === 1;
        const pos = squareToWorld(sqName);
        const tile = new THREE.Mesh(sqGeo, isLight ? lightSqMat : darkSqMat);
        tile.position.set(pos.x, -0.01, pos.z);
        tile.receiveShadow = true;
        tile.userData.square = sqName;
        tile.layers.enable(1);
        scene.add(tile);
        squareMeshes.set(sqName, tile);
        clickableSquares.push(tile);

        const hlMat = new THREE.MeshBasicMaterial({
          color: '#10B981',
          transparent: true,
          opacity: 0.85,
        });
        const hl = new THREE.Mesh(ringGeo, hlMat);
        hl.position.set(pos.x, 0.032, pos.z);
        hl.visible = false;
        scene.add(hl);
        highlightMeshes.set(sqName, hl);
      }
    }

    // Piece Materials
    const whitePieceMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFDF7',
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.35,
    });
    const blackPieceMat = new THREE.MeshPhysicalMaterial({
      color: '#1E293B',
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.45,
    });
    const feltMat = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.9 });
    const goldAccentMat = new THREE.MeshStandardMaterial({
      color: '#EAB308',
      roughness: 0.25,
      metalness: 0.85,
    });

    // Piece groups keyed by square
    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    const pieceBySq = new Map<string, THREE.Group>();
    const activeAnimations: Array<{ obj: THREE.Object3D; targetX: number; targetZ: number }> = [];

    // Camera animation target
    let camTargetPos: THREE.Vector3 | null = null;

    // Render on demand + software GL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastTime = performance.now();
    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        let needsAnother = false;

        if (camTargetPos) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 7, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 7, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 7, delta);
          if (camera.position.distanceTo(camTargetPos) < 0.05) {
            camera.position.copy(camTargetPos);
            camTargetPos = null;
          } else {
            needsAnother = true;
          }
        }

        for (let i = activeAnimations.length - 1; i >= 0; i--) {
          const anim = activeAnimations[i];
          anim.obj.position.x = THREE.MathUtils.damp(anim.obj.position.x, anim.targetX, 14, delta);
          anim.obj.position.z = THREE.MathUtils.damp(anim.obj.position.z, anim.targetZ, 14, delta);
          if (
            Math.abs(anim.obj.position.x - anim.targetX) < 0.01 &&
            Math.abs(anim.obj.position.z - anim.targetZ) < 0.01
          ) {
            anim.obj.position.x = anim.targetX;
            anim.obj.position.z = anim.targetZ;
            activeAnimations.splice(i, 1);
          } else {
            needsAnother = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAnother) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function syncBoard() {
      // Clear previous pieces
      while (piecesGroup.children.length > 0) {
        piecesGroup.remove(piecesGroup.children[0]);
      }
      pieceBySq.clear();

      let chess: Chess;
      try {
        chess = new Chess(propsRef.current.fen);
      } catch {
        chess = new Chess();
      }

      const board = chess.board();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const cell = board[r][f];
          if (!cell) continue;
          const sq = `${FILES[f]}${8 - r}`;
          const pos = squareToWorld(sq);
          const meshGroup = buildStauntonPiece(
            cell.type,
            cell.color,
            whitePieceMat,
            blackPieceMat,
            feltMat,
            goldAccentMat
          );
          meshGroup.position.set(pos.x, 0.02, pos.z);
          meshGroup.userData.square = sq;
          meshGroup.traverse((child) => {
            child.userData.square = sq;
            child.layers.enable(1);
          });
          piecesGroup.add(meshGroup);
          pieceBySq.set(sq, meshGroup);
        }
      }

      // Refresh square highlights
      const sel = selectedSqRef.current;
      const legalSet = new Set<string>();
      if (sel) {
        try {
          const moves = chess.moves({ square: sel, verbose: true });
          moves.forEach((m) => legalSet.add(m.to));
        } catch {
          // ignore
        }
      }

      highlightMeshes.forEach((mesh, sq) => {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (sq === sel) {
          mesh.visible = true;
          mat.color.set('#F59E0B');
        } else if (legalSet.has(sq)) {
          mesh.visible = true;
          mat.color.set('#10B981');
        } else if (propsRef.current.lastMove && (propsRef.current.lastMove.from === sq || propsRef.current.lastMove.to === sq)) {
          mesh.visible = true;
          mat.color.set('#3B82F6');
        } else {
          mesh.visible = false;
        }
      });

      requestRender();
    }

    function setPreset(preset: 'player' | 'top' | 'angle') {
      const sign = propsRef.current.orientation === 'w' ? 1 : -1;
      if (preset === 'player') {
        camTargetPos = new THREE.Vector3(0, 7.6, 7.2 * sign);
      } else if (preset === 'top') {
        camTargetPos = new THREE.Vector3(0, 11.2, 0.9 * sign);
      } else {
        camTargetPos = new THREE.Vector3(5.6 * sign, 6.2, 6.2 * sign);
      }
      requestRender();
    }

    sceneApiRef.current = { syncBoard, setPreset };
    syncBoard();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      camTargetPos = null;
    });

    // Raycasting pointer click (distinguish click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !propsRef.current.interactive) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const targets = [...clickableSquares, ...piecesGroup.children];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) {
        setSelectedSq(null);
        return;
      }

      const sq = hits[0].object.userData.square as Square | undefined;
      if (!sq) return;

      let chess: Chess;
      try {
        chess = new Chess(propsRef.current.fen);
      } catch {
        return;
      }

      const currentSel = selectedSqRef.current;
      if (currentSel) {
        const moves = chess.moves({ square: currentSel, verbose: true });
        const found = moves.find((m) => m.to === sq);
        if (found) {
          if (found.promotion) {
            setPendingPromo({ from: currentSel, to: sq });
            return;
          }
          // Glide visual feedback
          const pieceMesh = pieceBySq.get(currentSel);
          if (pieceMesh) {
            const worldPos = squareToWorld(sq);
            activeAnimations.push({ obj: pieceMesh, targetX: worldPos.x, targetZ: worldPos.z });
          }
          propsRef.current.onMove({ from: currentSel, to: sq });
          setSelectedSq(null);
          return;
        }
      }

      const piece = chess.get(sq);
      const allowed = propsRef.current.allowedColor;
      if (
        piece &&
        piece.color === chess.turn() &&
        (allowed === 'both' || allowed === piece.color)
      ) {
        setSelectedSq(sq === currentSel ? null : sq);
      } else {
        setSelectedSq(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      lightTileTex.dispose();
      darkTileTex.dispose();
      frameWoodTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Re-sync 3D board when FEN, orientation, selection, or lastMove changes (zero canvas teardown)
  useEffect(() => {
    sceneApiRef.current?.syncBoard();
  }, [fen, orientation, selectedSq, lastMove]);

  useEffect(() => {
    sceneApiRef.current?.setPreset('player');
  }, [orientation]);

  if (webglError) {
    return (
      <div className="w-full aspect-square max-w-[540px] mx-auto rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <p className="font-display font-bold text-slate-900 mb-1">3D Renderer Unavailable</p>
        <p className="text-sm text-slate-600">
          Your browser does not currently support WebGL. Switch to the 2D Board toggle above to continue playing seamlessly.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-[580px] mx-auto">
      <div
        ref={mountRef}
        className="w-full aspect-[5/4] rounded-2xl overflow-hidden border border-slate-300 bg-[#E8EFF9] shadow-md cursor-grab active:cursor-grabbing"
      />

      {/* Compact Bottom Camera Toolbar (never covers center board) */}
      <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setCameraPreset('player');
              sceneApiRef.current?.setPreset('player');
            }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              cameraPreset === 'player' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Player View
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('top');
              sceneApiRef.current?.setPreset('top');
            }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              cameraPreset === 'top' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Overhead
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('angle');
              sceneApiRef.current?.setPreset('angle');
            }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              cameraPreset === 'angle' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> Angle
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => sceneApiRef.current?.setPreset(cameraPreset)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Cam
        </button>
      </div>

      {/* 3D Promotion Picker */}
      {pendingPromo && (
        <div className="absolute inset-0 z-30 bg-slate-900/60 rounded-2xl flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-4 shadow-xl border border-slate-200 text-center">
            <p className="text-sm font-bold text-slate-900 mb-3">Promote Pawn To</p>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((pType) => (
                <button
                  key={pType}
                  type="button"
                  onClick={() => {
                    onMove({ from: pendingPromo.from, to: pendingPromo.to, promotion: pType });
                    setPendingPromo(null);
                    setSelectedSq(null);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 hover:border-blue-600 hover:bg-blue-50 font-display font-bold uppercase text-sm"
                >
                  {pType === 'q' ? 'Queen' : pType === 'r' ? 'Rook' : pType === 'b' ? 'Bishop' : 'Knight'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
