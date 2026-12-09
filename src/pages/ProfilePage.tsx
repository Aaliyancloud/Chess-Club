import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Flame,
  Bell,
  ShieldCheck,
  Puzzle,
  GraduationCap,
  CheckCircle2,
  Lock,
  Swords,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CLUB_ACHIEVEMENTS, getPlayerLevel } from '../data/achievements';

interface ProfilePageProps {
  onOpenAuthModal: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onOpenAuthModal }) => {
  const {
    firebaseUser,
    member,
    privateInfo,
    application,
    isApproved,
    updateNotificationPrefs,
  } = useAuth();

  const [savedNotice, setSavedNotice] = useState(false);

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#263C32]">
            My Chess Club Profile
          </h1>
          <p className="text-sm text-[#585D55]">
            Sign in with your Google account to view your XP, rating history, achievement badges, and membership status.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-[#263C32] text-[#F5F2EA] font-display font-bold text-sm"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  if (!isApproved || !member) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-8 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#86664D]">
            Account Status
          </p>
          <h1 className="font-display text-2xl font-bold text-[#263C32]">
            {firebaseUser.displayName || firebaseUser.email}
          </h1>
          <p className="text-sm text-[#585D55]">
            {application?.status === 'pending'
              ? `Your membership application (Roll #${application.rollNumber}, ${application.grade}) is currently pending verification by club admins.`
              : application?.status === 'rejected'
              ? `Application status: Not approved (${application.reviewNote || 'Contact a faculty advisor'}).`
              : 'You have not yet submitted a club membership application.'}
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-[#263C32] text-[#F5F2EA] font-display font-bold text-sm"
          >
            Open Membership Portal
          </button>
        </div>
      </div>
    );
  }

  const levelInfo = getPlayerLevel(member.xp || 0);
  const unlockedSet = new Set(member.achievements || []);

  const togglePref = async (
    key: 'notifyDailyPuzzle' | 'notifyFriendRequests' | 'notifyMatches' | 'notifyTournaments' | 'notifyHomework'
  ) => {
    const currentVal = privateInfo?.[key] ?? true;
    await updateNotificationPrefs({ [key]: !currentVal });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Student Card */}
      <div className="bg-[#263C32] text-[#F5F2EA] rounded-3xl p-6 sm:p-8 shadow-md border border-[#1A2B23]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-3xl bg-[#C6A56B] text-[#1A2B23] font-display font-bold text-3xl flex items-center justify-center shadow-lg shrink-0">
              {member.displayName[0].toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C6A56B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Verified {member.role.toUpperCase()} · {member.grade} {member.section ? `(${member.section})` : ''}
              </p>
              <h1 className="font-display text-3xl font-bold mt-0.5">{member.displayName}</h1>
              <p className="text-xs text-[#EAE5D9] mt-1">
                Level {levelInfo.level} · {levelInfo.title} · Roll #{privateInfo?.rollNumber || 'Club'}
              </p>
            </div>
          </div>

          <div className="bg-[#1A2B23] border border-[#9EAA91]/25 rounded-2xl p-4 min-w-[230px] space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{member.xp} XP</span>
              <span className="text-[#C6A56B]">Next Level: {levelInfo.nextLevelXp} XP</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#263C32] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${levelInfo.progressPct}%` }}
                transition={{ duration: 0.6 }}
                className="h-full bg-[#C6A56B] rounded-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-5 shadow-xs">
          <p className="text-xs font-bold text-[#585D55] flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-[#86664D]" /> Glicko-2 Rating
          </p>
          <p className="font-display text-3xl font-bold text-[#263C32] mt-1">
            {Math.round(member.elo)}
          </p>
          <p className="text-xs text-[#585D55] mt-0.5">
            {member.gamesPlayed < 8 ? `Provisional (RD ${Math.round(member.ratingRd)})` : `${member.gamesPlayed} games played`}
          </p>
        </div>

        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-5 shadow-xs">
          <p className="text-xs font-bold text-[#585D55] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#C6A56B]" /> Active Streak
          </p>
          <p className="font-display text-3xl font-bold text-[#263C32] mt-1">
            {member.streak} Days
          </p>
          <p className="text-xs text-[#585D55] mt-0.5">
            Puzzle Streak: {member.puzzleStreak || 0}
          </p>
        </div>

        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-5 shadow-xs">
          <p className="text-xs font-bold text-[#585D55] flex items-center gap-1.5">
            <Puzzle className="w-4 h-4 text-[#86664D]" /> Puzzles Solved
          </p>
          <p className="font-display text-3xl font-bold text-[#263C32] mt-1">
            {member.puzzlesSolved}
          </p>
          <p className="text-xs text-[#585D55] mt-0.5">
            W {member.wins || 0} / D {member.draws || 0} / L {member.losses || 0}
          </p>
        </div>

        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-5 shadow-xs">
          <p className="text-xs font-bold text-[#585D55] flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-[#263C32]" /> Academy Units
          </p>
          <p className="font-display text-3xl font-bold text-[#263C32] mt-1">
            {member.lessonsCompleted?.length || 0} / 24
          </p>
          <p className="text-xs text-[#585D55] mt-0.5">
            Openings Studied: {member.openingsCompleted?.length || 0} / 7
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Achievements Gallery */}
        <div className="lg:col-span-8 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#C6A56B]" />
              Club Achievements ({unlockedSet.size} / {CLUB_ACHIEVEMENTS.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {CLUB_ACHIEVEMENTS.map((ach, idx) => {
              const unlocked = unlockedSet.has(ach.id);
              return (
                <motion.div
                  key={ach.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className={`p-4 rounded-2xl border flex items-start gap-3.5 transition-all ${
                    unlocked
                      ? 'bg-[#EAE5D9]/65 border-[#C6A56B]'
                      : 'bg-[#F5F2EA] border-[#D9D2C3] opacity-75'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      unlocked ? ach.colorClass : 'bg-[#D9D2C3] text-[#585D55]'
                    }`}
                  >
                    {unlocked ? <CheckCircle2 className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-[#263C32]">
                      {ach.title}
                    </p>
                    <p className="text-xs text-[#585D55] mt-0.5 leading-snug">{ach.description}</p>
                    <p className="text-[11px] font-mono font-bold text-[#86664D] mt-1">+{ach.xpBonus} XP Bonus</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Notification Preferences & Private Info */}
        <div className="lg:col-span-4 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#86664D]" />
              Notifications
            </h2>
            {savedNotice && <span className="text-xs font-bold text-[#263C32]">Saved</span>}
          </div>

          <div className="space-y-2.5">
            {([
              { key: 'notifyDailyPuzzle', label: 'Daily Puzzle Alerts' },
              { key: 'notifyFriendRequests', label: 'Friend Request Alerts' },
              { key: 'notifyMatches', label: 'Live Match Challenge Alerts' },
              { key: 'notifyTournaments', label: 'Tournament Pairing Updates' },
              { key: 'notifyHomework', label: 'Coach Homework Feedback' },
            ] as const).map((item) => {
              const enabled = privateInfo?.[item.key] ?? true;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => togglePref(item.key)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#F5F2EA] border border-[#D9D2C3] text-xs font-semibold text-[#292D29] hover:bg-[#EAE5D9]"
                >
                  <span>{item.label}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                      enabled ? 'bg-[#263C32] text-[#F5F2EA]' : 'bg-[#D9D2C3] text-[#585D55]'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#D9D2C3] text-xs text-[#585D55] space-y-1">
            <p>
              <strong className="text-[#263C32]">Google Account:</strong> {firebaseUser.email}
            </p>
            <p className="tabular-nums">
              <strong className="text-[#263C32]">Time Control Ratings:</strong> Blitz {Math.round(member.blitzElo || member.elo)} · Rapid{' '}
              {Math.round(member.rapidElo || member.elo)} · Classical {Math.round(member.classicalElo || member.elo)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
