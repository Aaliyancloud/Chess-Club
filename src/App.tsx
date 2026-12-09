import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, NavSection } from './components/Navbar';
import { MembershipModal } from './components/MembershipModal';
import { HomePage } from './pages/HomePage';
import { PlayPage } from './pages/PlayPage';
import { LearnPage } from './pages/LearnPage';
import { PuzzlesPage } from './pages/PuzzlesPage';
import { AiCoachPage } from './pages/AiCoachPage';
import { FriendsPage } from './pages/FriendsPage';
import { TournamentsPage } from './pages/TournamentsPage';
import { LeaderboardsPage } from './pages/LeaderboardsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

const PATH_TO_SECTION: Record<string, NavSection> = {
  '/': 'home',
  '/play': 'play',
  '/learn': 'learn',
  '/puzzles': 'puzzles',
  '/coach': 'coach',
  '/friends': 'friends',
  '/tournaments': 'tournaments',
  '/leaderboards': 'leaderboards',
  '/profile': 'profile',
  '/admin': 'admin',
};

const SECTION_TO_PATH: Record<NavSection, string> = {
  home: '/',
  play: '/play',
  learn: '/learn',
  puzzles: '/puzzles',
  coach: '/coach',
  friends: '/friends',
  tournaments: '/tournaments',
  leaderboards: '/leaderboards',
  profile: '/profile',
  admin: '/admin',
};

function getInitialSection(): NavSection {
  if (typeof window === 'undefined') return 'home';
  const clean = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_SECTION[clean] || 'home';
}

function ClubPortal() {
  const [section, setSection] = useState<NavSection>(getInitialSection);
  const [coachFen, setCoachFen] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const onPop = () => {
      setSection(getInitialSection());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const syncHistory = (target: NavSection) => {
    const desiredPath = SECTION_TO_PATH[target] || '/';
    if (typeof window !== 'undefined' && window.location.pathname !== desiredPath) {
      window.history.pushState({ section: target }, '', desiredPath);
    }
  };

  const handleNavigate = (target: NavSection, payload?: { fen?: string }) => {
    if (payload?.fen) {
      setCoachFen(payload.fen);
    }
    setSection(target);
    syncHistory(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeFen = (fen: string) => {
    setCoachFen(fen);
    setSection('coach');
    syncHistory('coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F2EA] text-[#292D29] flex flex-col">
      <Navbar
        activeSection={section}
        onNavigate={(target) => handleNavigate(target)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {section === 'home' && (
              <HomePage
                onNavigate={handleNavigate}
                onOpenAuthModal={() => setAuthModalOpen(true)}
              />
            )}
            {section === 'play' && (
              <PlayPage
                onAnalyzeFen={handleAnalyzeFen}
                onOpenAuthModal={() => setAuthModalOpen(true)}
              />
            )}
            {section === 'learn' && (
              <LearnPage onOpenAuthModal={() => setAuthModalOpen(true)} />
            )}
            {section === 'puzzles' && (
              <PuzzlesPage onAnalyzeFen={handleAnalyzeFen} />
            )}
            {section === 'coach' && <AiCoachPage initialFen={coachFen} />}
            {section === 'friends' && (
              <FriendsPage
                onOpenPlay={() => handleNavigate('play')}
                onOpenAuthModal={() => setAuthModalOpen(true)}
              />
            )}
            {section === 'tournaments' && (
              <TournamentsPage onOpenAuthModal={() => setAuthModalOpen(true)} />
            )}
            {section === 'leaderboards' && <LeaderboardsPage />}
            {section === 'profile' && (
              <ProfilePage onOpenAuthModal={() => setAuthModalOpen(true)} />
            )}
            {section === 'admin' && <AdminPage />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="bg-[#FAF8F3] border-t border-[#D9D2C3] py-8 mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#585D55]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
              alt="IBA Public School Sukkur Logo"
              className="h-8 w-auto rounded object-contain"
            />
            <div>
              <p className="font-display font-bold text-[#263C32]">
                IBA Public School Sukkur | Evening Chess Club
              </p>
              <p className="text-[#86664D] font-medium">Learn · Play · Improve · Compete</p>
            </div>
          </div>
          <p className="text-center md:text-right leading-relaxed">
            President: Aaliyan Awan · Vice President: Agha Bilal Khan · Faculty Advisors: Sir Faheem &amp; Sir Imran · Approved by: Muhammad Arab, Coordinator
          </p>
        </div>
      </footer>

      <MembershipModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ClubPortal />
      </AuthProvider>
    </ErrorBoundary>
  );
}
