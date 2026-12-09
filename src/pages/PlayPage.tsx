import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Cpu,
  Users,
  History,
  Box,
  Grid,
  FlipVertical2,
  Volume2,
  VolumeX,
  Flag,
  Handshake,
  RotateCcw,
  Sparkles,
  Copy,
  Check,
  Clock,
  ShieldCheck,
  Swords,
  Lock,
} from 'lucide-react';
import { collection, addDoc, query, where, getDocs, serverTimestamp, doc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Board2D } from '../components/chess/Board2D';
import { Board3D } from '../components/chess/Board3D';
import { GameRecord, TimeControlConfig } from '../types/club';
import { chessAudio } from '../utils/chessAudio';

interface PlayPageProps {
  onAnalyzeFen: (fen: string) => void;
  onOpenAuthModal: () => void;
}

const TIME_PRESETS: TimeControlConfig[] = [
  { category: 'bullet', label: '1+0 Bullet', initialSec: 60, incrementSec: 0, delaySec: 0 },
  { category: 'bullet', label: '2+1 Bullet', initialSec: 120, incrementSec: 1, delaySec: 0 },
  { category: 'blitz', label: '3+0 Blitz', initialSec: 180, incrementSec: 0, delaySec: 0 },
  { category: 'blitz', label: '3+2 Blitz', initialSec: 180, incrementSec: 2, delaySec: 0 },
  { category: 'blitz', label: '5+0 Blitz', initialSec: 300, incrementSec: 0, delaySec: 0 },
  { category: 'rapid', label: '10+0 Rapid', initialSec: 600, incrementSec: 0, delaySec: 0 },
  { category: 'rapid', label: '15+10 Rapid', initialSec: 900, incrementSec: 10, delaySec: 0 },
  { category: 'classical', label: '30+0 Classical', initialSec: 1800, incrementSec: 0, delaySec: 0 },
  { category: 'classical', label: '30+20 Classical', initialSec: 1800, incrementSec: 20, delaySec: 0 },
];

const BOT_LEVELS = [
  { id: 'beginner', label: 'Beginner (~800)', skill: 2, depth: 3, movetime: 250 },
  { id: 'club', label: 'Club (~1200)', skill: 7, depth: 6, movetime: 400 },
  { id: 'varsity', label: 'Varsity (~1600)', skill: 13, depth: 10, movetime: 650 },
  { id: 'master', label: 'Master (~2000)', skill: 18, depth: 13, movetime: 900 },
];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const PlayPage: React.FC<PlayPageProps> = ({ onAnalyzeFen, onOpenAuthModal }) => {
  const {
    member,
    isApproved,
    wsConnected,
    onlinePlayers,
    openRooms,
    activeRoom,
    setActiveRoom,
    sendWs,
    wsError,
    clearWsError,
    updateProgress,
  } = useAuth();

  const [tab, setTab] = useState<'computer' | 'multiplayer' | 'history'>('computer');
  const [boardView, setBoardView] = useState<'2d' | '3d'>('2d');
  const [boardTheme, setBoardTheme] = useState<'cobalt' | 'emerald' | 'walnut'>('walnut');
  const [muted, setMuted] = useState(chessAudio.muted);
  const [flipped, setFlipped] = useState(false);

  // Shared Time Control configuration
  const [selectedTc, setSelectedTc] = useState<TimeControlConfig>(TIME_PRESETS[5]);
  const [isCustomTc, setIsCustomTc] = useState(false);
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(5);
  const [customDelay, setCustomDelay] = useState(0);

  const effectiveTimeControl: TimeControlConfig = isCustomTc
    ? {
        category: 'custom',
        label: `${customMin}+${customInc}${customDelay > 0 ? ` d${customDelay}` : ''} Custom`,
        initialSec: Math.max(1, customMin) * 60,
        incrementSec: Math.max(0, customInc),
        delaySec: Math.max(0, customDelay),
      }
    : selectedTc;

  // -------------------- VS COMPUTER STATE --------------------
  const [botLevelIdx, setBotLevelIdx] = useState(1);
  const [playerColorPref, setPlayerColorPref] = useState<'w' | 'b' | 'random'>('w');
  const [humanSide, setHumanSide] = useState<'w' | 'b'>('w');
  const [compGame, setCompGame] = useState(() => new Chess());
  const [compMoves, setCompMoves] = useState<string[]>([]);
  const [compLastMove, setCompLastMove] = useState<{ from: string; to: string } | null>(null);
  const [compStatus, setCompStatus] = useState<'idle' | 'active' | 'finished'>('active');
  const [compResult, setCompResult] = useState<'1-0' | '0-1' | '1/2-1/2' | null>(null);
  const [compReason, setCompReason] = useState<string | null>(null);
  const [compThinking, setCompThinking] = useState(false);
  const [compWhiteMs, setCompWhiteMs] = useState(600_000);
  const [compBlackMs, setCompBlackMs] = useState(600_000);
  const [compLastTickAt, setCompLastTickAt] = useState<number | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const compGameRef = useRef(compGame);
  compGameRef.current = compGame;
  const compStatusRef = useRef(compStatus);
  compStatusRef.current = compStatus;
  const humanSideRef = useRef(humanSide);
  humanSideRef.current = humanSide;
  const savedRoomsRef = useRef<Set<string>>(new Set());

  // -------------------- MULTIPLAYER LOBBY STATE --------------------
  const [joinCode, setJoinCode] = useState('');
  const [roomVisibility, setRoomVisibility] = useState<'open' | 'private'>('open');
  const [roomRated, setRoomRated] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  // Live interpolated multiplayer clocks
  const [mpWhiteMs, setMpWhiteMs] = useState(600_000);
  const [mpBlackMs, setMpBlackMs] = useState(600_000);

  // Match history
  const [matchHistory, setMatchHistory] = useState<GameRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Switch automatically to multiplayer tab when an active room starts
  useEffect(() => {
    if (activeRoom && tab === 'history') {
      setTab('multiplayer');
    }
  }, [activeRoom, tab]);

  // Spawn real Stockfish 19 browser Web Worker for Play vs Computer
  useEffect(() => {
    const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
    workerRef.current = worker;
    worker.postMessage('uci');
    worker.postMessage('isready');

    worker.onmessage = (e: MessageEvent) => {
      const line = String(e.data || '');
      if (line.startsWith('bestmove')) {
        const parts = line.split(/\s+/);
        const uci = parts[1];
        setCompThinking(false);
        if (!uci || uci === '(none)' || compStatusRef.current !== 'active') return;

        const game = new Chess(compGameRef.current.fen());
        if (game.turn() === humanSideRef.current) return;

        try {
          const moveRes = game.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.length > 4 ? uci[4] : 'q',
          });
          if (!moveRes) return;
          setCompGame(game);
          setCompMoves((prev) => [...prev, moveRes.san]);
          setCompLastMove({ from: moveRes.from, to: moveRes.to });
          setCompLastTickAt(Date.now());

          if (game.inCheck()) chessAudio.check();
          else if (moveRes.captured) chessAudio.capture();
          else chessAudio.move();

          checkComputerGameEnd(game);
        } catch {
          // ignore
        }
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const persistComputerGame = async (
    finalChess: Chess,
    result: '1-0' | '0-1' | '1/2-1/2',
    reason: string,
    movesList: string[]
  ) => {
    if (!isApproved || !member) return;
    const bot = BOT_LEVELS[botLevelIdx];
    const hSide = humanSideRef.current;
    try {
      await addDoc(collection(db, 'games'), {
        whiteUid: hSide === 'w' ? member.uid : `stockfish-${bot.id}`,
        blackUid: hSide === 'b' ? member.uid : `stockfish-${bot.id}`,
        participants: [member.uid],
        whiteName: hSide === 'w' ? member.displayName : `Stockfish (${bot.label})`,
        blackName: hSide === 'b' ? member.displayName : `Stockfish (${bot.label})`,
        mode: 'computer',
        timeControl: effectiveTimeControl.label,
        result,
        reason,
        pgn: finalChess.pgn(),
        finalFen: finalChess.fen(),
        movesCount: movesList.length,
        createdAt: serverTimestamp(),
      });
      const won =
        (result === '1-0' && hSide === 'w') || (result === '0-1' && hSide === 'b');
      await updateProgress({
        xp: (member.xp || 0) + (won ? 25 : 10),
        gamesPlayed: (member.gamesPlayed || 0) + 1,
        wins: (member.wins || 0) + (won ? 1 : 0),
        losses: (member.losses || 0) + (!won && result !== '1/2-1/2' ? 1 : 0),
        draws: (member.draws || 0) + (result === '1/2-1/2' ? 1 : 0),
      });
    } catch {
      // ignore non-critical persistence errors
    }
  };

  const checkComputerGameEnd = (game: Chess, movesList?: string[]) => {
    const usedMoves = movesList || compMoves;
    if (game.isCheckmate()) {
      const winner = game.turn() === 'w' ? '0-1' : '1-0';
      setCompStatus('finished');
      setCompResult(winner);
      setCompReason('Checkmate');
      chessAudio.success();
      persistComputerGame(game, winner, 'Checkmate', usedMoves);
      return true;
    }
    if (game.isStalemate()) {
      setCompStatus('finished');
      setCompResult('1/2-1/2');
      setCompReason('Stalemate');
      persistComputerGame(game, '1/2-1/2', 'Stalemate', usedMoves);
      return true;
    }
    if (game.isInsufficientMaterial() || game.isThreefoldRepetition() || game.isDraw()) {
      setCompStatus('finished');
      setCompResult('1/2-1/2');
      setCompReason('Draw rule');
      persistComputerGame(game, '1/2-1/2', 'Draw rule', usedMoves);
      return true;
    }
    return false;
  };

  const triggerEngineMove = (fen: string) => {
    const worker = workerRef.current;
    if (!worker) return;
    const lvl = BOT_LEVELS[botLevelIdx];
    setCompThinking(true);
    worker.postMessage(`setoption name Skill Level value ${lvl.skill}`);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${lvl.depth} movetime ${lvl.movetime}`);
  };

  const startNewComputerGame = (tcOverride?: TimeControlConfig) => {
    const tc = tcOverride || effectiveTimeControl;
    const assignedSide: 'w' | 'b' =
      playerColorPref === 'random'
        ? Math.random() < 0.5
          ? 'w'
          : 'b'
        : playerColorPref;
    const fresh = new Chess();
    setHumanSide(assignedSide);
    setFlipped(assignedSide === 'b');
    setCompGame(fresh);
    setCompMoves([]);
    setCompLastMove(null);
    setCompStatus('active');
    setCompResult(null);
    setCompReason(null);
    setCompWhiteMs(tc.initialSec * 1000);
    setCompBlackMs(tc.initialSec * 1000);
    setCompLastTickAt(Date.now());
    if (assignedSide === 'b') {
      setTimeout(() => triggerEngineMove(fresh.fen()), 250);
    }
  };

  // Computer mode clock tick
  useEffect(() => {
    if (tab !== 'computer' || compStatus !== 'active' || compMoves.length < 2) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const prev = compLastTickAt || now;
      const dt = now - prev;
      setCompLastTickAt(now);
      if (compGame.turn() === 'w') {
        setCompWhiteMs((ms) => {
          const next = Math.max(0, ms - dt);
          if (next <= 0) {
            setCompStatus('finished');
            setCompResult('0-1');
            setCompReason('Timeout on clock');
          }
          return next;
        });
      } else {
        setCompBlackMs((ms) => {
          const next = Math.max(0, ms - dt);
          if (next <= 0) {
            setCompStatus('finished');
            setCompResult('1-0');
            setCompReason('Timeout on clock');
          }
          return next;
        });
      }
    }, 250);
    return () => clearInterval(timer);
  }, [tab, compStatus, compMoves.length, compGame, compLastTickAt]);

  const handleComputerHumanMove = (move: { from: string; to: string; promotion?: string }) => {
    if (compStatus !== 'active' || compThinking) return false;
    if (compGame.turn() !== humanSide) return false;

    const next = new Chess(compGame.fen());
    try {
      const res = next.move(move);
      if (!res) return false;
      const incMs = effectiveTimeControl.incrementSec * 1000;
      if (compMoves.length >= 2 && incMs > 0) {
        if (humanSide === 'w') setCompWhiteMs((m) => m + incMs);
        else setCompBlackMs((m) => m + incMs);
      }

      const updatedMoves = [...compMoves, res.san];
      setCompGame(next);
      setCompMoves(updatedMoves);
      setCompLastMove({ from: res.from, to: res.to });
      setCompLastTickAt(Date.now());

      if (next.inCheck()) chessAudio.check();
      else if (res.captured) chessAudio.capture();
      else chessAudio.move();

      const ended = checkComputerGameEnd(next, updatedMoves);
      if (!ended) {
        setTimeout(() => triggerEngineMove(next.fen()), 180);
      }
      return true;
    } catch {
      return false;
    }
  };

  // -------------------- MULTIPLAYER SYNC & PERSISTENCE --------------------
  useEffect(() => {
    if (!activeRoom) return;
    setMpWhiteMs(activeRoom.whiteTimeMs);
    setMpBlackMs(activeRoom.blackTimeMs);

    // Sound on remote moves
    if (activeRoom.moves.length > 0 && activeRoom.status === 'active') {
      chessAudio.move();
    }

    // Persist finished multiplayer game & Glicko-2 updates once per room
    if (
      activeRoom.status === 'finished' &&
      activeRoom.result &&
      isApproved &&
      member &&
      !savedRoomsRef.current.has(activeRoom.roomCode)
    ) {
      savedRoomsRef.current.add(activeRoom.roomCode);
      const isWhite = activeRoom.white?.uid === member.uid;
      const isBlack = activeRoom.black?.uid === member.uid;
      if (isWhite || isBlack) {
        (async () => {
          try {
            // Host writes the shared /games document once to prevent duplicate game rows
            if (isWhite && activeRoom.white && activeRoom.black) {
              await setDoc(doc(db, 'games', activeRoom.roomCode), {
                whiteUid: activeRoom.white.uid,
                blackUid: activeRoom.black.uid,
                participants: [activeRoom.white.uid, activeRoom.black.uid],
                whiteName: activeRoom.white.displayName,
                blackName: activeRoom.black.displayName,
                mode: activeRoom.visibility === 'private' ? 'private' : 'multiplayer',
                timeControl: activeRoom.timeControl.label,
                result: activeRoom.result,
                reason: activeRoom.reason || 'Completed',
                pgn: activeRoom.pgn,
                finalFen: activeRoom.fen,
                movesCount: activeRoom.moves.length,
                createdAt: serverTimestamp(),
              });
            }

            // Update own Glicko-2 rating & stats
            const won =
              (activeRoom.result === '1-0' && isWhite) ||
              (activeRoom.result === '0-1' && isBlack);
            const drew = activeRoom.result === '1/2-1/2';
            const deltaObj = isWhite ? activeRoom.ratingDeltas?.white : activeRoom.ratingDeltas?.black;
            const cat = activeRoom.timeControl.category;

            const patch: Record<string, unknown> = {
              gamesPlayed: (member.gamesPlayed || 0) + 1,
              wins: (member.wins || 0) + (won ? 1 : 0),
              losses: (member.losses || 0) + (!won && !drew ? 1 : 0),
              draws: (member.draws || 0) + (drew ? 1 : 0),
              xp: (member.xp || 0) + (won ? 40 : drew ? 20 : 12),
            };

            if (activeRoom.rated && deltaObj) {
              patch.elo = deltaObj.newRating;
              patch.ratingRd = deltaObj.newRd;
              patch.ratingVol = deltaObj.newVol;
              if (cat === 'blitz' || cat === 'bullet') patch.blitzElo = deltaObj.newRating;
              else if (cat === 'rapid') patch.rapidElo = deltaObj.newRating;
              else if (cat === 'classical') patch.classicalElo = deltaObj.newRating;
            }
            await updateProgress(patch);
          } catch {
            // ignore errors if doc already written
          }
        })();
      }
    }
  }, [activeRoom, isApproved, member]);

  // Smooth client interpolation of active multiplayer clock
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'active' || activeRoom.moves.length < 2) return;
    const chess = new Chess(activeRoom.fen);
    const turn = chess.turn();
    const timer = window.setInterval(() => {
      if (turn === 'w') setMpWhiteMs((v) => Math.max(0, v - 250));
      else setMpBlackMs((v) => Math.max(0, v - 250));
    }, 250);
    return () => clearInterval(timer);
  }, [activeRoom]);

  // Load Match History
  const loadMatchHistory = async () => {
    if (!isApproved || !member) return;
    setHistoryLoading(true);
    try {
      const q = query(
        collection(db, 'games'),
        where('participants', 'array-contains', member.uid)
      );
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as GameRecord))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setMatchHistory(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'games');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'history' && isApproved && member) {
      loadMatchHistory();
    }
  }, [tab, isApproved, member?.uid]);

  // Derived active multiplayer chess state
  const mpSide: 'w' | 'b' | null = useMemo(() => {
    if (!activeRoom || !member) return null;
    if (activeRoom.white?.uid === member.uid) return 'w';
    if (activeRoom.black?.uid === member.uid) return 'b';
    return null;
  }, [activeRoom, member]);

  const mpOrientation: 'w' | 'b' = useMemo(() => {
    const base = mpSide || 'w';
    if (!flipped) return base;
    return base === 'w' ? 'b' : 'w';
  }, [mpSide, flipped]);

  const compOrientation: 'w' | 'b' = useMemo(() => {
    const base = humanSide;
    if (!flipped) return base;
    return base === 'w' ? 'b' : 'w';
  }, [humanSide, flipped]);

  const toggleAudio = () => {
    chessAudio.muted = !muted;
    setMuted(chessAudio.muted);
  };

  const renderMovePairs = (movesList: string[]) => {
    const pairs: { num: number; w: string; b?: string }[] = [];
    for (let i = 0; i < movesList.length; i += 2) {
      pairs.push({ num: i / 2 + 1, w: movesList[i], b: movesList[i + 1] });
    }
    return pairs;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Play Header & Mode Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#86664D]">
            Live 2D &amp; 3D Chess Matches
          </p>
          <h1 className="font-display text-3xl font-bold text-[#263C32] mt-0.5">
            Play Chess Arena
          </h1>
          <p className="text-sm text-[#585D55]">
            Switch seamlessly between 2D &amp; 3D boards mid-game without losing your position.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#FAF8F3] border border-[#D9D2C3] rounded-2xl p-1 flex flex-wrap items-center gap-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setTab('computer')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'computer' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <Cpu className="w-4 h-4" /> vs Computer
            </button>
            <button
              type="button"
              onClick={() => setTab('multiplayer')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'multiplayer' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <Users className="w-4 h-4" /> Club Multiplayer
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'history' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <History className="w-4 h-4" /> Match History
            </button>
          </div>

          {/* 2D / 3D Switcher */}
          <div className="bg-[#FAF8F3] border border-[#D9D2C3] rounded-2xl p-1 flex items-center gap-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setBoardView('2d')}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                boardView === '2d' ? 'bg-[#C6A56B] text-[#1A2B23]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> 2D
            </button>
            <button
              type="button"
              onClick={() => setBoardView('3d')}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                boardView === '3d' ? 'bg-[#C6A56B] text-[#1A2B23]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D
            </button>
          </div>
        </div>
      </div>

      {/* VS COMPUTER ARENA */}
      {tab === 'computer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Board Column */}
          <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-4 sm:p-6 space-y-4">
            {/* Top Opponent Bar */}
            <div className="flex items-center justify-between gap-3 bg-[#EAE5D9]/65 px-4 py-2.5 rounded-2xl border border-[#D9D2C3]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#1A2B23] text-[#C6A56B] flex items-center justify-center shrink-0">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display font-bold text-sm text-[#263C32]">
                    Stockfish 19 · {BOT_LEVELS[botLevelIdx].label}
                  </p>
                  <p className="text-xs text-[#585D55]">
                    {compThinking ? 'Calculating reply...' : humanSide === 'w' ? 'Playing Black' : 'Playing White'}
                  </p>
                </div>
              </div>
              <div
                className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-base tabular-nums ${
                  compGame.turn() !== humanSide && compStatus === 'active'
                    ? 'bg-[#263C32] text-[#F5F2EA]'
                    : 'bg-[#FAF8F3] border border-[#D9D2C3] text-[#263C32]'
                }`}
              >
                {formatClock(compOrientation === 'w' ? compBlackMs : compWhiteMs)}
              </div>
            </div>

            {/* Active 2D or 3D Board */}
            {boardView === '2d' ? (
              <Board2D
                fen={compGame.fen()}
                orientation={compOrientation}
                interactive={compStatus === 'active' && !compThinking}
                allowedColor={humanSide}
                lastMove={compLastMove}
                boardTheme={boardTheme}
                onMove={handleComputerHumanMove}
              />
            ) : (
              <Board3D
                fen={compGame.fen()}
                orientation={compOrientation}
                interactive={compStatus === 'active' && !compThinking}
                allowedColor={humanSide}
                lastMove={compLastMove}
                onMove={handleComputerHumanMove}
              />
            )}

            {/* Bottom Player Bar */}
            <div className="flex items-center justify-between gap-3 bg-[#EAE5D9]/65 px-4 py-2.5 rounded-2xl border border-[#D9D2C3]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#C6A56B] text-[#1A2B23] font-display font-bold flex items-center justify-center text-sm shrink-0">
                  {(member?.displayName || 'You')[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-display font-bold text-sm text-[#263C32]">
                    {member?.displayName || 'Club Challenger'}
                  </p>
                  <p className="text-xs text-[#585D55]">
                    {humanSide === 'w' ? 'Playing White' : 'Playing Black'} · {effectiveTimeControl.label}
                  </p>
                </div>
              </div>
              <div
                className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-base tabular-nums ${
                  compGame.turn() === humanSide && compStatus === 'active'
                    ? 'bg-[#263C32] text-[#F5F2EA]'
                    : 'bg-[#FAF8F3] border border-[#D9D2C3] text-[#263C32]'
                }`}
              >
                {formatClock(compOrientation === 'w' ? compWhiteMs : compBlackMs)}
              </div>
            </div>

            {/* Result Banner */}
            {compStatus === 'finished' && (
              <div className="rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-[#263C32] text-lg">
                    Game Over: {compResult} ({compReason})
                  </p>
                  <p className="text-xs text-[#585D55]">
                    Review the final position with AI Coach or start a fresh rematch.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAnalyzeFen(compGame.fen())}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold hover:bg-[#1A2B23]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#C6A56B]" /> Analyze in AI Coach
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewComputerGame()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A56B] text-[#1A2B23] text-xs font-bold hover:bg-[#D1B37D]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> New Game
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Controls & Moves Column */}
          <div className="lg:col-span-5 space-y-5">
            {/* Setup Controls */}
            <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-[#263C32]">
                  Engine &amp; Time Settings
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    title="Flip Board"
                    className="p-2 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32]"
                  >
                    <FlipVertical2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudio}
                    title={muted ? 'Unmute Audio' : 'Mute Audio'}
                    className="p-2 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32]"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#585D55] uppercase tracking-wider mb-1.5">
                  Stockfish Difficulty
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {BOT_LEVELS.map((lvl, idx) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setBotLevelIdx(idx)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                        botLevelIdx === idx
                          ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                          : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#585D55] uppercase tracking-wider mb-1.5">
                  Play As
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['w', 'random', 'b'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setPlayerColorPref(side)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                        playerColorPref === side
                          ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                          : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                      }`}
                    >
                      {side === 'w' ? 'White' : side === 'b' ? 'Black' : 'Random'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#585D55] uppercase tracking-wider mb-1.5">
                  Time Control
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_PRESETS.map((tc) => (
                    <button
                      key={tc.label}
                      type="button"
                      onClick={() => {
                        setIsCustomTc(false);
                        setSelectedTc(tc);
                      }}
                      className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                        !isCustomTc && selectedTc.label === tc.label
                          ? 'bg-[#86664D] text-[#F5F2EA] border-[#86664D]'
                          : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                      }`}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomTc((c) => !c)}
                  className={`mt-2 w-full py-1.5 rounded-xl text-xs font-bold border ${
                    isCustomTc
                      ? 'bg-[#86664D] text-[#F5F2EA] border-[#86664D]'
                      : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3]'
                  }`}
                >
                  Custom Time (Initial / Increment / Delay)
                </button>
                {isCustomTc && (
                  <div className="mt-2 grid grid-cols-3 gap-2 bg-[#EAE5D9]/65 p-2.5 rounded-xl border border-[#D9D2C3]">
                    <div>
                      <label className="block text-[10px] font-semibold text-[#585D55]">Min</label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={customMin}
                        onChange={(e) => setCustomMin(Number(e.target.value) || 1)}
                        className="w-full px-2 py-1 rounded-lg border border-[#D9D2C3] text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#585D55]">Inc (s)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={customInc}
                        onChange={(e) => setCustomInc(Number(e.target.value) || 0)}
                        className="w-full px-2 py-1 rounded-lg border border-[#D9D2C3] text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#585D55]">Delay (s)</label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={customDelay}
                        onChange={(e) => setCustomDelay(Number(e.target.value) || 0)}
                        className="w-full px-2 py-1 rounded-lg border border-[#D9D2C3] text-xs bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {boardView === '2d' && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-bold text-[#585D55]">2D Board Theme</span>
                  <div className="flex items-center gap-1.5">
                    {(['walnut', 'emerald', 'cobalt'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBoardTheme(t)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border ${
                          boardTheme === t
                            ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                            : 'bg-[#F5F2EA] text-[#585D55] border-[#D9D2C3]'
                        }`}
                      >
                        {t === 'emerald' ? 'Forest' : t === 'cobalt' ? 'Slate' : 'Walnut'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startNewComputerGame()}
                  className="btn-tactile flex-1 py-2.5 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] font-display font-bold text-sm shadow-[0_3px_0_#86664D]"
                >
                  Start / Restart Match
                </button>
                {compStatus === 'active' && compMoves.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const winner = humanSide === 'w' ? '0-1' : '1-0';
                      setCompStatus('finished');
                      setCompResult(winner);
                      setCompReason('Resignation');
                      persistComputerGame(compGame, winner, 'Resignation', compMoves);
                    }}
                    className="px-4 py-2.5 rounded-2xl bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-xs inline-flex items-center gap-1"
                  >
                    <Flag className="w-3.5 h-3.5" /> Resign
                  </button>
                )}
              </div>
            </div>

            {/* Moves Notation Card */}
            <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-sm text-[#263C32]">Move List</h3>
                <button
                  type="button"
                  onClick={() => onAnalyzeFen(compGame.fen())}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#86664D] hover:text-[#263C32] hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Analyze Current Board
                </button>
              </div>
              {compMoves.length === 0 ? (
                <p className="text-xs text-[#585D55] py-4 text-center">
                  Make your first move on the board to begin recording algebraic notation.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto grid grid-cols-1 divide-y divide-[#D9D2C3]/60 text-xs font-mono">
                  {renderMovePairs(compMoves).map((pair) => (
                    <div key={pair.num} className="grid grid-cols-12 py-1.5 px-2 tabular-nums">
                      <span className="col-span-2 text-[#585D55]">{pair.num}.</span>
                      <span className="col-span-5 font-semibold text-[#263C32]">{pair.w}</span>
                      <span className="col-span-5 font-semibold text-[#86664D]">{pair.b || ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CLUB MULTIPLAYER & PRIVATE ROOMS */}
      {tab === 'multiplayer' && (
        <div>
          {!isApproved ? (
            <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-8 text-center max-w-xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EAE5D9] text-[#263C32] flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#263C32]">
                Approved Club Membership Required
              </h2>
              <p className="text-sm text-[#585D55] leading-relaxed">
                Live multiplayer matches, private student rooms, and Glicko-2 rated games are reserved for verified IBA Public School Sukkur Chess Club members. Visitors can play Stockfish 19 unlimitedly in the <strong>vs Computer</strong> tab!
              </p>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="btn-tactile px-6 py-3 rounded-2xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] font-display font-bold text-sm shadow-[0_3px_0_#13201A]"
              >
                Sign In / Check Membership Status
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {wsError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center justify-between">
                  <span>{wsError}</span>
                  <button
                    type="button"
                    onClick={clearWsError}
                    className="text-xs font-bold underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Active Room Match View */}
              {activeRoom ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-4 sm:p-6 space-y-4">
                    {/* Room Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#263C32] text-[#F5F2EA] px-4 py-3 rounded-2xl">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#C6A56B]">
                          Room {activeRoom.roomCode} · {activeRoom.timeControl.label} · {activeRoom.rated ? 'Rated' : 'Casual'}
                        </p>
                        <p className="font-display font-bold text-sm">
                          {activeRoom.status === 'waiting'
                            ? 'Waiting for opponent to join...'
                            : activeRoom.status === 'active'
                            ? 'Live Match in Progress'
                            : `Finished: ${activeRoom.result} (${activeRoom.reason})`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(activeRoom.roomCode);
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1A2B23] hover:bg-[#13201A] text-xs font-bold border border-[#9EAA91]/30"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-[#C6A56B]" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedCode ? 'Copied' : activeRoom.roomCode}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFlipped((f) => !f)}
                          className="p-1.5 rounded-xl bg-[#1A2B23] hover:bg-[#13201A]"
                          title="Flip Board"
                        >
                          <FlipVertical2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const topPlayer = mpOrientation === 'w' ? activeRoom.black : activeRoom.white;
                      const topTime = mpOrientation === 'w' ? mpBlackMs : mpWhiteMs;
                      const bottomPlayer = mpOrientation === 'w' ? activeRoom.white : activeRoom.black;
                      const bottomTime = mpOrientation === 'w' ? mpWhiteMs : mpBlackMs;
                      const liveTurn = new Chess(activeRoom.fen).turn();
                      const topIsTurn =
                        activeRoom.status === 'active' &&
                        ((mpOrientation === 'w' && liveTurn === 'b') || (mpOrientation === 'b' && liveTurn === 'w'));
                      const bottomIsTurn =
                        activeRoom.status === 'active' &&
                        ((mpOrientation === 'w' && liveTurn === 'w') || (mpOrientation === 'b' && liveTurn === 'b'));

                      return (
                        <>
                          <div className="flex items-center justify-between bg-[#EAE5D9]/65 px-4 py-2.5 rounded-2xl border border-[#D9D2C3]">
                            <div>
                              <p className="font-display font-bold text-sm text-[#263C32]">
                                {topPlayer ? `${topPlayer.displayName} (${Math.round(topPlayer.elo)})` : 'Waiting for student...'}
                              </p>
                              <p className="text-xs text-[#585D55]">
                                {topPlayer ? topPlayer.grade : 'Share room code to invite'}
                              </p>
                            </div>
                            <span
                              className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-base tabular-nums ${
                                topIsTurn ? 'bg-[#263C32] text-[#F5F2EA]' : 'bg-[#FAF8F3] border border-[#D9D2C3] text-[#263C32]'
                              }`}
                            >
                              {formatClock(topTime)}
                            </span>
                          </div>

                          {boardView === '2d' ? (
                            <Board2D
                              fen={activeRoom.fen}
                              orientation={mpOrientation}
                              interactive={activeRoom.status === 'active' && Boolean(mpSide)}
                              allowedColor={mpSide || 'both'}
                              lastMove={activeRoom.lastMove}
                              boardTheme={boardTheme}
                              onMove={(move) => {
                                sendWs({
                                  type: 'make_move',
                                  roomCode: activeRoom.roomCode,
                                  ...move,
                                });
                                return true;
                              }}
                            />
                          ) : (
                            <Board3D
                              fen={activeRoom.fen}
                              orientation={mpOrientation}
                              interactive={activeRoom.status === 'active' && Boolean(mpSide)}
                              allowedColor={mpSide || 'both'}
                              lastMove={activeRoom.lastMove}
                              onMove={(move) => {
                                sendWs({
                                  type: 'make_move',
                                  roomCode: activeRoom.roomCode,
                                  ...move,
                                });
                                return true;
                              }}
                            />
                          )}

                          <div className="flex items-center justify-between bg-[#EAE5D9]/65 px-4 py-2.5 rounded-2xl border border-[#D9D2C3]">
                            <div>
                              <p className="font-display font-bold text-sm text-[#263C32]">
                                {bottomPlayer ? `${bottomPlayer.displayName} (${Math.round(bottomPlayer.elo)})` : 'Waiting...'}
                              </p>
                              <p className="text-xs text-[#585D55]">{bottomPlayer?.grade || ''}</p>
                            </div>
                            <span
                              className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-base tabular-nums ${
                                bottomIsTurn ? 'bg-[#263C32] text-[#F5F2EA]' : 'bg-[#FAF8F3] border border-[#D9D2C3] text-[#263C32]'
                              }`}
                            >
                              {formatClock(bottomTime)}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Live Controls & Moves */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5 space-y-4">
                      <h3 className="font-display font-bold text-lg text-[#263C32]">Match Controls</h3>

                      {activeRoom.status === 'active' &&
                        activeRoom.drawOfferedBy &&
                        mpSide &&
                        activeRoom.drawOfferedBy !== mpSide && (
                          <div className="p-3.5 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] space-y-2">
                            <p className="text-xs font-bold text-[#263C32]">
                              Your opponent offered a draw.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => sendWs({ type: 'accept_draw', roomCode: activeRoom.roomCode })}
                                className="flex-1 py-1.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
                              >
                                Accept Draw
                              </button>
                              <button
                                type="button"
                                onClick={() => sendWs({ type: 'decline_draw', roomCode: activeRoom.roomCode })}
                                className="flex-1 py-1.5 rounded-xl bg-white border border-[#D9D2C3] text-[#292D29] text-xs font-bold"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        )}

                      {activeRoom.status === 'active' && mpSide && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'offer_draw', roomCode: activeRoom.roomCode })}
                            disabled={activeRoom.drawOfferedBy === mpSide}
                            className="py-2.5 px-3 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] disabled:opacity-50 text-[#263C32] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <Handshake className="w-4 h-4" />
                            {activeRoom.drawOfferedBy === mpSide ? 'Draw Offered' : 'Offer Draw'}
                          </button>
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'resign', roomCode: activeRoom.roomCode })}
                            className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <Flag className="w-4 h-4" /> Resign
                          </button>
                        </div>
                      )}

                      {activeRoom.status === 'finished' && (
                        <div className="space-y-3">
                          <div className="p-4 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]">
                            <p className="font-display font-bold text-[#263C32]">
                              Result: {activeRoom.result} · {activeRoom.reason}
                            </p>
                            {activeRoom.ratingDeltas && mpSide && (
                              <p className="text-xs text-[#86664D] mt-1 font-semibold tabular-nums">
                                Glicko-2 Rating Change:{' '}
                                {mpSide === 'w'
                                  ? `${activeRoom.ratingDeltas.white?.newRating} (${
                                      (activeRoom.ratingDeltas.white?.delta || 0) >= 0 ? '+' : ''
                                    }${activeRoom.ratingDeltas.white?.delta})`
                                  : `${activeRoom.ratingDeltas.black?.newRating} (${
                                      (activeRoom.ratingDeltas.black?.delta || 0) >= 0 ? '+' : ''
                                    }${activeRoom.ratingDeltas.black?.delta})`}
                              </p>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => sendWs({ type: 'request_rematch', roomCode: activeRoom.roomCode })}
                              className="py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold hover:bg-[#1A2B23]"
                            >
                              {activeRoom.rematchRequestedBy.includes(member?.uid || '')
                                ? 'Waiting Rematch...'
                                : 'Rematch'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onAnalyzeFen(activeRoom.fen)}
                              className="py-2.5 rounded-xl bg-[#C6A56B] text-[#1A2B23] text-xs font-bold hover:bg-[#D1B37D]"
                            >
                              AI Coach Review
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveRoom(null)}
                        className="w-full py-2 rounded-xl border border-[#D9D2C3] text-xs font-semibold text-[#585D55] hover:bg-[#EAE5D9]"
                      >
                        Back to Club Lobby
                      </button>
                    </div>

                    {/* Live Moves */}
                    <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5">
                      <h3 className="font-display font-bold text-sm text-[#263C32] mb-3">
                        Game Notation
                      </h3>
                      {activeRoom.moves.length === 0 ? (
                        <p className="text-xs text-[#585D55]">Moves appear here live as both players play.</p>
                      ) : (
                        <div className="max-h-56 overflow-y-auto divide-y divide-[#D9D2C3]/60 text-xs font-mono">
                          {renderMovePairs(activeRoom.moves).map((pair) => (
                            <div key={pair.num} className="grid grid-cols-12 py-1.5 px-2 tabular-nums">
                              <span className="col-span-2 text-[#585D55]">{pair.num}.</span>
                              <span className="col-span-5 font-semibold text-[#263C32]">{pair.w}</span>
                              <span className="col-span-5 font-semibold text-[#86664D]">{pair.b || ''}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* Multiplayer Lobby */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Create or Join Room */}
                  <div className="lg:col-span-5 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display font-bold text-xl text-[#263C32]">
                        Create Match Room
                      </h2>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-xl ${
                          wsConnected ? 'bg-[#EAE5D9] text-[#263C32]' : 'bg-[#EAE5D9] text-[#86664D]'
                        }`}
                      >
                        {wsConnected ? 'Lobby Connected' : 'Connecting...'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#585D55] uppercase mb-1.5">
                        Time Control
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {TIME_PRESETS.map((tc) => (
                          <button
                            key={tc.label}
                            type="button"
                            onClick={() => {
                              setIsCustomTc(false);
                              setSelectedTc(tc);
                            }}
                            className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border ${
                              !isCustomTc && selectedTc.label === tc.label
                                ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                                : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3]'
                            }`}
                          >
                            {tc.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#585D55] uppercase mb-1">
                          Room Visibility
                        </label>
                        <select
                          value={roomVisibility}
                          onChange={(e) => setRoomVisibility(e.target.value as 'open' | 'private')}
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs font-semibold bg-white"
                        >
                          <option value="open">Open Club Lobby</option>
                          <option value="private">Private Room Code</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#585D55] uppercase mb-1">
                          Match Scoring
                        </label>
                        <select
                          value={roomRated ? 'rated' : 'casual'}
                          onChange={(e) => setRoomRated(e.target.value === 'rated')}
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs font-semibold bg-white"
                        >
                          <option value="rated">Rated (Glicko-2)</option>
                          <option value="casual">Casual Friendly</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!wsConnected}
                      onClick={() =>
                        sendWs({
                          type: 'create_room',
                          visibility: roomVisibility,
                          rated: roomRated,
                          timeControl: effectiveTimeControl,
                          preferredColor: 'random',
                        })
                      }
                      className="btn-tactile w-full py-3 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] disabled:opacity-50 text-[#1A2B23] font-display font-bold text-sm shadow-[0_3px_0_#86664D]"
                    >
                      Create {roomVisibility === 'private' ? 'Private Room' : 'Open Challenge'}
                    </button>

                    <div className="border-t border-[#D9D2C3] pt-4 space-y-2">
                      <label className="block text-xs font-bold text-[#585D55] uppercase">
                        Join Private Room by Code
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="e.g. IBA-7X9K"
                          className="flex-1 px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm font-mono uppercase"
                        />
                        <button
                          type="button"
                          disabled={!wsConnected || !joinCode.trim()}
                          onClick={() => sendWs({ type: 'join_room', roomCode: joinCode.trim() })}
                          className="px-4 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold hover:bg-[#1A2B23] disabled:opacity-50"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Open Rooms & Online Club Students */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6">
                      <h3 className="font-display font-bold text-lg text-[#263C32] mb-3 flex items-center gap-2">
                        <Swords className="w-5 h-5 text-[#86664D]" />
                        Open Club Challenges
                      </h3>
                      {openRooms.length === 0 ? (
                        <div className="rounded-2xl bg-[#EAE5D9]/55 border border-[#D9D2C3] p-6 text-center text-xs text-[#585D55]">
                          No open challenges right now. Create one on the left or challenge an online classmate below!
                        </div>
                      ) : (
                        <div className="divide-y divide-[#D9D2C3]/60">
                          {openRooms.map((rm) => (
                            <div key={rm.roomCode} className="py-3 flex items-center justify-between gap-3">
                              <div>
                                <p className="font-semibold text-sm text-[#263C32]">
                                  {rm.hostName} <span className="text-[#86664D] font-mono">({Math.round(rm.hostElo)})</span>
                                </p>
                                <p className="text-xs text-[#585D55]">
                                  {rm.timeControl.label} · {rm.rated ? 'Rated' : 'Casual'} · Code {rm.roomCode}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => sendWs({ type: 'join_room', roomCode: rm.roomCode })}
                                className="px-4 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold hover:bg-[#1A2B23]"
                              >
                                Accept Match
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6">
                      <h3 className="font-display font-bold text-lg text-[#263C32] mb-3 flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-[#86664D]" />
                        Online Club Students ({onlinePlayers.length})
                      </h3>
                      {onlinePlayers.filter((p) => p.uid !== member?.uid).length === 0 ? (
                        <p className="text-xs text-[#585D55] bg-[#EAE5D9]/55 rounded-2xl p-5 text-center border border-[#D9D2C3]">
                          Other approved club students currently online will appear here for instant 1-click challenges (no rating limits!).
                        </p>
                      ) : (
                        <div className="divide-y divide-[#D9D2C3]/60">
                          {onlinePlayers
                            .filter((p) => p.uid !== member?.uid)
                            .map((player) => (
                              <div key={player.uid} className="py-3 flex items-center justify-between gap-3">
                                <div>
                                  <p className="font-semibold text-sm text-[#263C32]">
                                    {player.displayName}{' '}
                                    <span className="text-xs font-mono text-[#86664D]">({Math.round(player.elo)})</span>
                                  </p>
                                  <p className="text-xs text-[#585D55]">{player.grade} · Online now</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendWs({
                                      type: 'challenge_friend',
                                      targetUid: player.uid,
                                      timeControl: effectiveTimeControl,
                                      rated: roomRated,
                                    })
                                  }
                                  className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] text-xs font-bold"
                                >
                                  Challenge
                                </button>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MATCH HISTORY */}
      {tab === 'history' && (
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#263C32]">
                Your Recorded Club Matches
              </h2>
              <p className="text-xs text-[#585D55]">
                Review results or send any final position straight to the AI Chess Coach.
              </p>
            </div>
            {isApproved && (
              <button
                type="button"
                onClick={loadMatchHistory}
                className="px-3.5 py-2 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-xs font-bold text-[#263C32]"
              >
                Refresh
              </button>
            )}
          </div>

          {!isApproved ? (
            <div className="p-8 text-center text-sm text-[#585D55]">
              Sign in with an approved club account to save and browse your match archive.
            </div>
          ) : historyLoading ? (
            <div className="p-8 text-center text-sm text-[#585D55]">Loading match archive...</div>
          ) : matchHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#585D55] bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3]">
              No completed matches recorded yet. Finish a match vs Stockfish or a classmate to log it here!
            </div>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60">
              {matchHistory.map((g) => (
                <div key={g.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-sm text-[#263C32]">
                      {g.whiteName} vs {g.blackName} ·{' '}
                      <span className="text-[#86664D] font-mono">{g.result}</span>
                    </p>
                    <p className="text-xs text-[#585D55] mt-0.5">
                      {g.reason} · {g.timeControl} · {g.movesCount} plies · {g.mode.toUpperCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAnalyzeFen(g.finalFen)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32] text-xs font-bold self-start sm:self-auto"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#86664D]" /> Analyze in AI Coach
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
