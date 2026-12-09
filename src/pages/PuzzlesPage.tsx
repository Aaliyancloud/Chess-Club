import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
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

    // Verify legal move first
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

    // Correct player move!
    setFen(game.fen());
    setLastMove({ from: moveResult.from, to: moveResult.to });
    setStatus('playing');

    const nextIdx = stepIdx + 1;
    if (nextIdx >= activePuzzle.solutionUci.length) {
      // Completed full puzzle!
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

    // Auto-play forced opponent reply after brief natural pause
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
          <p className="text-xs font-bold uppercase tracking-wider text-amber-600">
            Daily Challenge & Tactical Practice
          </p>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            Daily Puzzle & Mate Trainer
          </h1>
          <p className="text-sm text-slate-600">
            Spot checkmates in 1, 2, or 3 moves plus forks, pins, skewers, and discovered checks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 flex items-center gap-4 shadow-2xs tabular-nums">
            <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600">
              <Flame className="w-4 h-4 fill-orange-500" />
              <span>Streak: {member?.puzzleStreak ?? solvedIds.length}</span>
            </div>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
              <Trophy className="w-4 h-4" />
              <span>Solved: {member?.puzzlesSolved ?? solvedIds.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Puzzle Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Puzzle Board */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-amber-600">
                {activePuzzle.id === 'puz-daily-featured' ? 'Featured Daily Puzzle' : activePuzzle.theme}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {activePuzzle.title}
              </h2>
            </div>
            <span className="text-xs font-bold capitalize px-3 py-1 rounded-xl bg-slate-100 text-slate-700">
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
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              Not the sharpest move! Try looking for checks or forcing captures.
            </div>
          )}

          {status === 'solved' && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 space-y-1.5">
              <p className="font-display font-bold text-sm flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Puzzle Solved! (+{activePuzzle.xpReward} XP)
              </p>
              <p className="text-xs leading-relaxed">{activePuzzle.explanation}</p>
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold"
            >
              <Lightbulb className="w-4 h-4" /> {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              {showSolution ? 'Hide Solution' : 'Reveal Explanation'}
            </button>
            <button
              type="button"
              onClick={() => selectPuzzle(activePuzzle)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry
            </button>
            <button
              type="button"
              onClick={() => onAnalyzeFen(fen)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold ml-auto"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask AI Coach
            </button>
          </div>

          {showHint && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 font-medium">
              <strong>Hint:</strong> {activePuzzle.hint}
            </div>
          )}

          {showSolution && status !== 'solved' && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-950">
              <strong>Solution Idea:</strong> {activePuzzle.explanation}
            </div>
          )}
        </div>

        {/* Practice Puzzle Library & Filters */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-blue-600" />
              Practice Puzzle Library
            </h2>
            <span className="text-xs font-semibold text-slate-500">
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    categoryFilter === cat.id
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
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
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold capitalize border ${
                    difficultyFilter === diff
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {diff === 'all' ? 'All Levels' : diff}
                </button>
              ))}
            </div>
          </div>

          {/* Puzzle Cards */}
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
            {filteredPuzzles.map((p) => {
              const isSelected = activePuzzle.id === p.id;
              const isSolved = solvedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPuzzle(p)}
                  className={`w-full text-left py-3.5 px-3 rounded-2xl transition-colors flex items-center justify-between gap-3 ${
                    isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900">
                      {p.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.theme} · <span className="capitalize">{p.difficulty}</span> · +{p.xpReward} XP
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSolved && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-bold ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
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
