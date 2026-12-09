import React, { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Sparkles,
  Cpu,
  AlertCircle,
  Send,
  RotateCcw,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import { Board2D } from '../components/chess/Board2D';
import { useAuth } from '../context/AuthContext';
import { chessAudio } from '../utils/chessAudio';

interface EngineLine {
  multipv: number;
  scoreType: 'cp' | 'mate';
  whiteCentipawns: number | null;
  mateIn: number | null;
  bestMoveUci: string;
  bestMoveSan: string;
  pvSan: string[];
}

interface CoachAnalysisResponse {
  configured: boolean;
  setupMessage?: string;
  explanation: string | null;
  engineAnalysis: {
    fen: string;
    turn: 'w' | 'b';
    depth: number;
    isCheck: boolean;
    bestMoveSan: string | null;
    evaluationLabel: string;
    lines: EngineLine[];
  };
  error?: string;
}

const PRESET_POSITIONS = [
  {
    label: 'Italian Game (White to move)',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    question: 'Should White castle or push c3/d4 next?',
  },
  {
    label: 'Fried Liver / Knight Attack',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4',
    question: 'Black is under heavy pressure on f7. How should Black defend accurately?',
  },
  {
    label: 'Philidor Smothered Mate Pattern',
    fen: '5rk1/5Npp/8/8/8/1Q6/8/6K1 w - - 0 1',
    question: 'Is there a forced checkmate for White in this position?',
  },
];

interface AiCoachPageProps {
  initialFen?: string | null;
}

export const AiCoachPage: React.FC<AiCoachPageProps> = ({ initialFen }) => {
  const { getIdToken } = useAuth();

  const [fen, setFen] = useState(initialFen || PRESET_POSITIONS[0].fen);
  const [fenInput, setFenInput] = useState(initialFen || PRESET_POSITIONS[0].fen);
  const [question, setQuestion] = useState('Explain who stands better, the strongest plan, and what key threat to watch.');
  const [skillLevel, setSkillLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CoachAnalysisResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialFen) {
      setFen(initialFen);
      setFenInput(initialFen);
    }
  }, [initialFen]);

  useEffect(() => {
    fetch('/api/coach/status')
      .then((r) => r.json())
      .then((d) => setGeminiConfigured(Boolean(d.geminiConfigured)))
      .catch(() => setGeminiConfigured(null));
  }, []);

  const handleLoadFen = () => {
    setErrorMsg(null);
    try {
      const c = new Chess(fenInput.trim());
      setFen(c.fen());
    } catch {
      setErrorMsg('That FEN string is invalid. Please paste a legal chess FEN position.');
    }
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/coach/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          fen,
          question,
          skillLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'AI Coach request failed.');
      } else {
        setResult(data as CoachAnalysisResponse);
      }
    } catch {
      setErrorMsg('Unable to reach the coaching server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Compute evaluation bar percentage (White advantage 0..100%)
  const evalBarPercent = (() => {
    const line = result?.engineAnalysis?.lines?.[0];
    if (!line) return 50;
    if (line.scoreType === 'mate' && line.mateIn !== null) {
      return line.mateIn > 0 ? 96 : 4;
    }
    const cp = line.whiteCentipawns ?? 0;
    const clamped = Math.max(-700, Math.min(700, cp));
    return Math.round(50 + (clamped / 700) * 46);
  })();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#1E3A8A] to-[#4338CA] text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col md:flex-row items-center gap-6">
        <img
          src="/assets/images/coach_ai_owl_knight_1796832139074.jpg"
          alt="AI Chess Coach"
          className="w-20 h-20 rounded-2xl object-cover border-2 border-amber-300 shrink-0"
        />
        <div className="flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Verified Stockfish 19 Engine + Gemini Reasoning
          </p>
          <h1 className="font-display text-3xl font-extrabold mt-0.5">
            AI Chess Coach
          </h1>
          <p className="text-sm text-blue-100 mt-1">
            Play moves directly on the board or load any FEN. Stockfish 19 calculates exact evaluations and top 3 variations first, and Gemini explains them clearly at your skill level.
          </p>
        </div>
      </div>

      {geminiConfigured === false && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <p className="font-bold">Gemini API Key Not Yet Configured in Environment Secrets</p>
            <p className="mt-0.5">
              Stockfish 19 engine evaluations and top 3 variations still run live below. Set <code className="font-mono bg-amber-100 px-1 rounded">GEMINI_API_KEY</code> in AI Studio Secrets to enable natural-language coaching summaries.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Position Board + Eval Bar */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-slate-900">
              Analysis Board
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const fresh = new Chess().fen();
                  setFen(fresh);
                  setFenInput(fresh);
                  setResult(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Start Pos
              </button>
            </div>
          </div>

          <div className="flex items-stretch gap-3">
            {/* Engine Evaluation Bar */}
            <div className="w-5 rounded-full bg-slate-800 overflow-hidden flex flex-col justify-end border border-slate-300 shrink-0" title="White vs Black advantage">
              <div
                className="w-full bg-white transition-all duration-300"
                style={{ height: `${evalBarPercent}%` }}
              />
            </div>

            <div className="flex-1">
              <Board2D
                fen={fen}
                interactive={true}
                onMove={(m) => {
                  const next = new Chess(fen);
                  try {
                    const res = next.move(m);
                    if (!res) return false;
                    setFen(next.fen());
                    setFenInput(next.fen());
                    chessAudio.move();
                    return true;
                  } catch {
                    return false;
                  }
                }}
              />
            </div>
          </div>

          {/* Preset Positions */}
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Quick Study Positions</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_POSITIONS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setFen(p.fen);
                    setFenInput(p.fen);
                    setQuestion(p.question);
                    setResult(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* FEN Loader */}
          <div className="flex gap-2">
            <input
              type="text"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
              placeholder="Paste any FEN position..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleLoadFen}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Load FEN
            </button>
          </div>
        </div>

        {/* Coach Prompt & Engine Output */}
        <div className="lg:col-span-6 space-y-5">
          <form onSubmit={handleAnalyze} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900">
                Ask Your Coach
              </h2>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSkillLevel(lvl)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                      skillLevel === lvl ? 'bg-blue-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask anything about this position (e.g. Why is this sacrifice good? What is my plan?)"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-display font-bold text-sm shadow-[0_3px_0_#1D4ED8] inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Running Stockfish 19 & Analyzing...' : 'Analyze Position'}
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Engine Results + Gemini Coaching */}
          {result && (
            <div className="space-y-4">
              {/* Stockfish 19 Lines */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-blue-600" />
                    Stockfish 19 Evaluation (Depth {result.engineAnalysis.depth})
                  </h3>
                  <span className="font-mono font-bold text-sm text-blue-700 bg-blue-50 px-3 py-1 rounded-xl tabular-nums">
                    {result.engineAnalysis.evaluationLabel}
                  </span>
                </div>

                {result.engineAnalysis.bestMoveSan && (
                  <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Top Engine Move: <strong className="font-mono text-sm">{result.engineAnalysis.bestMoveSan}</strong>
                  </p>
                )}

                <div className="divide-y divide-slate-100">
                  {result.engineAnalysis.lines.map((line) => (
                    <div key={line.multipv} className="py-2 text-xs flex items-start justify-between gap-3">
                      <div className="font-mono text-slate-800">
                        <span className="font-bold text-blue-700 mr-2">#{line.multipv} {line.bestMoveSan}</span>
                        <span className="text-slate-500">{line.pvSan.slice(1, 7).join(' ')}</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700 shrink-0 tabular-nums">
                        {line.scoreType === 'mate' && line.mateIn !== null
                          ? `#${line.mateIn}`
                          : line.whiteCentipawns !== null
                          ? `${line.whiteCentipawns >= 0 ? '+' : ''}${(line.whiteCentipawns / 100).toFixed(2)}`
                          : '0.00'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gemini Explanation */}
              {result.explanation ? (
                <div className="bg-white rounded-3xl border border-blue-200 shadow-sm p-6 space-y-3">
                  <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    AI Coach Explanation ({skillLevel})
                  </h3>
                  <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {result.explanation}
                  </div>
                </div>
              ) : (
                result.setupMessage && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    {result.setupMessage}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
