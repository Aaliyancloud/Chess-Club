import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess, Square, PieceSymbol } from 'chess.js';
import { RotateCcw, Eye } from 'lucide-react';
import {
  buildStauntonPiece,
  createStauntonPalette,
  createWoodTexture,
  detectSoftwareGl,
} from './pieceBuilders';

export interface Board3DProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  onMove: (move: { from: string; to: string; promotion?: string }) => boolean | void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function squareToWorld(sq: string): { x: number; z: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = parseInt(sq[1], 10) - 1;
  return {
    x: (fileIdx - 3.5) * 1.0,
    z: (3.5 - rankIdx) * 1.0,
  };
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

    const isSoftwareGl = detectSoftwareGl();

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
    scene.background = new THREE.Color('#EAE5D9');
    scene.fog = new THREE.Fog('#EAE5D9', 16, 36);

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

    // 3-Point Warm Studio Lighting
    const hemi = new THREE.HemisphereLight('#F5F2EA', '#5C4433', 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 2.05);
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

    const rimLight = new THREE.DirectionalLight('#C6A56B', 0.75);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    // Procedural Wood & Ivory Textures
    const lightTileTex = createWoodTexture('#EFE8D8', '#DFD3BD');
    const darkTileTex = createWoodTexture('#86664D', '#6D4F39');
    const frameWoodTex = createWoodTexture('#263C32', '#1A2B23');
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    lightTileTex.anisotropy = maxAniso;
    darkTileTex.anisotropy = maxAniso;
    frameWoodTex.anisotropy = maxAniso;

    const frameGeo = new THREE.BoxGeometry(9.0, 0.45, 9.0);
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      roughness: 0.48,
      metalness: 0.08,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = -0.24;
    frameMesh.receiveShadow = true;
    scene.add(frameMesh);

    const trimGeo = new THREE.BoxGeometry(8.2, 0.05, 8.2);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#C6A56B',
      roughness: 0.28,
      metalness: 0.82,
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = -0.025;
    scene.add(trimMesh);

    const lightSqMat = new THREE.MeshStandardMaterial({ map: lightTileTex, roughness: 0.36 });
    const darkSqMat = new THREE.MeshStandardMaterial({ map: darkTileTex, roughness: 0.36 });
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
        clickableSquares.push(tile);

        const hlMat = new THREE.MeshBasicMaterial({
          color: '#263C32',
          transparent: true,
          opacity: 0.88,
        });
        const hl = new THREE.Mesh(ringGeo, hlMat);
        hl.position.set(pos.x, 0.032, pos.z);
        hl.visible = false;
        scene.add(hl);
        highlightMeshes.set(sqName, hl);
      }
    }

    const palette = createStauntonPalette();
    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    const pieceBySq = new Map<string, THREE.Group>();
    const activeAnimations: Array<{ obj: THREE.Object3D; targetX: number; targetZ: number }> = [];

    let camTargetPos: THREE.Vector3 | null = null;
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
            palette.whitePieceMat,
            palette.blackPieceMat,
            palette.feltMat,
            palette.goldAccentMat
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
          mat.color.set('#C6A56B');
        } else if (legalSet.has(sq)) {
          mesh.visible = true;
          mat.color.set('#263C32');
        } else if (
          propsRef.current.lastMove &&
          (propsRef.current.lastMove.from === sq || propsRef.current.lastMove.to === sq)
        ) {
          mesh.visible = true;
          mat.color.set('#9EAA91');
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
      palette.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.syncBoard();
  }, [fen, orientation, selectedSq, lastMove]);

  useEffect(() => {
    sceneApiRef.current?.setPreset('player');
  }, [orientation]);

  if (webglError) {
    return (
      <div className="w-full aspect-square max-w-[540px] mx-auto rounded-2xl border border-[#D9D2C3] bg-[#EAE5D9] flex flex-col items-center justify-center p-6 text-center">
        <p className="font-display font-bold text-[#263C32] mb-1">3D Renderer Unavailable</p>
        <p className="text-sm text-[#585D55]">
          Your browser does not currently support WebGL. Switch to the 2D Board toggle above to continue playing seamlessly.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-[580px] mx-auto">
      <div
        ref={mountRef}
        className="w-full aspect-[5/4] rounded-2xl overflow-hidden border border-[#D9D2C3] bg-[#EAE5D9] shadow-md cursor-grab active:cursor-grabbing"
      />

      {/* Compact Bottom Camera Toolbar */}
      <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 bg-[#FAF8F3] border border-[#D9D2C3] rounded-xl p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => {
              setCameraPreset('player');
              sceneApiRef.current?.setPreset('player');
            }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              cameraPreset === 'player' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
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
              cameraPreset === 'top' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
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
              cameraPreset === 'angle' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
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
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#585D55] hover:text-[#263C32] bg-[#FAF8F3] border border-[#D9D2C3] rounded-xl whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Cam
        </button>
      </div>

      {/* 3D Promotion Picker */}
      {pendingPromo && (
        <div className="absolute inset-0 z-30 bg-[#1A2B23]/70 rounded-2xl flex items-center justify-center p-4">
          <div className="bg-[#FAF8F3] rounded-2xl p-4 shadow-xl border border-[#D9D2C3] text-center">
            <p className="font-display text-sm font-bold text-[#263C32] mb-3">Promote Pawn To</p>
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
                  className="px-3 py-2 rounded-xl border border-[#D9D2C3] hover:border-[#C6A56B] hover:bg-[#EAE5D9] font-display font-bold uppercase text-sm text-[#263C32]"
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
