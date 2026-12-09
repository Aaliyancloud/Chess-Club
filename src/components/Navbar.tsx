import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
  ChevronDown,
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

const MAIN_NAV: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'play', label: 'Play', icon: Swords },
  { id: 'learn', label: 'Learn', icon: GraduationCap },
  { id: 'puzzles', label: 'Daily Puzzle', icon: Puzzle },
  { id: 'coach', label: 'AI Coach', icon: Sparkles },
];

const MORE_NAV: { id: NavSection; label: string; description: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'friends', label: 'Friends', description: 'Online classmates & challenges', icon: Users },
  { id: 'tournaments', label: 'Tournaments', description: 'Brackets & OTB club logs', icon: Trophy },
  { id: 'leaderboards', label: 'Leaderboards', description: 'Glicko-2 rankings & bulletins', icon: BarChart3 },
  { id: 'profile', label: 'My Profile', description: 'XP, badges & preferences', icon: UserCircle2 },
];

const ALL_NAV = [...MAIN_NAV, ...MORE_NAV];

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
  const [moreOpen, setMoreOpen] = useState(false);

  const moreRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleNavClick = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
    setNotifOpen(false);
    setMoreOpen(false);
  };

  const handleAcceptInvite = () => {
    if (!pendingInvite) return;
    sendWs({ type: 'join_room', roomCode: pendingInvite.roomCode });
    dismissInvite();
    onNavigate('play');
  };

  const isMoreActive = MORE_NAV.some((item) => item.id === activeSection);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#D9D2C3]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 text-left shrink-0 group focus:outline-none min-w-0"
          >
            <img
              src="/assets/aistudio/Screenshot_2026-12-09_185659_af99de9c.png"
              alt="IBA Public School Sukkur Crest"
              className="h-9 w-auto rounded-lg object-contain border border-[#D9D2C3] bg-white p-0.5 shadow-2xs group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="leading-tight whitespace-nowrap">
              <span className="font-display font-bold text-xs sm:text-sm text-[#263C32] block">
                IBA Sukkur
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#86664D] block">
                Evening Chess Club
              </span>
            </div>
          </button>

          {/* Desktop Centered Navigation (Fits cleanly from 1024px to 1440px+) */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {MAIN_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-[#F5F2EA]'
                      : 'text-[#585D55] hover:text-[#263C32] hover:bg-[#EAE5D9]/70'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#263C32] -z-10 shadow-xs"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* More Dropdown for Community & Profile */}
            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                aria-expanded={moreOpen}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  isMoreActive
                    ? 'text-[#F5F2EA]'
                    : 'text-[#585D55] hover:text-[#263C32] hover:bg-[#EAE5D9]/70'
                }`}
              >
                {isMoreActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#263C32] -z-10 shadow-xs"
                  />
                )}
                <span>Community</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 mt-2 w-64 bg-[#FAF8F3] rounded-2xl shadow-xl border border-[#D9D2C3] p-1.5 z-50"
                  >
                    {MORE_NAV.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl transition-colors ${
                            isActive
                              ? 'bg-[#263C32] text-[#F5F2EA]'
                              : 'text-[#292D29] hover:bg-[#EAE5D9]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isActive ? 'text-[#C6A56B]' : 'text-[#86664D]'
                            }`}
                          />
                          <div>
                            <p className="text-xs font-bold leading-tight">{item.label}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                isActive ? 'text-[#EAE5D9]/80' : 'text-[#585D55]'
                              }`}
                            >
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Protected Admin Link: ONLY visible to verified Admins */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ml-1 ${
                  activeSection === 'admin'
                    ? 'bg-[#C6A56B] text-[#1A2B23] shadow-xs'
                    : 'bg-[#EAE5D9] text-[#263C32] hover:bg-[#DFD8C8] border border-[#C6A56B]/60'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Right Controls: Streak/XP, Notifications, Auth Button, Mobile Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {isApproved && member && (
              <div
                className="hidden sm:flex items-center gap-2 text-xs font-bold text-[#263C32] px-2.5 py-1.5 tabular-nums whitespace-nowrap"
                title="Club Streak and XP"
              >
                <span className="inline-flex items-center gap-1 text-[#86664D]">
                  <Flame className="w-3.5 h-3.5 text-[#C6A56B]" />
                  {member.streak}d
                </span>
                <span className="text-[#D9D2C3]">·</span>
                <span className="font-mono text-[#263C32]">{member.xp} XP</span>
              </div>
            )}

            {/* Notifications Bell */}
            {firebaseUser && (
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl bg-[#EAE5D9]/80 hover:bg-[#EAE5D9] text-[#263C32] border border-[#D9D2C3] transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#86664D] text-[#F5F2EA] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-72 sm:w-96 bg-[#FAF8F3] rounded-2xl shadow-xl border border-[#D9D2C3] z-50 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-[#D9D2C3] flex items-center justify-between">
                        <span className="font-display font-bold text-sm text-[#263C32]">
                          Club Notifications
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs font-semibold text-[#585D55] hover:text-[#263C32]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#D9D2C3]/60">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-[#585D55]">
                            No notifications yet. Solve puzzles, join tournaments, or connect with classmates!
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`p-3.5 text-left flex items-start justify-between gap-2 ${
                                n.read ? 'bg-[#FAF8F3]' : 'bg-[#EAE5D9]/65'
                              }`}
                            >
                              <div>
                                <p className="text-xs font-bold text-[#263C32]">{n.title}</p>
                                <p className="text-xs text-[#585D55] mt-0.5 leading-snug">{n.body}</p>
                              </div>
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={() => markNotificationRead(n.id)}
                                  title="Mark as read"
                                  className="p-1 rounded-lg bg-[#FAF8F3] border border-[#D9D2C3] text-[#263C32] hover:bg-[#EAE5D9] shrink-0"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Auth / Membership Trigger */}
            <button
              type="button"
              onClick={onOpenAuthModal}
              className={`btn-tactile px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                isApproved
                  ? 'bg-[#EAE5D9] text-[#263C32] border border-[#D9D2C3] hover:bg-[#DFD8C8]'
                  : firebaseUser
                  ? 'bg-[#C6A56B] text-[#1A2B23] hover:bg-[#D1B37D]'
                  : 'bg-[#263C32] text-[#F5F2EA] hover:bg-[#1A2B23] shadow-xs'
              }`}
            >
              {isApproved && member
                ? member.displayName.split(' ')[0]
                : firebaseUser
                ? application?.status === 'pending'
                  ? 'Pending'
                  : 'Apply'
                : 'Sign In'}
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen((m) => !m)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-xl bg-[#EAE5D9] text-[#263C32] hover:bg-[#DFD8C8] border border-[#D9D2C3]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden border-t border-[#D9D2C3] bg-[#FAF8F3] overflow-hidden"
            >
              <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        isActive
                          ? 'bg-[#263C32] text-[#F5F2EA]'
                          : 'bg-[#EAE5D9]/60 text-[#292D29] hover:bg-[#EAE5D9]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleNavClick('admin')}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold col-span-2 sm:col-span-1 ${
                      activeSection === 'admin'
                        ? 'bg-[#C6A56B] text-[#1A2B23]'
                        : 'bg-[#EAE5D9] text-[#263C32] border border-[#C6A56B]'
                    }`}
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span>Admin Panel</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Incoming Real-Time Friend Match Invite Toast */}
      <AnimatePresence>
        {pendingInvite && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:max-w-sm bg-[#1A2B23] text-[#F5F2EA] rounded-2xl shadow-2xl border border-[#C6A56B]/50 p-4 flex items-center justify-between gap-3"
          >
            <div>
              <p className="font-display font-bold text-sm text-[#C6A56B]">
                Live Match Challenge
              </p>
              <p className="text-xs text-[#EAE5D9] mt-0.5">
                <strong>{pendingInvite.fromName}</strong> ({Math.round(pendingInvite.fromElo)}) challenges you to{' '}
                {pendingInvite.timeControl.label} ({pendingInvite.rated ? 'Rated' : 'Casual'}).
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleAcceptInvite}
                className="btn-tactile px-3 py-1.5 rounded-xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] text-xs font-bold"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={dismissInvite}
                className="px-2.5 py-1.5 rounded-xl bg-[#263C32] hover:bg-[#3B5949] text-[#EAE5D9] text-xs font-semibold"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
