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
      <div className="bg-[#263C32] text-[#F5F2EA] rounded-3xl p-6 sm:p-8 shadow-md flex flex-col md:flex-row items-center gap-6 border border-[#1A2B23]">
        <img
          src="/assets/images/coach_ai_owl_knight_1796832139074.jpg"
          alt="AI Chess Coach"
          className="w-20 h-20 rounded-2xl object-cover border-2 border-[#C6A56B] shrink-0"
        />
        <div className="flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
            Verified Stockfish 19 Engine · Gemini Reasoning
          </p>
          <h1 className="font-display text-3xl font-bold mt-0.5">
            AI Chess Coach
          </h1>
          <p className="text-sm text-[#EAE5D9] mt-1">
            Play moves directly on the board or load any FEN. Stockfish 19 calculates exact evaluations and top 3 variations first, and Gemini explains them clearly at your skill level.
          </p>
        </div>
      </div>

      {geminiConfigured === false && (
        <div className="rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] p-4 text-xs text-[#263C32] flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-[#86664D] shrink-0" />
          <div>
            <p className="font-bold">Gemini API Key Not Configured in Server Secrets</p>
            <p className="mt-0.5 text-[#585D55]">
              Stockfish 19 engine evaluations and top 3 variations still run live below. Set <code className="font-mono bg-[#FAF8F3] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> in AI Studio Secrets to enable natural-language coaching summaries.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Position Board + Eval Bar */}
        <div className="lg:col-span-6 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-[#263C32]">
              Analysis Board
            </h2>
            <button
              type="button"
              onClick={() => {
                const fresh = new Chess().fen();
                setFen(fresh);
                setFenInput(fresh);
                setResult(null);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-xs font-bold text-[#263C32]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Start Pos
            </button>
          </div>

          <div className="flex items-stretch gap-3">
            {/* Engine Evaluation Bar */}
            <div
              className="w-5 rounded-full bg-[#1A2B23] overflow-hidden flex flex-col justify-end border border-[#D9D2C3] shrink-0"
              title="White vs Black advantage"
            >
              <div
                className="w-full bg-[#FAF6EE] transition-all duration-300"
                style={{ height: `${evalBarPercent}%` }}
              />
            </div>

            <div className="flex-1">
              <Board2D
                fen={fen}
                interactive={true}
                boardTheme="walnut"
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
            <p className="text-xs font-bold text-[#585D55] uppercase tracking-wider mb-1.5">
              Quick Study Positions
            </p>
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
                  className="px-3 py-1.5 rounded-xl bg-[#F5F2EA] hover:bg-[#EAE5D9] border border-[#D9D2C3] text-xs font-semibold text-[#263C32]"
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
              className="flex-1 px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleLoadFen}
              className="px-3.5 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold hover:bg-[#1A2B23]"
            >
              Load FEN
            </button>
          </div>
        </div>

        {/* Coach Prompt & Engine Output */}
        <div className="lg:col-span-6 space-y-5">
          <form onSubmit={handleAnalyze} className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[#263C32]">
                Ask Your Coach
              </h2>
              <div className="flex items-center gap-1 bg-[#EAE5D9] p-1 rounded-xl">
                {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSkillLevel(lvl)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors ${
                      skillLevel === lvl
                        ? 'bg-[#263C32] text-[#F5F2EA]'
                        : 'text-[#585D55] hover:text-[#263C32]'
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
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#D9D2C3] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#263C32]"
            />

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-3 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] disabled:opacity-60 text-[#1A2B23] font-display font-bold text-sm shadow-[0_3px_0_#86664D] inline-flex items-center justify-center gap-2"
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
              <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base text-[#263C32] flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#86664D]" />
                    Stockfish 19 (Depth {result.engineAnalysis.depth})
                  </h3>
                  <span className="font-mono font-bold text-sm text-[#263C32] bg-[#EAE5D9] px-3 py-1 rounded-xl tabular-nums">
                    {result.engineAnalysis.evaluationLabel}
                  </span>
                </div>

                {result.engineAnalysis.bestMoveSan && (
                  <p className="text-xs font-semibold text-[#263C32] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#86664D]" />
                    Top Engine Move: <strong className="font-mono text-sm">{result.engineAnalysis.bestMoveSan}</strong>
                  </p>
                )}

                <div className="divide-y divide-[#D9D2C3]/60">
                  {result.engineAnalysis.lines.map((line) => (
                    <div key={line.multipv} className="py-2 text-xs flex items-start justify-between gap-3">
                      <div className="font-mono text-[#292D29]">
                        <span className="font-bold text-[#263C32] mr-2">#{line.multipv} {line.bestMoveSan}</span>
                        <span className="text-[#585D55]">{line.pvSan.slice(1, 7).join(' ')}</span>
                      </div>
                      <span className="font-mono font-bold text-[#86664D] shrink-0 tabular-nums">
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
                <div className="bg-[#FAF8F3] rounded-3xl border border-[#C6A56B] shadow-sm p-6 space-y-3">
                  <h3 className="font-display font-bold text-base text-[#263C32] flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-[#C6A56B]" />
                    AI Coach Explanation ({skillLevel})
                  </h3>
                  <div className="text-sm text-[#292D29] leading-relaxed whitespace-pre-line">
                    {result.explanation}
                  </div>
                </div>
              ) : (
                result.setupMessage && (
                  <div className="p-4 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] text-xs text-[#263C32]">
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
