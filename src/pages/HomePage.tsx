import React, { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { motion } from 'motion/react';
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
} from 'lucide-react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { MemberPublicProfile, TournamentRecord, AnnouncementRecord } from '../types/club';
import { Board2D } from '../components/chess/Board2D';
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
    accent: 'from-blue-600 to-indigo-700',
    initial: 'AA',
    note: 'Leads club vision, rated tournaments, and student chess growth.',
  },
  {
    name: 'Agha Bilal Khan',
    role: 'Vice President',
    accent: 'from-teal-500 to-emerald-700',
    initial: 'AB',
    note: 'Coordinates inter-class competitions and evening match pairings.',
  },
  {
    name: 'Sir Faheem',
    role: 'Faculty Advisor',
    accent: 'from-amber-500 to-orange-600',
    initial: 'SF',
    note: 'Faculty mentor guiding sportsmanship and academic balance.',
  },
  {
    name: 'Sir Imran',
    role: 'Faculty Advisor',
    accent: 'from-violet-600 to-purple-700',
    initial: 'SI',
    note: 'Supports school coordination and evening club activities.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenAuthModal }) => {
  const [heroChess, setHeroChess] = useState(() => new Chess());
  const [heroLastMove, setHeroLastMove] = useState<{ from: string; to: string } | null>(null);
  const [topPlayers, setTopPlayers] = useState<MemberPublicProfile[]>([]);
  const [upcomingTournament, setUpcomingTournament] = useState<TournamentRecord | null>(null);
  const [latestAnnouncement, setLatestAnnouncement] = useState<AnnouncementRecord | null>(null);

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
    <div className="space-y-12 pb-16">
      {/* Official School Banner */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <img
            src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
            alt="IBA Public School Sukkur Official Banner"
            className="h-12 sm:h-14 w-auto object-contain"
          />
          <div className="text-center sm:text-right">
            <p className="font-display font-bold text-sm sm:text-base text-[#1E3A8A]">
              IBA Public School Sukkur · Evening Chess Club
            </p>
            <p className="text-xs font-semibold text-teal-700 tracking-wide">
              Learn · Play · Improve · Compete
            </p>
          </div>
        </div>
      </section>

      {/* Playful Animated Hero Arena */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-[2rem] overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F766E] text-white shadow-xl border border-blue-900/40">
          <img
            src="/assets/images/hero_chess_universe_1796832138605.jpg"
            alt="Sunlit Chess Arena"
            className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
          />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 lg:p-12 items-center">
            {/* Left Copy & Mascot */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="flex items-center gap-4">
                <img
                  src="/assets/images/mascot_knight_hero_1796832136812.jpg"
                  alt="Sir Kora the Chess Knight Mascot"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl object-cover border-4 border-amber-400 shadow-lg shrink-0"
                />
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                    Official Student Chess Community
                  </p>
                  <p className="text-sm text-blue-100 mt-0.5">
                    Meet <strong className="text-white">Sir Kora</strong> — our club mascot guiding your journey from first moves to tournament trophies.
                  </p>
                </div>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.05]">
                Master Every Move at{' '}
                <span className="text-amber-300">IBA Sukkur’s</span> Chess Universe
              </h1>

              <p className="text-base sm:text-lg text-blue-100 max-w-2xl leading-relaxed">
                Train on an interactive 24-unit Chess Academy, battle classmates in live 2D & 3D arenas, solve daily checkmates, and level up with real Stockfish 19 + Gemini AI coaching.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('play')}
                  className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base shadow-[0_4px_0_#B45309]"
                >
                  <Swords className="w-5 h-5" />
                  Play Chess
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-base shadow-[0_4px_0_#047857]"
                >
                  <GraduationCap className="w-5 h-5" />
                  Start Learning
                </button>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm backdrop-blur-xs border border-white/20 transition-colors"
                >
                  Join Club Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>

            {/* Right Interactive Live Board Preview */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5 bg-white/95 rounded-3xl p-4 shadow-2xl border border-white/40 text-slate-900"
            >
              <div className="flex items-center justify-between mb-2 px-1">
                <div>
                  <p className="font-display font-bold text-sm text-slate-900">
                    Try a Live Opening Move
                  </p>
                  <p className="text-xs text-slate-500">
                    Drag or click any piece · {heroChess.turn() === 'w' ? 'White' : 'Black'} to move
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHeroChess(new Chess());
                    setHeroLastMove(null);
                  }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 px-2.5 py-1 rounded-lg bg-blue-50"
                >
                  Reset
                </button>
              </div>
              <Board2D
                fen={heroChess.fen()}
                lastMove={heroLastMove}
                boardTheme="cobalt"
                onMove={handleHeroMove}
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Live Club Announcement Strip if any */}
      {latestAnnouncement && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Latest Club Notice · {latestAnnouncement.category.replace('_', ' ')}
              </p>
              <p className="font-display font-bold text-slate-900 text-base">
                {latestAnnouncement.title}
              </p>
              <p className="text-sm text-slate-700">{latestAnnouncement.body}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaderboards')}
              className="shrink-0 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400"
            >
              View Bulletin
            </button>
          </div>
        </section>
      )}

      {/* Three Interactive Discovery Cards: Daily Puzzle + Academy Path + AI Coach */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Puzzle Preview */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-xl">
                <Puzzle className="w-3.5 h-3.5" /> Daily Checkmate
              </span>
              <span className="text-xs font-semibold text-slate-500">
                +{featuredPuzzle.xpReward} XP
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {featuredPuzzle.title}
            </h2>
            <p className="text-sm text-slate-600 mt-1 mb-4">
              {featuredPuzzle.theme} · White to move and deliver mate.
            </p>
            <div className="max-w-[260px] mx-auto pointer-events-none opacity-95">
              <Board2D fen={featuredPuzzle.fen} interactive={false} onMove={() => false} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="btn-tactile mt-5 w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-[0_3px_0_#B45309]"
          >
            Solve Today’s Puzzle
          </button>
        </div>

        {/* Academy Learning Journey Preview */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <img
              src="/assets/images/academy_adventure_banner_1796832138336.jpg"
              alt="Chess Academy Learning Islands"
              className="w-full h-44 object-cover"
            />
            <div className="p-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl mb-3">
                <GraduationCap className="w-3.5 h-3.5" /> 24 Interactive Units
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Structured Chess Academy
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Progress through Beginner ({ACADEMY_LESSONS.filter((l) => l.level === 'Beginner').length} units), Intermediate (8 units), and Advanced (6 units), plus 7 Opening Guides & Master Classes.
              </p>
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="btn-tactile w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm shadow-[0_3px_0_#047857]"
            >
              Explore Learning Path
            </button>
          </div>
        </div>

        {/* AI Chess Coach Card */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="bg-gradient-to-br from-indigo-900 to-blue-700 p-6 flex items-center gap-4 text-white">
              <img
                src="/assets/images/coach_ai_owl_knight_1796832139074.jpg"
                alt="AI Chess Coach"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-amber-300 shrink-0"
              />
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" /> Stockfish 19 + Gemini
                </span>
                <h2 className="font-display text-xl font-bold mt-1">
                  AI Chess Coach
                </h2>
              </div>
            </div>
            <div className="p-6 space-y-2.5">
              <p className="text-sm text-slate-600 leading-relaxed">
                Paste any FEN or analyze positions right after your club games. Stockfish 19 computes exact lines while Gemini translates ideas into friendly student tips.
              </p>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" /> Verified engine evaluation bar & top 3 moves
                </li>
                <li className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500" /> Tailored for Beginner, Intermediate, or Advanced players
                </li>
              </ul>
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('coach')}
              className="btn-tactile w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-display font-bold text-sm shadow-[0_3px_0_#1D4ED8]"
            >
              Ask AI Chess Coach
            </button>
          </div>
        </div>
      </section>

      {/* Tournaments & Live Leaderboard Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tournament Preview */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="relative h-44">
              <img
                src="/assets/images/tournament_trophy_banner_1796832140359.jpg"
                alt="School Chess Championship Trophy"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/20 to-transparent flex items-end p-5">
                <div className="text-white">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    School Championships
                  </p>
                  <h2 className="font-display text-2xl font-bold">
                    {upcomingTournament ? upcomingTournament.title : 'Swiss, Knockout & Class vs Class'}
                  </h2>
                </div>
              </div>
            </div>
            <div className="p-6">
              {upcomingTournament ? (
                <div className="space-y-2 text-sm text-slate-600">
                  <p className="flex items-center gap-2 font-semibold text-slate-900">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    {upcomingTournament.startDate} to {upcomingTournament.endDate} · {upcomingTournament.roundsCount} Rounds
                  </p>
                  <p>
                    Format: <strong className="capitalize">{upcomingTournament.format.replace('_', ' ')}</strong> · Time Control: <strong>{upcomingTournament.timeControlLabel}</strong> · Venue: {upcomingTournament.venue}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-600 leading-relaxed">
                  Compete across 1-day, 2-day, 3-day, and custom tournament schedules—from Class vs Class cups to rated Swiss evenings at IBA Public School Sukkur.
                </p>
              )}
            </div>
          </div>
          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={() => onNavigate('tournaments')}
              className="btn-tactile w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-sm"
            >
              View Tournaments & Brackets
            </button>
          </div>
        </div>

        {/* Club Leaderboard Preview */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  Top Ranked Club Students
                </h2>
                <p className="text-xs text-slate-500">
                  Live Glicko-2 standings from approved members
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('leaderboards')}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Full Rankings
              </button>
            </div>

            {topPlayers.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="font-display font-bold text-slate-800 text-sm">
                  Season Standings Ready
                </p>
                <p className="text-xs text-slate-500">
                  Approved club students appear here automatically as they join and play rated club matches.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topPlayers.map((p, idx) => (
                  <div key={p.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-xl font-display font-bold text-xs flex items-center justify-center tabular-nums ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-200 text-slate-800'
                            : idx === 2
                            ? 'bg-orange-200 text-orange-950'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-sm text-slate-900">{p.displayName}</p>
                        <p className="text-xs text-slate-500">
                          {p.grade} · {p.xp} XP
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-mono font-bold text-sm text-blue-700">{Math.round(p.elo)}</p>
                      {p.gamesPlayed < 8 && (
                        <p className="text-[10px] font-semibold text-amber-600">Provisional</p>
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
            className="mt-5 w-full py-3 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-800 font-display font-bold text-sm transition-colors"
          >
            Inspect All Leaderboards
          </button>
        </div>
      </section>

      {/* Club Leadership & Official Approval Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            School Leadership & Faculty Guidance
          </p>
          <h2 className="font-display text-3xl font-extrabold text-slate-900 mt-1">
            Club Leadership & Advisors
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            Guided by dedicated student leaders and faculty mentors at IBA Public School Sukkur.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {LEADERSHIP.map((leader) => (
            <div
              key={leader.name}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-shadow text-center"
            >
              <div
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${leader.accent} text-white font-display font-extrabold text-xl flex items-center justify-center mx-auto mb-4 shadow-md`}
              >
                {leader.initial}
              </div>
              <h3 className="font-display font-bold text-lg text-slate-900">{leader.name}</h3>
              <p className="text-xs font-bold text-blue-700 uppercase tracking-wide mt-0.5">
                {leader.role}
              </p>
              <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">{leader.note}</p>
            </div>
          ))}
        </div>

        {/* Official Approval Credit */}
        <div className="rounded-3xl bg-gradient-to-r from-slate-900 to-[#1E3A8A] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Official School Authorization
              </p>
              <p className="font-display text-lg sm:text-xl font-bold">
                Approved by: Muhammad Arab, Coordinator
              </p>
            </div>
          </div>
          <p className="text-xs text-blue-200 text-center sm:text-right">
            IBA Public School Sukkur · Official Student Chess Portal
          </p>
        </div>
      </section>
    </div>
  );
};
