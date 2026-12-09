import React, { useState } from 'react';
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

function ClubPortal() {
  const [section, setSection] = useState<NavSection>('home');
  const [coachFen, setCoachFen] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const handleNavigate = (target: NavSection, payload?: { fen?: string }) => {
    if (payload?.fen) {
      setCoachFen(payload.fen);
    }
    setSection(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeFen = (fen: string) => {
    setCoachFen(fen);
    setSection('coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <Navbar
        activeSection={section}
        onNavigate={(target) => handleNavigate(target)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="flex-1">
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
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
              alt="IBA Public School Sukkur Logo"
              className="h-8 w-auto rounded object-contain"
            />
            <div>
              <p className="font-display font-bold text-slate-900">
                IBA Public School Sukkur | Evening Chess Club
              </p>
              <p>Learn · Play · Improve · Compete</p>
            </div>
          </div>
          <p className="text-center md:text-right">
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
