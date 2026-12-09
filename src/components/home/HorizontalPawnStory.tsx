import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'motion/react';
import { Play, Pause, ArrowRight, RotateCcw, Sparkles, Swords, GraduationCap, Trophy, Compass } from 'lucide-react';
import { Board2D } from '../chess/Board2D';

interface HorizontalPawnStoryProps {
  onNavigate: (section: 'play' | 'learn' | 'puzzles' | 'tournaments' | 'leaderboards') => void;
}

const CHAPTERS = [
  {
    id: 'ch-1',
    title: 'Chapter 1: The Beginning',
    subtitle: 'The Home Rank & First Step',
    description: 'Every chess battle starts on the 2nd rank. A humble pawn takes its first quiet breath on the board, holding the key to the entire opening structure.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    accentColor: '#263C32',
    bgTone: '#F5F2EA',
    badge: 'The Starting Square',
  },
  {
    id: 'ch-2',
    title: 'Chapter 2: Learning the Path',
    subtitle: 'Center Control & Advances',
    description: 'Marching forward with e2-e4. Pawns claim the center, open diagonals for Bishops and Queens, and establish unbreakable defensive anchors.',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    accentColor: '#86664D',
    bgTone: '#EAE5D9',
    badge: 'Opening Principles',
  },
  {
    id: 'ch-3',
    title: 'Chapter 3: Strategic Tensions',
    subtitle: 'Outposts & En Passant',
    description: 'Encountering rival pieces. Tactical calculation, pawn chains, and the legendary en passant capture reveal the depth of pawn warfare.',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    accentColor: '#C6A56B',
    bgTone: '#FAF8F3',
    badge: 'Tactical Calculation',
  },
  {
    id: 'ch-4',
    title: 'Chapter 4: The Challenge Arena',
    subtitle: 'Puzzles, Openings & Sparring',
    description: 'Testing skill against Stockfish 19 engines and club rivals. Daily checkmates, brilliant sacrifices, and rigorous tactical pattern recognition.',
    fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
    accentColor: '#1A2B23',
    bgTone: '#EAE5D9',
    badge: 'Combat Readiness',
  },
  {
    id: 'ch-5',
    title: 'Chapter 5: The Transformation',
    subtitle: 'The 8th Rank Promotion',
    description: 'The crowning climax of the pawn journey. Reaching the final rank transforms the foot-soldier into a powerful Queen, changing the course of history.',
    fen: '4k3/4P3/8/8/8/8/8/4K3 w - - 0 1',
    accentColor: '#86664D',
    bgTone: '#F5F2EA',
    badge: 'Queen Promotion',
  },
  {
    id: 'ch-6',
    title: 'Chapter 6: IBA Evening Chess Club',
    subtitle: 'Learn · Play · Improve · Compete',
    description: 'Step out of the chessboard into the community. Join Aaliyan Awan, Agha Bilal Khan, Sir Faheem, and Sir Imran for evening matches and rated championships.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    accentColor: '#263C32',
    bgTone: '#FAF8F3',
    badge: 'Join the Club',
  },
];

export const HorizontalPawnStory: React.FC<HorizontalPawnStoryProps> = ({ onNavigate }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPlayingAuto, setIsPlayingAuto] = useState(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  // Transform vertical scroll into horizontal translation (-83.33% for 6 panels)
  const xTransform = useTransform(scrollYProgress, [0, 1], ['0%', '-83.333%']);

  useEffect(() => {
    return scrollYProgress.on('change', (latest) => {
      const idx = Math.min(CHAPTERS.length - 1, Math.floor(latest * CHAPTERS.length));
      setActiveChapterIdx(idx);
    });
  }, [scrollYProgress]);

  // Optional Automatic Journey playback
  useEffect(() => {
    if (isPlayingAuto) {
      autoPlayTimerRef.current = window.setInterval(() => {
        const next = (activeChapterIdx + 1) % CHAPTERS.length;
        if (containerRef.current) {
          const totalHeight = containerRef.current.scrollHeight - window.innerHeight;
          const targetScroll = (next / (CHAPTERS.length - 1)) * totalHeight;
          window.scrollTo({ top: targetScroll, behavior: 'smooth' });
        }
      }, 3800);
    } else {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    }
    return () => {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    };
  }, [isPlayingAuto, activeChapterIdx]);

  return (
    <div ref={containerRef} className="relative h-[600vh] bg-[#F5F2EA]">
      {/* Sticky Viewport Container */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between">
        
        {/* Top Control Bar for Horizontal Story */}
        <div className="px-6 sm:px-12 pt-6 flex items-center justify-between z-20 pointer-events-auto">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#86664D]">
              Interactive Scroll Journey · Chapter {activeChapterIdx + 1} of {CHAPTERS.length}
            </p>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#263C32]">
              {CHAPTERS[activeChapterIdx].title}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlayingAuto((p) => !p)}
              className="btn-tactile inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold shadow-md"
            >
              {isPlayingAuto ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#C6A56B]" /> Pause Journey
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#C6A56B]" /> Play the Journey
                </>
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Track Container */}
        <div className="flex-1 w-full flex items-center overflow-hidden">
          <motion.div
            style={{ x: xTransform }}
            className="flex h-full w-[600%] items-center px-6 sm:px-12 gap-8 sm:gap-16"
          >
            {CHAPTERS.map((ch, idx) => (
              <div
                key={ch.id}
                className="w-screen h-[72vh] max-w-7xl mx-auto rounded-[2.5p_x] rounded-[2.5rem] p-8 sm:p-14 flex flex-col lg:flex-row items-center justify-between gap-10 shadow-xl border border-[#D9D2C3]"
                style={{ backgroundColor: ch.bgTone }}
              >
                {/* Left Story Text */}
                <div className="lg:w-1/2 space-y-6">
                  <div className="inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-widest text-[#FAF8F3] bg-[#263C32]">
                    {ch.badge}
                  </div>
                  <h3 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#263C32] tracking-tight leading-[1.04]">
                    {ch.title}
                  </h3>
                  <p className="font-display font-semibold text-lg text-[#86664D]">
                    {ch.subtitle}
                  </p>
                  <p className="text-base sm:text-lg text-[#585D55] leading-relaxed max-w-xl">
                    {ch.description}
                  </p>

                  {idx === CHAPTERS.length - 1 ? (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('play')}
                        className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#263C32] text-[#F5F2EA] font-display font-bold text-sm shadow-md"
                      >
                        <Swords className="w-4 h-4 text-[#C6A56B]" /> Enter Play Arena
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('learn')}
                        className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#C6A56B] text-[#1A2B23] font-display font-bold text-sm shadow-md"
                      >
                        <GraduationCap className="w-4 h-4" /> Open Academy
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[#86664D] tracking-wide flex items-center gap-2">
                      <span>Scroll down to continue the pawn's journey</span>
                      <ArrowRight className="w-4 h-4 animate-pulse" />
                    </p>
                  )}
                </div>

                {/* Right Interactive Chessboard Chapter Preview */}
                <div className="lg:w-1/2 flex justify-center">
                  <div className="w-full max-w-[440px] bg-[#FAF8F3] rounded-3xl p-6 shadow-2xl border border-[#D9D2C3]">
                    <div className="flex items-center justify-between mb-3 px-1">
                      <span className="font-display font-bold text-sm text-[#263C32]">
                        Position Showcase · Chapter 0{idx + 1}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#86664D]">
                        FEN Active
                      </span>
                    </div>
                    <Board2D
                      fen={ch.fen}
                      interactive={false}
                      boardTheme={idx % 2 === 0 ? 'walnut' : 'emerald'}
                      onMove={() => false}
                    />
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Bottom Progress Bar Indicator */}
        <div className="px-6 sm:px-12 pb-6 flex items-center justify-between z-20">
          <div className="flex items-center gap-2">
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  if (containerRef.current) {
                    const totalHeight = containerRef.current.scrollHeight - window.innerHeight;
                    const targetScroll = (idx / (CHAPTERS.length - 1)) * totalHeight;
                    window.scrollTo({ top: targetScroll, behavior: 'smooth' });
                  }
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === activeChapterIdx ? 'w-12 bg-[#263C32]' : 'w-4 bg-[#D9D2C3] hover:bg-[#86664D]'
                }`}
                aria-label={`Jump to chapter ${idx + 1}`}
              />
            ))}
          </div>

          <p className="text-xs font-semibold text-[#585D55] hidden sm:block">
            Normal vertical scroll drives horizontal chapter reveal
          </p>
        </div>
      </div>
    </div>
  );
};
