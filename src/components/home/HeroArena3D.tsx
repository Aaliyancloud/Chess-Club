import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PieceSymbol, Color } from 'chess.js';
import {
  buildStauntonPiece,
  createStauntonPalette,
  createWoodTexture,
  detectSoftwareGl,
} from '../chess/pieceBuilders';

interface HeroArena3DProps {
  scrollProgress?: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function squareToWorld(sq: string): { x: number; z: number } {
  const f = FILES.indexOf(sq[0]);
  const r = parseInt(sq[1], 10) - 1;
  return { x: f - 3.5, z: 3.5 - r };
}

export const HeroArena3D: React.FC<HeroArena3DProps> = ({ scrollProgress = 0 }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);
  const scrollRef = useRef(scrollProgress);
  scrollRef.current = scrollProgress;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 560;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#1A2B23', 10, 26);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.05).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(4.8, 4.9, 6.2);
    camera.lookAt(0, 0.7, 0);

    // Three-point warm architectural studio lighting
    const hemi = new THREE.HemisphereLight('#F5EFE2', '#1A2B23', 0.45);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFE6BA', 2.4);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9EAA91', 0.85);
    rimLight.position.set(-6, 5, -5);
    scene.add(rimLight);

    // Stage Group (tilted sculptural board)
    const stageGroup = new THREE.Group();
    stageGroup.rotation.y = -0.35;
    scene.add(stageGroup);

    const lightWood = createWoodTexture('#EAE0CE', '#D4C4AA');
    const walnutWood = createWoodTexture('#72523A', '#593D28');
    const frameWood = createWoodTexture('#1F3128', '#15221C');

    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.44, 8.8),
      new THREE.MeshStandardMaterial({ map: frameWood, roughness: 0.45, metalness: 0.1 })
    );
    frameMesh.position.y = -0.23;
    frameMesh.receiveShadow = true;
    stageGroup.add(frameMesh);

    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(8.16, 0.05, 8.16),
      new THREE.MeshStandardMaterial({ color: '#C6A56B', roughness: 0.25, metalness: 0.86 })
    );
    brassTrim.position.y = -0.025;
    stageGroup.add(brassTrim);

    const sqGeo = new THREE.BoxGeometry(1.0, 0.06, 1.0);
    const lightMat = new THREE.MeshStandardMaterial({ map: lightWood, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ map: walnutWood, roughness: 0.38 });

    for (let r = 1; r <= 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${r}`;
        const pos = squareToWorld(sq);
        const isLight = (f + r) % 2 === 1;
        const tile = new THREE.Mesh(sqGeo, isLight ? lightMat : darkMat);
        tile.position.set(pos.x, 0, pos.z);
        tile.receiveShadow = true;
        stageGroup.add(tile);
      }
    }

    const palette = createStauntonPalette();

    // Curated Opening Tableau ("The Evening Gambit")
    const arrangement: { sq: string; type: PieceSymbol; color: Color; heroFloat?: boolean }[] = [
      { sq: 'e1', type: 'k', color: 'w' },
      { sq: 'd1', type: 'q', color: 'w' },
      { sq: 'c4', type: 'b', color: 'w' },
      { sq: 'f3', type: 'n', color: 'w', heroFloat: true },
      { sq: 'a1', type: 'r', color: 'w' },
      { sq: 'e4', type: 'p', color: 'w' },
      { sq: 'd4', type: 'p', color: 'w' },
      { sq: 'g8', type: 'k', color: 'b' },
      { sq: 'd7', type: 'q', color: 'b' },
      { sq: 'c5', type: 'b', color: 'b' },
      { sq: 'c6', type: 'n', color: 'b' },
      { sq: 'e5', type: 'p', color: 'b' },
      { sq: 'f7', type: 'p', color: 'b' },
    ];

    let floatingKnight: THREE.Group | null = null;
    for (const item of arrangement) {
      const pos = squareToWorld(item.sq);
      const mesh = buildStauntonPiece(
        item.type,
        item.color,
        palette.whitePieceMat,
        palette.blackPieceMat,
        palette.feltMat,
        palette.goldAccentMat
      );
      mesh.position.set(pos.x, 0.03, pos.z);
      if (item.heroFloat) {
        floatingKnight = mesh;
      }
      stageGroup.add(mesh);
    }

    // Subtle warm golden focal ring under active f3 Knight
    const focusRingGeo = new THREE.RingGeometry(0.32, 0.42, 32);
    focusRingGeo.rotateX(-Math.PI / 2);
    const focusRing = new THREE.Mesh(
      focusRingGeo,
      new THREE.MeshBasicMaterial({ color: '#C6A56B', transparent: true, opacity: 0.78 })
    );
    const knightOrigin = squareToWorld('f3');
    focusRing.position.set(knightOrigin.x, 0.035, knightOrigin.z);
    stageGroup.add(focusRing);

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerTarget.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerTarget.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const renderOnce = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      const s = scrollRef.current;

      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.05;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.05;

      // Subtle cinematic camera orbit + scroll descent
      const angle = -0.35 + Math.sin(elapsed * 0.16) * 0.09 + pointerSmooth.x * 0.14;
      stageGroup.rotation.y = angle;
      camera.position.set(
        4.6 - s * 1.4 + pointerSmooth.x * 0.45,
        4.8 + s * 1.8 - pointerSmooth.y * 0.3,
        6.1 - s * 0.8
      );
      camera.lookAt(0, 0.55 - s * 0.25, 0);

      // Gentle living Knight levitation toward e5 tension
      if (floatingKnight && !prefersReduced && !isSoftwareGl) {
        const hover = Math.sin(elapsed * 1.8) * 0.08 + 0.14;
        floatingKnight.position.y = 0.03 + hover;
        floatingKnight.rotation.y = Math.sin(elapsed * 0.9) * 0.12;
      }

      // Warm golden light subtle breathing
      keyLight.intensity = 2.25 + Math.sin(elapsed * 1.1) * 0.18;

      renderer.render(scene, camera);
    };

    if (isSoftwareGl || prefersReduced) {
      // Static crisp shot for reduced motion / software WebGL
      renderOnce();
    } else {
      const loop = () => {
        if (disposed) return;
        renderOnce();
        frameId = requestAnimationFrame(loop);
      };
      frameId = requestAnimationFrame(loop);
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl || prefersReduced) renderOnce();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      lightWood.dispose();
      walnutWood.dispose();
      frameWood.dispose();
      palette.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallbackActive) {
    return (
      <img
        src="/assets/images/hero_chess_universe_1796832138605.jpg"
        alt="Sunlit Chess Arena at IBA Public School Sukkur"
        className="w-full h-full object-cover opacity-55"
      />
    );
  }

  return (
    <div className="relative w-full h-full min-h-[340px]">
      <img
        src="/assets/images/hero_chess_universe_1796832138605.jpg"
        alt="Sunlit Chess Arena Poster"
        className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
      />
      <div ref={mountRef} className="relative z-10 w-full h-full" />
    </div>
  );
};
