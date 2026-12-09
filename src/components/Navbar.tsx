import React, { useState } from 'react';
import {
  Home,
  Swords,
  GraduationCap,
  Puzzle,
  Sparkles,
  Users,
  Trophy,
  BarChart3,
  UserCircle2,
  Shield,
  Bell,
  Menu,
  X,
  Flame,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type NavSection =
  | 'home'
  | 'play'
  | 'learn'
  | 'puzzles'
  | 'coach'
  | 'friends'
  | 'tournaments'
  | 'leaderboards'
  | 'profile'
  | 'admin';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenAuthModal: () => void;
}

const PRIMARY_NAV: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'play', label: 'Play', icon: Swords },
  { id: 'learn', label: 'Learn', icon: GraduationCap },
  { id: 'puzzles', label: 'Daily Puzzle', icon: Puzzle },
  { id: 'coach', label: 'AI Coach', icon: Sparkles },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'tournaments', label: 'Tournaments', icon: Trophy },
  { id: 'leaderboards', label: 'Leaderboards', icon: BarChart3 },
  { id: 'profile', label: 'My Profile', icon: UserCircle2 },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  onOpenAuthModal,
}) => {
  const {
    firebaseUser,
    member,
    application,
    isApproved,
    isAdmin,
    notifications,
    unreadCount,
    markNotificationRead,
    pendingInvite,
    dismissInvite,
    sendWs,
  } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleNavClick = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  const handleAcceptInvite = () => {
    if (!pendingInvite) return;
    sendWs({ type: 'join_room', roomCode: pendingInvite.roomCode });
    dismissInvite();
    onNavigate('play');
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 text-left shrink-0 group focus:outline-none"
          >
            <img
              src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
              alt="IBA Public School Sukkur Crest"
              className="h-9 w-auto rounded-lg object-contain border border-slate-200 bg-white p-0.5 shadow-2xs group-hover:scale-105 transition-transform"
            />
            <div className="hidden xl:block leading-tight">
              <span className="font-display font-extrabold text-sm text-[#1E3A8A] block">
                IBA Public School Sukkur
              </span>
              <span className="text-[11px] font-semibold text-teal-700 block">
                Evening Chess Club
              </span>
            </div>
          </button>

          {/* Desktop Single-Row Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1" aria-label="Primary Navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-[13px] font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#1E3A8A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Protected Admin Link: ONLY visible to verified Admins */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  activeSection === 'admin'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Right Controls: Streak, Notifications, Auth Button */}
          <div className="flex items-center gap-2 shrink-0">
            {isApproved && member && (
              <div
                className="hidden sm:flex items-center gap-3 text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl tabular-nums"
                title="Club Streak and XP"
              >
                <span className="inline-flex items-center gap-1 text-orange-600">
                  <Flame className="w-3.5 h-3.5 fill-orange-500" />
                  {member.streak}d
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-blue-700">{member.xp} XP</span>
              </div>
            )}

            {/* Notifications Bell */}
            {firebaseUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-slate-900">
                        Club Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          No notifications yet. Solve puzzles, join tournaments, or connect with friends!
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3.5 text-left flex items-start justify-between gap-2 ${
                              n.read ? 'bg-white' : 'bg-blue-50/60'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">{n.title}</p>
                              <p className="text-xs text-slate-600 mt-0.5 leading-snug">{n.body}</p>
                            </div>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(n.id)}
                                title="Mark as read"
                                className="p-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Auth / Membership Trigger */}
            <button
              type="button"
              onClick={onOpenAuthModal}
              className={`btn-tactile px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                isApproved
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : firebaseUser
                  ? 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                  : 'bg-blue-600 text-white hover:bg-blue-700 shadow-xs'
              }`}
            >
              {isApproved && member
                ? member.displayName.split(' ')[0]
                : firebaseUser
                ? application?.status === 'pending'
                  ? 'Pending Review'
                  : 'Apply Membership'
                : 'Sign In'}
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen((m) => !m)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                    isActive
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold ${
                  activeSection === 'admin'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Admin Panel</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Incoming Real-Time Friend Match Invite Toast */}
      {pendingInvite && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm w-full bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold text-sm text-amber-400">
              Live Match Challenge!
            </p>
            <p className="text-xs text-slate-200 mt-0.5">
              <strong>{pendingInvite.fromName}</strong> ({Math.round(pendingInvite.fromElo)}) challenges you to{' '}
              {pendingInvite.timeControl.label} ({pendingInvite.rated ? 'Rated' : 'Casual'}).
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAcceptInvite}
              className="btn-tactile px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-bold"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={dismissInvite}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
};
