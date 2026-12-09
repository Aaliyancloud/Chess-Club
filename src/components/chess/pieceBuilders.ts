import * as THREE from 'three';
import { PieceSymbol, Color } from 'chess.js';

export function detectSoftwareGl(): boolean {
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

export function createWoodTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 48; i++) {
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const y = (i / 48) * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i * 0.7) * 9, 170, y - Math.cos(i * 0.6) * 9, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStauntonPalette() {
  const whitePieceMat = new THREE.MeshPhysicalMaterial({
    color: '#F5EFE2',
    roughness: 0.26,
    metalness: 0.03,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2,
  });
  const blackPieceMat = new THREE.MeshPhysicalMaterial({
    color: '#252927',
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.4,
    clearcoatRoughness: 0.22,
  });
  const feltMat = new THREE.MeshStandardMaterial({
    color: '#263C32',
    roughness: 0.92,
    metalness: 0.02,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: '#C6A56B',
    roughness: 0.28,
    metalness: 0.82,
  });

  return {
    whitePieceMat,
    blackPieceMat,
    feltMat,
    goldAccentMat,
    dispose: () => {
      whitePieceMat.dispose();
      blackPieceMat.dispose();
      feltMat.dispose();
      goldAccentMat.dispose();
    },
  };
}

export function buildStauntonPiece(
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
    const stem = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
    stem.castShadow = true;
    stem.receiveShadow = true;
    group.add(stem);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 18), bodyMat);
    head.position.y = 0.82;
    head.castShadow = true;
    group.add(head);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 24), goldAccentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.62;
    group.add(collar);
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
    const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), bodyMat);
      merlon.position.set(Math.cos(ang) * 0.2, 1.09, Math.sin(ang) * 0.2);
      merlon.rotation.y = -ang;
      merlon.castShadow = true;
      group.add(merlon);
    }

    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 10, 24), goldAccentMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.88;
    group.add(trim);
  } else if (type === 'n') {
    const basePts = [
      new THREE.Vector2(0.35, 0.04),
      new THREE.Vector2(0.35, 0.14),
      new THREE.Vector2(0.26, 0.25),
      new THREE.Vector2(0.22, 0.34),
      new THREE.Vector2(0.0, 0.34),
    ];
    const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 28), bodyMat);
    base.castShadow = true;
    group.add(base);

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

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 24), goldAccentMat);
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
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
    body.castShadow = true;
    group.add(body);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 10, 24), goldAccentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.84;
    group.add(collar);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 14), goldAccentMat);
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

    const crownOrb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 14), goldAccentMat);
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

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), goldAccentMat);
    vBar.position.y = 1.56;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), goldAccentMat);
    hBar.position.y = 1.6;
    group.add(vBar, hBar);
  }

  return group;
}
