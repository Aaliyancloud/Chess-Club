import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { motion } from 'motion/react';
import {
  Puzzle,
  Lightbulb,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Flame,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { VERIFIED_PUZZLES, ChessPuzzle } from '../data/puzzles';
import { Board2D } from '../components/chess/Board2D';
import { useAuth } from '../context/AuthContext';
import { chessAudio } from '../utils/chessAudio';

interface PuzzlesPageProps {
  onAnalyzeFen: (fen: string) => void;
}

export const PuzzlesPage: React.FC<PuzzlesPageProps> = ({ onAnalyzeFen }) => {
  const { member, isApproved, updateProgress } = useAuth();

  const [categoryFilter, setCategoryFilter] = useState<'all' | 'mate1' | 'mate2' | 'mate3' | 'tactic'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [activePuzzle, setActivePuzzle] = useState<ChessPuzzle>(VERIFIED_PUZZLES[0]);

  const [fen, setFen] = useState(VERIFIED_PUZZLES[0].fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const filteredPuzzles = useMemo(() => {
    return VERIFIED_PUZZLES.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [categoryFilter, difficultyFilter]);

  const selectPuzzle = (puzzle: ChessPuzzle) => {
    setActivePuzzle(puzzle);
    setFen(puzzle.fen);
    setStepIdx(0);
    setLastMove(null);
    setStatus('playing');
    setShowHint(false);
    setShowSolution(false);
  };

  const handlePuzzleMove = (move: { from: string; to: string; promotion?: string }) => {
    if (status === 'solved') return false;
    const expectedUci = activePuzzle.solutionUci[stepIdx];
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;

    const game = new Chess(fen);
    let moveResult;
    try {
      moveResult = game.move(move);
    } catch {
      return false;
    }
    if (!moveResult) return false;

    if (playedUci !== expectedUci) {
      chessAudio.error();
      setStatus('wrong');
      return false;
    }

    setFen(game.fen());
    setLastMove({ from: moveResult.from, to: moveResult.to });
    setStatus('playing');

    const nextIdx = stepIdx + 1;
    if (nextIdx >= activePuzzle.solutionUci.length) {
      setStatus('solved');
      setShowSolution(true);
      chessAudio.success();

      if (!solvedIds.includes(activePuzzle.id)) {
        setSolvedIds((prev) => [...prev, activePuzzle.id]);
        if (isApproved && member) {
          void updateProgress({
            puzzlesSolved: (member.puzzlesSolved || 0) + 1,
            puzzleStreak: (member.puzzleStreak || 0) + 1,
            xp: (member.xp || 0) + activePuzzle.xpReward,
          });
        }
      }
      return true;
    }

    chessAudio.move();
    setStepIdx(nextIdx);
    const replyUci = activePuzzle.solutionUci[nextIdx];
    setTimeout(() => {
      const replyGame = new Chess(game.fen());
      try {
        const replyMove = replyGame.move({
          from: replyUci.slice(0, 2),
          to: replyUci.slice(2, 4),
          promotion: replyUci.length > 4 ? replyUci[4] : undefined,
        });
        if (replyMove) {
          setFen(replyGame.fen());
          setLastMove({ from: replyMove.from, to: replyMove.to });
          setStepIdx(nextIdx + 1);
          chessAudio.move();
        }
      } catch {
        // ignore
      }
    }, 360);

    return true;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#86664D]">
            Daily Challenge · Tactical Practice
          </p>
          <h1 className="font-display text-3xl font-bold text-[#263C32] mt-0.5">
            Daily Puzzle &amp; Mate Trainer
          </h1>
          <p className="text-sm text-[#585D55]">
            Spot checkmates in 1, 2, or 3 moves plus forks, pins, skewers, and discovered checks.
          </p>
        </div>

        <div className="bg-[#FAF8F3] border border-[#D9D2C3] rounded-2xl px-4 py-2.5 flex items-center gap-4 shadow-2xs tabular-nums self-start md:self-auto">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#86664D]">
            <Flame className="w-4 h-4 text-[#C6A56B]" />
            <span>Streak: {member?.puzzleStreak ?? solvedIds.length}</span>
          </div>
          <span className="text-[#D9D2C3]">·</span>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#263C32]">
            <Trophy className="w-4 h-4 text-[#C6A56B]" />
            <span>Solved: {member?.puzzlesSolved ?? solvedIds.length}</span>
          </div>
        </div>
      </div>

      {/* Main Puzzle Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Puzzle Board */}
        <div className="lg:col-span-6 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#86664D]">
                {activePuzzle.id === 'puz-daily-featured' ? 'Featured Daily Puzzle' : activePuzzle.theme}
              </p>
              <h2 className="font-display text-xl font-bold text-[#263C32]">
                {activePuzzle.title}
              </h2>
            </div>
            <span className="text-xs font-mono font-bold capitalize text-[#263C32] tabular-nums shrink-0">
              {activePuzzle.difficulty} · +{activePuzzle.xpReward} XP
            </span>
          </div>

          <Board2D
            fen={fen}
            lastMove={lastMove}
            interactive={status !== 'solved'}
            allowedColor="w"
            boardTheme="emerald"
            onMove={handlePuzzleMove}
          />

          {/* Status Feedback */}
          {status === 'wrong' && (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: [0, -5, 5, -3, 0] }}
              transition={{ duration: 0.3 }}
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2"
            >
              <XCircle className="w-4 h-4 shrink-0" />
              Not the sharpest move! Try looking for checks or forcing captures.
            </motion.div>
          )}

          {status === 'solved' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 rounded-2xl bg-[#263C32] text-[#F5F2EA] space-y-1.5"
            >
              <p className="font-display font-bold text-sm flex items-center gap-2 text-[#C6A56B]">
                <CheckCircle2 className="w-5 h-5" />
                Puzzle Solved (+{activePuzzle.xpReward} XP)
              </p>
              <p className="text-xs text-[#EAE5D9] leading-relaxed">{activePuzzle.explanation}</p>
            </motion.div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32] text-xs font-bold border border-[#D9D2C3]"
            >
              <Lightbulb className="w-4 h-4 text-[#86664D]" /> {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F2EA] hover:bg-[#EAE5D9] text-[#292D29] text-xs font-bold border border-[#D9D2C3]"
            >
              {showSolution ? 'Hide Explanation' : 'Reveal Explanation'}
            </button>
            <button
              type="button"
              onClick={() => selectPuzzle(activePuzzle)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F2EA] hover:bg-[#EAE5D9] text-[#292D29] text-xs font-bold border border-[#D9D2C3]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry
            </button>
            <button
              type="button"
              onClick={() => onAnalyzeFen(fen)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] text-xs font-bold sm:ml-auto"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C6A56B]" /> Ask AI Coach
            </button>
          </div>

          {showHint && (
            <div className="p-3.5 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]/60 text-xs text-[#263C32] font-medium">
              <strong>Hint:</strong> {activePuzzle.hint}
            </div>
          )}

          {showSolution && status !== 'solved' && (
            <div className="p-3.5 rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3] text-xs text-[#292D29]">
              <strong>Solution Idea:</strong> {activePuzzle.explanation}
            </div>
          )}
        </div>

        {/* Practice Puzzle Library & Filters */}
        <div className="lg:col-span-6 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-[#86664D]" />
              Practice Puzzle Library
            </h2>
            <span className="text-xs font-mono font-semibold text-[#585D55] tabular-nums">
              {filteredPuzzles.length} puzzles
            </span>
          </div>

          {/* Filters */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'all', label: 'All Themes' },
                { id: 'mate1', label: 'Mate in 1' },
                { id: 'mate2', label: 'Mate in 2' },
                { id: 'mate3', label: 'Mate in 3' },
                { id: 'tactic', label: 'Tactics' },
              ] as const).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    categoryFilter === cat.id
                      ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                      : 'bg-[#F5F2EA] text-[#585D55] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold capitalize border transition-colors ${
                    difficultyFilter === diff
                      ? 'bg-[#C6A56B] text-[#1A2B23] border-[#C6A56B]'
                      : 'bg-[#FAF8F3] text-[#585D55] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                  }`}
                >
                  {diff === 'all' ? 'All Levels' : diff}
                </button>
              ))}
            </div>
          </div>

          {/* Puzzle Cards */}
          <div className="divide-y divide-[#D9D2C3]/60 max-h-[540px] overflow-y-auto pr-1">
            {filteredPuzzles.map((p) => {
              const isSelected = activePuzzle.id === p.id;
              const isSolved = solvedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPuzzle(p)}
                  className={`w-full text-left py-3.5 px-3 rounded-2xl transition-colors flex items-center justify-between gap-3 ${
                    isSelected ? 'bg-[#EAE5D9]' : 'hover:bg-[#EAE5D9]/45'
                  }`}
                >
                  <div>
                    <p className="font-display font-bold text-sm text-[#263C32]">
                      {p.title}
                    </p>
                    <p className="text-xs text-[#585D55] mt-0.5">
                      {p.theme} · <span className="capitalize">{p.difficulty}</span> · +{p.xpReward} XP
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSolved && <CheckCircle2 className="w-5 h-5 text-[#263C32]" />}
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-bold ${
                        isSelected
                          ? 'bg-[#263C32] text-[#F5F2EA]'
                          : 'bg-[#F5F2EA] text-[#292D29] border border-[#D9D2C3]'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Solve'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
