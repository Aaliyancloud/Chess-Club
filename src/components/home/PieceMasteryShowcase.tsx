import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess, PieceSymbol } from 'chess.js';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { Board2D } from '../chess/Board2D';
import { ChessPieceSvg } from '../chess/ChessPieces';
import {
  buildStauntonPiece,
  createStauntonPalette,
  createWoodTexture,
  detectSoftwareGl,
} from '../chess/pieceBuilders';
import { chessAudio } from '../../utils/chessAudio';

interface PieceLessonSpec {
  id: PieceSymbol;
  name: string;
  valueLabel: string;
  tagline: string;
  movementSummary: string;
  strategicRole: string;
  demoPattern: string[];
  challengeTitle: string;
  challengePrompt: string;
  challengeFen: string;
  challengeHighlights: string[];
  challengeAnswerUcis: string[];
  challengeSuccessText: string;
}

interface PawnStep {
  title: string;
  subtitle: string;
  explanation: string;
  fen: string;
  highlights: string[];
}

const PAWN_JOURNEY_STEPS: PawnStep[] = [
  {
    title: '1. Starting Rank Formation',
    subtitle: '2nd Rank (White) · 7th Rank (Black)',
    explanation:
      'Every chess battle starts with 8 pawns forming the shield ahead of your royal pieces. White pawns begin on the 2nd rank; Black pawns line up opposite on the 7th.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    highlights: ['a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2'],
  },
  {
    title: '2. Single-Square Advance',
    subtitle: 'Steady forward progress',
    explanation:
      'Normally, a pawn marches strictly one empty square straight forward. Pawns can never move backward—every step is a permanent commitment.',
    fen: '4k3/8/8/8/8/4P3/8/4K3 w - - 0 1',
    highlights: ['e3', 'e4'],
  },
  {
    title: '3. First-Move Two-Square Burst',
    subtitle: 'Claiming the center on move one',
    explanation:
      'On its very first move from the starting rank, a pawn may leap two squares forward (`e2 → e4`) provided both squares ahead are clear.',
    fen: '4k3/8/8/8/4P3/8/8/4K3 w - - 0 1',
    highlights: ['e2', 'e4'],
  },
  {
    title: '4. Diagonal Capture Rule',
    subtitle: 'Forward motion, diagonal attack',
    explanation:
      'Unlike other pieces, pawns capture differently from how they move: they strike one square diagonally forward (`e4 × d5`), never straight ahead.',
    fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1',
    highlights: ['e4', 'd5'],
  },
  {
    title: '5. En Passant (In Passing)',
    subtitle: 'Special rule after a 2-square bypass',
    explanation:
      'When an enemy pawn jumps two squares from its home rank and lands right beside your 5th-rank pawn (`d7 → d5`), you may capture it diagonally onto `d6` on the very next turn!',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    highlights: ['e5', 'd5', 'd6'],
  },
  {
    title: '6. Promotion to Queen (or Any Piece)',
    subtitle: 'Reaching the 8th rank',
    explanation:
      'When a pawn reaches the far edge of the board (8th rank for White, 1st for Black), it instantly transforms into a Queen, Rook, Bishop, or Knight!',
    fen: '4k3/4P3/8/8/8/8/8/4K3 w - - 0 1',
    highlights: ['e7', 'e8'],
  },
  {
    title: '7. Pawn Chains & Passed Pawns',
    subtitle: 'Master strategy & endgame power',
    explanation:
      'Connected diagonal pawns defend one another like bricks in a wall, while a Passed Pawn with no enemy pawns blocking its file becomes an unstoppable promotion threat.',
    fen: '4k3/8/8/2P1P3/3P4/8/8/4K3 w - - 0 1',
    highlights: ['c5', 'd4', 'e5'],
  },
];

const PIECE_SPECS: PieceLessonSpec[] = [
  {
    id: 'p',
    name: 'Pawn',
    valueLabel: '1 Point · Soul of Chess',
    tagline: 'Modest foot-soldiers that define center control and transform into Queens.',
    movementSummary:
      'Advances 1 square straight forward (or 2 squares from its starting rank), captures 1 square diagonally forward, performs En Passant, and promotes on the 8th rank.',
    strategicRole:
      'Builds center barriers, anchors outposts for Knights, and decides endgames through passed-pawn races.',
    demoPattern: ['e2', 'e4', 'd5', 'd6', 'e8'],
    challengeTitle: 'Try It: Execute En Passant',
    challengePrompt:
      'Black just pushed d7→d5 right past your e5 pawn. Capture Black’s pawn en passant by moving e5 to d6!',
    challengeFen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    challengeHighlights: ['e5', 'd6'],
    challengeAnswerUcis: ['e5d6'],
    challengeSuccessText: 'Brilliant! You executed an authentic En Passant capture (exd6).',
  },
  {
    id: 'n',
    name: 'Knight',
    valueLabel: '3 Points · Agile Leaper',
    tagline: 'The only piece on the chessboard able to leap cleanly over friendly and enemy pieces.',
    movementSummary:
      'Jumps in an L-shape: 2 squares along a file or rank plus 1 square perpendicular—always switching square color on every hop.',
    strategicRole:
      'Thrives in closed positions and executes lethal double-attacks ("forks") against Kings, Queens, and Rooks.',
    demoPattern: ['d5', 'c7', 'e6', 'f4'],
    challengeTitle: 'Try It: Royal Knight Fork',
    challengePrompt:
      'Move your d5 Knight to check Black’s King on e8 AND fork the Rook on a8 in a single jump!',
    challengeFen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
    challengeHighlights: ['d5', 'c7'],
    challengeAnswerUcis: ['d5c7'],
    challengeSuccessText: 'Fork delivered! Nc7+ puts the King in check and wins the a8 Rook.',
  },
  {
    id: 'b',
    name: 'Bishop',
    valueLabel: '3 Points · Diagonal Marksman',
    tagline: 'Slices silently across the board along open diagonals of its home color.',
    movementSummary:
      'Glides any number of unobstructed squares diagonally. Each player starts with one light-squared and one dark-squared Bishop.',
    strategicRole:
      'Excels in open games, pins Knights against Kings, and forms the devastating "Bishop Pair" across long diagonals.',
    demoPattern: ['b3', 'c4', 'd5', 'e6', 'f7'],
    challengeTitle: 'Try It: Diagonal Check & Capture',
    challengePrompt:
      'Aim your b3 Bishop down the a2–g8 diagonal to capture Black’s Rook on f7 with check!',
    challengeFen: '6k1/5r2/8/8/8/1B6/8/4K3 w - - 0 1',
    challengeHighlights: ['b3', 'f7'],
    challengeAnswerUcis: ['b3f7'],
    challengeSuccessText: 'Bullseye! Bxf7+ captures the Rook along the open diagonal with check.',
  },
  {
    id: 'r',
    name: 'Rook',
    valueLabel: '5 Points · Heavy Fortress',
    tagline: 'Dominates open files and sweeps entire ranks in middlegames and endgames.',
    movementSummary:
      'Moves any number of unobstructed squares horizontally along ranks or vertically along files, and teams up with the King to castle.',
    strategicRole:
      'Seizes open files, infiltrates the 7th rank, and delivers classic back-rank checkmates.',
    demoPattern: ['a1', 'a4', 'a8'],
    challengeTitle: 'Try It: Back-Rank Checkmate',
    challengePrompt:
      'Black’s King is trapped behind its own pawns on g8. Slide your Rook from a1 to a8 for checkmate!',
    challengeFen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
    challengeHighlights: ['a1', 'a8'],
    challengeAnswerUcis: ['a1a8'],
    challengeSuccessText: 'Checkmate! Ra8# sweeps the entire 8th rank with nowhere for the King to flee.',
  },
  {
    id: 'q',
    name: 'Queen',
    valueLabel: '9 Points · Supreme Tactician',
    tagline: 'Unites the straight-line might of the Rook with the sweeping diagonals of the Bishop.',
    movementSummary:
      'Moves any number of unobstructed squares vertically, horizontally, or diagonally in any of 8 directions.',
    strategicRole:
      'Coordinates decisive mating attacks and double threats, though developing too early risks harassment by minor pieces.',
    demoPattern: ['d2', 'd5', 'g8', 'a5'],
    challengeTitle: 'Try It: Double-Attack Queen Fork',
    challengePrompt:
      'Slide your d2 Queen to d5 to check the Black King on g8 while simultaneously attacking the Rook on a5!',
    challengeFen: '6k1/8/8/r7/8/8/3Q4/4K3 w - - 0 1',
    challengeHighlights: ['d2', 'd5'],
    challengeAnswerUcis: ['d2d5'],
    challengeSuccessText: 'Masterful! Qd5+ hits both the King diagonally and the Rook horizontally.',
  },
  {
    id: 'k',
    name: 'King',
    valueLabel: 'Royal · Protect at All Costs',
    tagline: 'Guarded throughout the opening and middlegame, then becomes a fearless fighter in the endgame.',
    movementSummary:
      'Steps 1 square in any direction (never onto an attacked square), and may jump 2 squares toward a Rook via Castling.',
    strategicRole:
      'Tucks safely behind castled pawns early, then marches forward to escort passed pawns in endgames.',
    demoPattern: ['e1', 'g1'],
    challengeTitle: 'Try It: Castle Kingside to Safety',
    challengePrompt:
      'Neither your King nor h1 Rook has moved and the squares between them are clear. Move e1 to g1 to castle Kingside!',
    challengeFen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1',
    challengeHighlights: ['e1', 'g1'],
    challengeAnswerUcis: ['e1g1'],
    challengeSuccessText: 'O-O! Castling safely tucks your King on g1 and activates your Rook on f1.',
  },
];

export const PieceMasteryShowcase: React.FC = () => {
  const [selectedPieceId, setSelectedPieceId] = useState<PieceSymbol>('p');
  const [pieceColor, setPieceColor] = useState<'w' | 'b'>('w');
  const [demoPulse, setDemoPulse] = useState(0);
  const [pawnStepIdx, setPawnStepIdx] = useState(0);

  // Interactive board challenge state
  const currentSpec = PIECE_SPECS.find((s) => s.id === selectedPieceId) || PIECE_SPECS[0];
  const [challengeFen, setChallengeFen] = useState(currentSpec.challengeFen);
  const [challengeStatus, setChallengeStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [challengeMsg, setChallengeMsg] = useState<string | null>(null);

  const stageMountRef = useRef<HTMLDivElement | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const stageStateRef = useRef<{
    type: PieceSymbol;
    color: 'w' | 'b';
    pulseAt: number;
  }>({ type: selectedPieceId, color: pieceColor, pulseAt: 0 });

  stageStateRef.current.type = selectedPieceId;
  stageStateRef.current.color = pieceColor;

  const rebuildMeshRef = useRef<(() => void) | null>(null);

  // Sync challenge board whenever user switches piece
  useEffect(() => {
    setChallengeFen(currentSpec.challengeFen);
    setChallengeStatus('idle');
    setChallengeMsg(null);
    rebuildMeshRef.current?.();
  }, [currentSpec, pieceColor]);

  // 3D Single-Piece Inspector Canvas
  useEffect(() => {
    const container = stageMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 360;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#263C32');

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(1.9, 1.85, 2.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.target.set(0, 0.72, 0);

    // 3-point warm lighting
    const hemi = new THREE.HemisphereLight('#F5EFE2', '#1A2B23', 0.6);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFE9C2', 2.2);
    keyLight.position.set(3, 5, 4);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#C6A56B', 1.0);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    // Sculpted Walnut Pedestal Plinth
    const plinthTex = createWoodTexture('#86664D', '#624733');
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.0, 0.16, 40),
      new THREE.MeshStandardMaterial({ map: plinthTex, roughness: 0.36, metalness: 0.08 })
    );
    plinth.position.y = -0.08;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const brassBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.018, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#C6A56B', roughness: 0.24, metalness: 0.85 })
    );
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.y = 0.002;
    scene.add(brassBand);

    const palette = createStauntonPalette();
    const holder = new THREE.Group();
    scene.add(holder);

    const buildActiveMesh = () => {
      while (holder.children.length > 0) {
        holder.remove(holder.children[0]);
      }
      const mesh = buildStauntonPiece(
        stageStateRef.current.type,
        stageStateRef.current.color,
        palette.whitePieceMat,
        palette.blackPieceMat,
        palette.feltMat,
        palette.goldAccentMat
      );
      mesh.scale.setScalar(1.32);
      holder.add(mesh);
    };

    rebuildMeshRef.current = buildActiveMesh;
    buildActiveMesh();

    let isHovered = false;
    const onEnter = () => {
      isHovered = true;
    };
    const onLeave = () => {
      isHovered = false;
    };
    renderer.domElement.addEventListener('pointerenter', onEnter);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();
      const sincePulse = (performance.now() - stageStateRef.current.pulseAt) / 1000;

      if (!prefersReduced && !isSoftwareGl) {
        holder.rotation.y += isHovered ? 0.014 : 0.006;

        // Animated jump/glide demo when button clicked
        if (stageStateRef.current.pulseAt > 0 && sincePulse < 1.1) {
          const p = sincePulse / 1.1;
          const arc = Math.sin(p * Math.PI);
          holder.position.y = arc * 0.42;
          holder.position.z = Math.sin(p * Math.PI * 2) * 0.18;
        } else {
          holder.position.y = Math.sin(t * 1.6) * 0.03 + 0.03;
          holder.position.z = 0;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    if (isSoftwareGl || prefersReduced) {
      renderFrame();
      controls.addEventListener('change', renderFrame);
    } else {
      const loop = () => {
        if (disposed) return;
        renderFrame();
        frameId = requestAnimationFrame(loop);
      };
      frameId = requestAnimationFrame(loop);
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl || prefersReduced) renderFrame();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerenter', onEnter);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      plinthTex.dispose();
      palette.dispose();
      renderer.dispose();
    };
  }, []);

  const triggerAnimateDemo = () => {
    stageStateRef.current.pulseAt = performance.now();
    setDemoPulse((n) => n + 1);
    chessAudio.move();
  };

  const handleChallengeMove = (move: { from: string; to: string; promotion?: string }) => {
    if (challengeStatus === 'solved') return false;
    const uci = `${move.from}${move.to}${move.promotion || ''}`;
    const game = new Chess(challengeFen);
    let moveRes;
    try {
      moveRes = game.move(move);
    } catch {
      return false;
    }
    if (!moveRes) return false;

    if (currentSpec.challengeAnswerUcis.includes(uci)) {
      setChallengeFen(game.fen());
      setChallengeStatus('solved');
      setChallengeMsg(currentSpec.challengeSuccessText);
      chessAudio.success();
      return true;
    }

    chessAudio.error();
    setChallengeStatus('wrong');
    setChallengeMsg('Try again—check the highlighted target square above.');
    return false;
  };

  const currentPawnStep = PAWN_JOURNEY_STEPS[pawnStepIdx];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#D9D2C3] pb-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#86664D]">
            3D Piece Studio · Interactive Mastery
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#263C32] tracking-tight">
            Meet All Six Pieces in Living 3D
          </h2>
          <p className="text-sm sm:text-base text-[#585D55] leading-relaxed">
            Orbit sculpted Staunton pieces in 3D, test real moves on the chessboard, and master every rule from opening jumps to En Passant and Promotion.
          </p>
        </div>

        {/* 6-Piece Tactile Selector */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {PIECE_SPECS.map((piece) => {
            const active = selectedPieceId === piece.id;
            return (
              <button
                key={piece.id}
                type="button"
                onClick={() => setSelectedPieceId(piece.id)}
                className={`btn-tactile flex flex-col items-center justify-center px-3 py-2.5 rounded-2xl border text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32] shadow-sm'
                    : 'bg-[#FAF8F3] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                }`}
              >
                <div className="w-7 h-7 mb-1">
                  <ChessPieceSvg type={piece.id} color={active ? 'w' : 'b'} />
                </div>
                <span>{piece.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 6-Piece 3D Stage + Interactive Practice Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 3D Interactive Piece Canvas */}
        <div className="lg:col-span-5 bg-[#263C32] rounded-3xl border border-[#1A2B23] p-5 sm:p-6 flex flex-col justify-between text-[#F5F2EA] shadow-md">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C6A56B]">
                {currentSpec.valueLabel}
              </p>
              <h3 className="font-display text-2xl font-bold mt-0.5">{currentSpec.name}</h3>
            </div>
            <div className="flex items-center gap-1 bg-[#1A2B23] p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setPieceColor('w')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  pieceColor === 'w' ? 'bg-[#F5F2EA] text-[#263C32]' : 'text-[#EAE5D9]/75'
                }`}
              >
                Ivory
              </button>
              <button
                type="button"
                onClick={() => setPieceColor('b')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  pieceColor === 'b' ? 'bg-[#C6A56B] text-[#1A2B23]' : 'text-[#EAE5D9]/75'
                }`}
              >
                Ebony
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-[280px] sm:min-h-[330px] rounded-2xl overflow-hidden border border-white/10 bg-[#1A2B23]">
            {webglFallback ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6">
                <div className="w-28 h-28">
                  <ChessPieceSvg type={currentSpec.id} color={pieceColor} />
                </div>
                <p className="text-xs text-[#EAE5D9]/70 mt-3">2D Piece Preview</p>
              </div>
            ) : (
              <div
                ref={stageMountRef}
                className="w-full h-full min-h-[280px] cursor-grab active:cursor-grabbing"
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#EAE5D9]/75">Drag to orbit 360° · Hover to spin faster</p>
            <button
              key={demoPulse}
              type="button"
              onClick={triggerAnimateDemo}
              className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#B49154] text-[#1A2B23] text-xs font-bold"
            >
              <Play className="w-3.5 h-3.5" /> Animate Move
            </button>
          </div>
        </div>

        {/* Right: Movement Rules + Real Interactive Board Challenge */}
        <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-xs">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSpec.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
            >
              <div className="md:col-span-6 space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#86664D]">
                    Piece Anatomy & Rules
                  </p>
                  <p className="font-display text-xl font-bold text-[#263C32] mt-1">
                    {currentSpec.tagline}
                  </p>
                </div>

                <div className="space-y-3 text-sm text-[#292D29] leading-relaxed">
                  <div className="p-3.5 rounded-2xl bg-[#EAE5D9]/70 border border-[#D9D2C3]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#263C32] mb-1">
                      How It Moves
                    </p>
                    <p className="text-xs sm:text-sm text-[#292D29]">{currentSpec.movementSummary}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#F5F2EA] border border-[#D9D2C3]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#86664D] mb-1">
                      Strategic Strength
                    </p>
                    <p className="text-xs sm:text-sm text-[#585D55]">{currentSpec.strategicRole}</p>
                  </div>
                </div>

                <div className="pt-1 border-t border-[#D9D2C3] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-sm text-[#263C32] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#C6A56B]" />
                      {currentSpec.challengeTitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setChallengeFen(currentSpec.challengeFen);
                        setChallengeStatus('idle');
                        setChallengeMsg(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#585D55] hover:text-[#263C32]"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>
                  <p className="text-xs text-[#585D55] leading-relaxed">
                    {currentSpec.challengePrompt}
                  </p>
                  {challengeMsg && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                        challengeStatus === 'solved'
                          ? 'bg-[#263C32] text-[#F5F2EA]'
                          : 'bg-[#A33B2E]/10 text-[#A33B2E] border border-[#A33B2E]/30'
                      }`}
                    >
                      {challengeStatus === 'solved' && (
                        <CheckCircle2 className="w-4 h-4 text-[#C6A56B] shrink-0" />
                      )}
                      <span>{challengeMsg}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-6">
                <Board2D
                  fen={challengeFen}
                  highlightSquares={challengeStatus === 'solved' ? [] : currentSpec.challengeHighlights}
                  boardTheme="emerald"
                  interactive={challengeStatus !== 'solved'}
                  allowedColor="w"
                  onMove={handleChallengeMove}
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Special Deep-Dive Pawn Journey Walkthrough */}
      <div className="rounded-3xl bg-[#EAE5D9]/80 border border-[#D9D2C3] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#86664D] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Interactive Deep-Dive · Stage {pawnStepIdx + 1} of{' '}
              {PAWN_JOURNEY_STEPS.length}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#263C32] mt-1">
              The Complete Pawn Journey
            </h3>
            <p className="text-sm text-[#585D55] mt-1">
              From the 2nd rank to Promotion—step through every rule and endgame secret that turns humble pawns into Queens.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={pawnStepIdx === 0}
              onClick={() => setPawnStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FAF8F3] border border-[#D9D2C3] text-xs font-bold text-[#263C32] disabled:opacity-40 hover:bg-[#F5F2EA]"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              disabled={pawnStepIdx >= PAWN_JOURNEY_STEPS.length - 1}
              onClick={() =>
                setPawnStepIdx((i) => Math.min(PAWN_JOURNEY_STEPS.length - 1, i + 1))
              }
              className="btn-tactile inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold disabled:opacity-40"
            >
              Next Stage <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Stage Progress Rail */}
        <div className="grid grid-cols-7 gap-1.5">
          {PAWN_JOURNEY_STEPS.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              onClick={() => setPawnStepIdx(idx)}
              aria-label={st.title}
              className={`h-2 rounded-full transition-all ${
                idx <= pawnStepIdx ? 'bg-[#263C32]' : 'bg-[#D9D2C3] hover:bg-[#9EAA91]'
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <div className="max-w-[360px] mx-auto">
              <Board2D
                fen={currentPawnStep.fen}
                highlightSquares={currentPawnStep.highlights}
                boardTheme="walnut"
                interactive={false}
                onMove={() => false}
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPawnStep.title}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.22 }}
                className="bg-[#FAF8F3] rounded-2xl border border-[#D9D2C3] p-6 space-y-3"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#86664D]">
                  {currentPawnStep.subtitle}
                </p>
                <h4 className="font-display text-2xl font-bold text-[#263C32]">
                  {currentPawnStep.title}
                </h4>
                <p className="text-sm sm:text-base text-[#292D29] leading-relaxed">
                  {currentPawnStep.explanation}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PAWN_JOURNEY_STEPS.map((step, idx) => (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => setPawnStepIdx(idx)}
                  className={`text-left px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    idx === pawnStepIdx
                      ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                      : 'bg-[#FAF8F3] text-[#585D55] border-[#D9D2C3] hover:bg-[#F5F2EA]'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-75 block">0{idx + 1}</span>
                  <span className="line-clamp-1">{step.title.replace(/^\d+\.\s*/, '')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
