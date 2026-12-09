import React, { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { motion, useScroll, useSpring, AnimatePresence } from 'motion/react';
import {
  Swords,
  GraduationCap,
  Puzzle,
  Trophy,
  Sparkles,
  ArrowRight,
  Award,
  ShieldCheck,
  Users,
  Calendar,
  Flame,
  Box,
  Grid,
  RotateCcw,
} from 'lucide-react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { MemberPublicProfile, TournamentRecord, AnnouncementRecord } from '../types/club';
import { Board2D } from '../components/chess/Board2D';
import { HeroArena3D } from '../components/home/HeroArena3D';
import { HorizontalPawnStory } from '../components/home/HorizontalPawnStory';
import { PieceMasteryShowcase } from '../components/home/PieceMasteryShowcase';
import { VERIFIED_PUZZLES } from '../data/puzzles';
import { ACADEMY_LESSONS } from '../data/lessons';
import { NavSection } from '../components/Navbar';
import { chessAudio } from '../utils/chessAudio';

interface HomePageProps {
  onNavigate: (section: NavSection, payload?: { fen?: string }) => void;
  onOpenAuthModal: () => void;
}

const LEADERSHIP = [
  {
    name: 'Aaliyan Awan',
    role: 'President',
    monogramBg: 'bg-[#263C32] text-[#C6A56B]',
    initial: 'AA',
    note: 'Leads club vision, rated tournaments, and student chess growth.',
  },
  {
    name: 'Agha Bilal Khan',
    role: 'Vice President',
    monogramBg: 'bg-[#86664D] text-[#F5F2EA]',
    initial: 'AB',
    note: 'Coordinates inter-class competitions and evening match pairings.',
  },
  {
    name: 'Sir Faheem',
    role: 'Faculty Advisor',
    monogramBg: 'bg-[#C6A56B] text-[#1A2B23]',
    initial: 'SF',
    note: 'Faculty mentor guiding sportsmanship and academic balance.',
  },
  {
    name: 'Sir Imran',
    role: 'Faculty Advisor',
    monogramBg: 'bg-[#3B5949] text-[#F5F2EA]',
    initial: 'SI',
    note: 'Supports school coordination and evening club activities.',
  },
];

const HERO_HEADLINE_WORDS = ['Master', 'Every', 'Square', 'at', 'IBA', 'Sukkur'];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenAuthModal }) => {
  const [heroChess, setHeroChess] = useState(() => new Chess());
  const [heroLastMove, setHeroLastMove] = useState<{ from: string; to: string } | null>(null);
  const [heroMode, setHeroMode] = useState<'3d' | 'play2d'>('3d');
  const [heroScrollPct, setHeroScrollPct] = useState(0);

  const [topPlayers, setTopPlayers] = useState<MemberPublicProfile[]>([]);
  const [upcomingTournament, setUpcomingTournament] = useState<TournamentRecord | null>(null);
  const [latestAnnouncement, setLatestAnnouncement] = useState<AnnouncementRecord | null>(null);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: pageScroll } = useScroll();
  const smoothScrollRail = useSpring(pageScroll, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });

  useEffect(() => {
    return heroScrollProgress.on('change', (latest) => {
      setHeroScrollPct(latest);
    });
  }, [heroScrollProgress]);

  const featuredPuzzle = VERIFIED_PUZZLES[0];

  useEffect(() => {
    const loadPreviews = async () => {
      try {
        const qMembers = query(
          collection(db, 'members'),
          where('status', '==', 'approved'),
          orderBy('elo', 'desc'),
          limit(5)
        );
        const mSnap = await getDocs(qMembers);
        setTopPlayers(mSnap.docs.map((d) => d.data() as MemberPublicProfile));
      } catch {
        // Public or index warm-up fallback
      }

      try {
        const qTourn = query(
          collection(db, 'tournaments'),
          where('status', 'in', ['upcoming', 'active']),
          limit(1)
        );
        const tSnap = await getDocs(qTourn);
        if (!tSnap.empty) {
          setUpcomingTournament({ id: tSnap.docs[0].id, ...tSnap.docs[0].data() } as TournamentRecord);
        }
      } catch {
        // ignore if empty
      }

      try {
        const qAnn = query(
          collection(db, 'announcements'),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const aSnap = await getDocs(qAnn);
        if (!aSnap.empty) {
          setLatestAnnouncement({ id: aSnap.docs[0].id, ...aSnap.docs[0].data() } as AnnouncementRecord);
        }
      } catch {
        // ignore if empty
      }
    };
    loadPreviews();
  }, []);

  const handleHeroMove = (move: { from: string; to: string; promotion?: string }) => {
    const next = new Chess(heroChess.fen());
    try {
      const res = next.move(move);
      if (!res) return false;
      setHeroChess(next);
      setHeroLastMove({ from: res.from, to: res.to });
      if (res.captured) chessAudio.capture();
      else chessAudio.move();
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div className="relative space-y-16 pb-20">
      {/* Subtle Top Reading Progress Rail */}
      <motion.div
        style={{ scaleX: smoothScrollRail }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-[#C6A56B] origin-left z-50 pointer-events-none"
      />

      {/* Official School Banner */}
      <section className="bg-[#FAF8F3] border-b border-[#D9D2C3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <img
            src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
            alt="IBA Public School Sukkur Official Banner"
            className="h-11 sm:h-13 w-auto object-contain"
          />
          <div className="text-center sm:text-right">
            <p className="font-display font-bold text-sm sm:text-base text-[#263C32]">
              IBA Public School Sukkur · Evening Chess Club
            </p>
            <p className="text-xs font-semibold text-[#86664D] tracking-wide">
              Learn · Play · Improve · Compete
            </p>
          </div>
        </div>
      </section>

      {/* Cinematic 3D Opening Hero */}
      <section ref={heroSectionRef} className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-[2rem] overflow-hidden bg-[#1A2B23] text-[#F5F2EA] shadow-xl border border-[#263C32] min-h-[540px] lg:min-h-[600px] flex items-center">
          {/* Atmospheric 3D Stage on Right / Backdrop */}
          <div className="absolute inset-0 lg:left-[32%] pointer-events-none lg:pointer-events-auto">
            <HeroArena3D scrollProgress={heroScrollPct} />
            <div
              className="hidden lg:block absolute inset-y-0 left-0 w-44 pointer-events-none"
              style={{
                background: 'linear-gradient(90deg, #1A2B23 0%, rgba(26,43,35,0.65) 55%, rgba(26,43,35,0) 100%)',
              }}
            />
            <div
              className="lg:hidden absolute inset-0 pointer-events-none"
              style={{
                background: 'linear-gradient(180deg, rgba(26,43,35,0.88) 0%, rgba(26,43,35,0.72) 55%, rgba(26,43,35,0.94) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 lg:p-14 items-end lg:items-center">
            {/* Editorial Narrative & Mascot */}
            <div className="lg:col-span-7 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="flex items-center gap-4"
              >
                <div className="relative shrink-0">
                  <img
                    src="/assets/images/mascot_knight_hero_1796832136812.jpg"
                    alt="Sir Kora the Chess Knight Mascot"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#C6A56B] shadow-lg"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A56B]">
                    Official Student Chess Community · Est. Sukkur
                  </p>
                  <p className="text-xs sm:text-sm text-[#EAE5D9]/90 mt-1 max-w-md leading-relaxed">
                    Guided by <strong className="text-[#F5F2EA]">Sir Kora</strong> — from opening principles to tournament trophies.
                  </p>
                </div>
              </motion.div>

              {/* Split-Word Editorial Display Reveal */}
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.03] text-[#F5F2EA]">
                {HERO_HEADLINE_WORDS.map((word, idx) => (
                  <motion.span
                    key={word}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.45,
                      delay: 0.08 + idx * 0.055,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`inline-block mr-[0.26em] ${
                      word === 'IBA' || word === 'Sukkur' ? 'text-[#C6A56B] italic font-semibold' : ''
                    }`}
                  >
                    {word}
                  </motion.span>
                ))}
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.35 }}
                className="text-base sm:text-lg text-[#EAE5D9]/90 max-w-xl leading-relaxed"
              >
                Explore a handcrafted 24-unit Chess Academy, challenge classmates across live 2D &amp; 3D walnut boards, solve daily checkmates, and train with Stockfish 19 &amp; Gemini AI Coaching.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.44 }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('play')}
                  className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] font-display font-bold text-base shadow-[0_4px_0_#86664D]"
                >
                  <Swords className="w-5 h-5" />
                  Play Chess
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#F5F2EA] hover:bg-[#EAE5D9] text-[#263C32] font-display font-bold text-base shadow-[0_4px_0_#9EAA91]"
                >
                  <GraduationCap className="w-5 h-5" />
                  Start Learning
                </button>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#263C32]/75 hover:bg-[#263C32] text-[#F5F2EA] font-semibold text-sm border border-[#9EAA91]/35 transition-colors"
                >
                  Join Club Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            </div>

            {/* Right Interactive Stage Switcher: Cinematic 3D or Live Practice Board */}
            <div className="lg:col-span-5 flex flex-col items-end justify-end gap-3">
              {/* Toggle Pill inside Hero Corner */}
              <div className="inline-flex items-center gap-1 bg-[#1A2B23]/85 backdrop-blur-md border border-[#9EAA91]/30 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setHeroMode('3d')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    heroMode === '3d'
                      ? 'bg-[#C6A56B] text-[#1A2B23]'
                      : 'text-[#EAE5D9] hover:text-white'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" /> 3D Showcase
                </button>
                <button
                  type="button"
                  onClick={() => setHeroMode('play2d')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    heroMode === 'play2d'
                      ? 'bg-[#C6A56B] text-[#1A2B23]'
                      : 'text-[#EAE5D9] hover:text-white'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" /> Practice Opening
                </button>
              </div>

              <AnimatePresence mode="wait">
                {heroMode === '3d' ? (
                  <motion.div
                    key="hero-caption"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    className="w-full max-w-sm bg-[#1A2B23]/75 backdrop-blur-md border border-[#C6A56B]/30 rounded-2xl p-4 text-left space-y-1.5 mt-28 lg:mt-48"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
                      Evening Gambit · Interactive 3D
                    </p>
                    <p className="font-display font-bold text-base text-[#F5F2EA]">
                      Lit Staunton Maple &amp; Walnut Stage
                    </p>
                    <p className="text-xs text-[#EAE5D9]/80 leading-relaxed">
                      Move your cursor to pan the camera light, or switch to{' '}
                      <button
                        type="button"
                        onClick={() => setHeroMode('play2d')}
                        className="underline font-semibold text-[#C6A56B] hover:text-[#F5F2EA]"
                      >
                        Practice Opening
                      </button>{' '}
                      to test moves live.
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="hero-board"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    className="w-full max-w-[390px] bg-[#FAF8F3] rounded-3xl p-4 shadow-2xl border border-[#D9D2C3] text-[#292D29]"
                  >
                    <div className="flex items-center justify-between mb-2 px-1">
                      <div>
                        <p className="font-display font-bold text-sm text-[#263C32]">
                          Try a Live Opening Move
                        </p>
                        <p className="text-[11px] text-[#585D55]">
                          {heroChess.turn() === 'w' ? 'White' : 'Black'} to move
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroChess(new Chess());
                          setHeroLastMove(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#263C32] hover:bg-[#EAE5D9] px-2.5 py-1 rounded-lg"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset
                      </button>
                    </div>
                    <Board2D
                      fen={heroChess.fen()}
                      lastMove={heroLastMove}
                      boardTheme="walnut"
                      onMove={handleHeroMove}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Live Club Announcement Strip if any */}
      {latestAnnouncement && (
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="max-w-7xl mx-auto px-4 sm:px-6"
        >
          <div className="rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#86664D]">
                Club Bulletin · {latestAnnouncement.category.replace('_', ' ')}
              </p>
              <p className="font-display font-bold text-[#263C32] text-base mt-0.5">
                {latestAnnouncement.title}
              </p>
              <p className="text-sm text-[#585D55]">{latestAnnouncement.body}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaderboards')}
              className="btn-tactile shrink-0 px-4 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] font-bold text-xs hover:bg-[#1A2B23]"
            >
              View Bulletin
            </button>
          </div>
        </motion.section>
      )}

      {/* Cinematic Horizontal Scroll Pawn Journey Storytelling */}
      <HorizontalPawnStory onNavigate={(sec) => onNavigate(sec)} />

      {/* Three Interactive Discovery Cards: Daily Puzzle + Academy Path + AI Coach */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Puzzle Preview */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between mb-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-[#86664D]">
                <Puzzle className="w-3.5 h-3.5 text-[#C6A56B]" /> Daily Checkmate
              </span>
              <span className="font-mono text-[#263C32] tabular-nums">+{featuredPuzzle.xpReward} XP</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#263C32]">
              {featuredPuzzle.title}
            </h2>
            <p className="text-sm text-[#585D55] mt-1 mb-4">
              {featuredPuzzle.theme} · White to move and deliver mate.
            </p>
            <div className="max-w-[250px] mx-auto pointer-events-none">
              <Board2D fen={featuredPuzzle.fen} interactive={false} boardTheme="walnut" onMove={() => false} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="btn-tactile mt-5 w-full py-3 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] font-display font-bold text-sm shadow-[0_3px_0_#86664D]"
          >
            Solve Today’s Puzzle
          </button>
        </motion.div>

        {/* Academy Learning Journey Preview */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="relative h-44 overflow-hidden bg-[#263C32]">
              <img
                src="/assets/images/academy_adventure_banner_1796832138336.jpg"
                alt="Chess Academy Learning Path"
                className="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="p-6">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#263C32] mb-2">
                <GraduationCap className="w-3.5 h-3.5 text-[#86664D]" /> 24 Interactive Units
              </p>
              <h2 className="font-display text-xl font-bold text-[#263C32]">
                Structured Chess Academy
              </h2>
              <p className="text-sm text-[#585D55] mt-1.5 leading-relaxed">
                Progress through Beginner ({ACADEMY_LESSONS.filter((l) => l.level === 'Beginner').length} units), Intermediate (8 units), and Advanced (6 units), plus 7 Opening Guides &amp; 4 Master Classes.
              </p>
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="btn-tactile w-full py-3 rounded-2xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] font-display font-bold text-sm shadow-[0_3px_0_#13201A]"
            >
              Explore Learning Path
            </button>
          </div>
        </motion.div>

        {/* AI Chess Coach Card */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4, delay: 0.16 }}
          className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="bg-[#263C32] p-6 flex items-center gap-4 text-[#F5F2EA]">
              <img
                src="/assets/images/coach_ai_owl_knight_1796832139074.jpg"
                alt="AI Chess Coach"
                className="w-18 h-18 rounded-2xl object-cover border-2 border-[#C6A56B] shrink-0"
              />
              <div>
                <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#C6A56B]">
                  <Sparkles className="w-3.5 h-3.5" /> Stockfish 19 · Gemini
                </p>
                <h2 className="font-display text-xl font-bold mt-1">
                  AI Chess Coach
                </h2>
              </div>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm text-[#585D55] leading-relaxed">
                Paste any FEN or review positions right after your club games. Stockfish 19 computes exact lines while Gemini translates ideas into friendly student tips.
              </p>
              <ul className="text-xs text-[#292D29] space-y-2">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#263C32] shrink-0" /> Verified evaluation bar &amp; top 3 moves
                </li>
                <li className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#86664D] shrink-0" /> Tailored for Beginner, Intermediate, or Advanced players
                </li>
              </ul>
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('coach')}
              className="btn-tactile w-full py-3 rounded-2xl bg-[#86664D] hover:bg-[#72553F] text-[#F5F2EA] font-display font-bold text-sm shadow-[0_3px_0_#594230]"
            >
              Ask AI Chess Coach
            </button>
          </div>
        </motion.div>
      </section>

      {/* Complete 6-Piece 3D Learning Studio & 7-Stage Pawn Journey */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <PieceMasteryShowcase />
      </div>

      {/* Tournaments & Live Leaderboard Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tournament Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="lg:col-span-6 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="relative h-48 bg-[#1A2B23]">
              <img
                src="/assets/images/tournament_trophy_banner_1796832140359.jpg"
                alt="School Chess Championship Trophy"
                className="w-full h-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B23] via-[#1A2B23]/40 to-transparent flex items-end p-6">
                <div className="text-[#F5F2EA]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
                    School Championships
                  </p>
                  <h2 className="font-display text-2xl font-bold mt-0.5">
                    {upcomingTournament ? upcomingTournament.title : 'Swiss, Knockout & Class vs Class'}
                  </h2>
                </div>
              </div>
            </div>
            <div className="p-6">
              {upcomingTournament ? (
                <div className="space-y-2 text-sm text-[#585D55]">
                  <p className="flex items-center gap-2 font-semibold text-[#263C32]">
                    <Calendar className="w-4 h-4 text-[#86664D]" />
                    {upcomingTournament.startDate} to {upcomingTournament.endDate} · {upcomingTournament.roundsCount} Rounds
                  </p>
                  <p>
                    Format: <strong className="capitalize text-[#292D29]">{upcomingTournament.format.replace('_', ' ')}</strong> · Time Control:{' '}
                    <strong className="text-[#292D29]">{upcomingTournament.timeControlLabel}</strong> · Venue: {upcomingTournament.venue}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[#585D55] leading-relaxed">
                  Compete across 1-day, 2-day, 3-day, and custom tournament schedules—from Class vs Class cups to rated Swiss evenings at IBA Public School Sukkur.
                </p>
              )}
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('tournaments')}
              className="btn-tactile w-full py-3 rounded-2xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] font-display font-bold text-sm"
            >
              View Tournaments &amp; Brackets
            </button>
          </div>
        </motion.div>

        {/* Club Leaderboard Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ delay: 0.08 }}
          className="lg:col-span-6 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#263C32] flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#C6A56B]" />
                  Top Ranked Club Students
                </h2>
                <p className="text-xs text-[#585D55]">
                  Live Glicko-2 standings from approved members
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('leaderboards')}
                className="text-xs font-bold text-[#86664D] hover:text-[#263C32] hover:underline"
              >
                Full Rankings
              </button>
            </div>

            {topPlayers.length === 0 ? (
              <div className="rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3] p-6 text-center space-y-2">
                <Users className="w-8 h-8 text-[#86664D] mx-auto" />
                <p className="font-display font-bold text-[#263C32] text-sm">
                  Season Standings Ready
                </p>
                <p className="text-xs text-[#585D55]">
                  Approved club students appear here automatically as they join and play rated club matches.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#D9D2C3]/60">
                {topPlayers.map((p, idx) => (
                  <div key={p.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-xl font-display font-bold text-xs flex items-center justify-center tabular-nums ${
                          idx === 0
                            ? 'bg-[#C6A56B] text-[#1A2B23]'
                            : idx === 1
                            ? 'bg-[#EAE5D9] text-[#263C32]'
                            : idx === 2
                            ? 'bg-[#86664D]/20 text-[#86664D]'
                            : 'bg-[#F5F2EA] text-[#585D55]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-sm text-[#263C32]">{p.displayName}</p>
                        <p className="text-xs text-[#585D55]">
                          {p.grade} · {p.xp} XP
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-mono font-bold text-sm text-[#263C32]">{Math.round(p.elo)}</p>
                      {p.gamesPlayed < 8 && (
                        <p className="text-[10px] font-semibold text-[#86664D]">Provisional</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('leaderboards')}
            className="mt-5 w-full py-3 rounded-2xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32] font-display font-bold text-sm transition-colors border border-[#D9D2C3]"
          >
            Inspect All Leaderboards
          </button>
        </motion.div>
      </section>

      {/* Club Leadership & Official Approval Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#86664D]">
            School Leadership &amp; Faculty Guidance
          </p>
          <h2 className="font-display text-3xl font-bold text-[#263C32] mt-1">
            Club Leadership &amp; Advisors
          </h2>
          <p className="text-sm text-[#585D55] mt-1.5">
            Guided by dedicated student leaders and faculty mentors at IBA Public School Sukkur.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {LEADERSHIP.map((leader, idx) => (
            <motion.div
              key={leader.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-6 shadow-xs hover:shadow-md transition-shadow text-center"
            >
              <div
                className={`w-16 h-16 rounded-2xl ${leader.monogramBg} font-display font-bold text-xl flex items-center justify-center mx-auto mb-4 shadow-sm`}
              >
                {leader.initial}
              </div>
              <h3 className="font-display font-bold text-lg text-[#263C32]">{leader.name}</h3>
              <p className="text-xs font-bold text-[#86664D] uppercase tracking-wider mt-0.5">
                {leader.role}
              </p>
              <p className="text-xs text-[#585D55] mt-2.5 leading-relaxed">{leader.note}</p>
            </motion.div>
          ))}
        </div>

        {/* Official Approval Credit */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="rounded-3xl bg-[#263C32] text-[#F5F2EA] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md border border-[#1A2B23]"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#C6A56B] text-[#1A2B23] flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
                Official School Authorization
              </p>
              <p className="font-display text-lg sm:text-xl font-bold">
                Approved by: Muhammad Arab, Coordinator
              </p>
            </div>
          </div>
          <p className="text-xs text-[#EAE5D9]/80 text-center sm:text-right">
            IBA Public School Sukkur · Official Student Chess Portal
          </p>
        </motion.div>
      </section>
    </div>
  );
};
