import React, { useState } from 'react';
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
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            My Chess Club Profile
          </h1>
          <p className="text-sm text-slate-600">
            Sign in with your Google account to view your XP, rating history, achievement badges, and membership status.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-blue-600 text-white font-display font-bold text-sm"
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
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-600">
            Account Status
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {firebaseUser.displayName || firebaseUser.email}
          </h1>
          <p className="text-sm text-slate-600">
            {application?.status === 'pending'
              ? `Your membership application (Roll #${application.rollNumber}, ${application.grade}) is currently pending verification by club admins.`
              : application?.status === 'rejected'
              ? `Application status: Not approved (${application.reviewNote || 'Contact a faculty advisor'}).`
              : 'You have not yet submitted a club membership application.'}
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-blue-600 text-white font-display font-bold text-sm"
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
      <div className="bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0D9488] text-white rounded-3xl p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-3xl bg-amber-400 text-slate-950 font-display font-extrabold text-3xl flex items-center justify-center shadow-lg shrink-0">
              {member.displayName[0].toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Verified {member.role.toUpperCase()} · {member.grade} {member.section ? `(${member.section})` : ''}
              </p>
              <h1 className="font-display text-3xl font-extrabold mt-0.5">{member.displayName}</h1>
              <p className="text-xs text-blue-100 mt-1">
                Level {levelInfo.level} · {levelInfo.title} · Roll #{privateInfo?.rollNumber || 'Club'}
              </p>
            </div>
          </div>

          <div className="bg-white/15 backdrop-blur-xs border border-white/20 rounded-2xl p-4 min-w-[230px] space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{member.xp} XP</span>
              <span className="text-amber-300">Next Level: {levelInfo.nextLevelXp} XP</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-900/40 overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-blue-600" /> Glicko-2 Rating
          </p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">
            {Math.round(member.elo)}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {member.gamesPlayed < 8 ? `Provisional (RD ${Math.round(member.ratingRd)})` : `${member.gamesPlayed} games played`}
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" /> Active Streak
          </p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">
            {member.streak} Days
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Puzzle Streak: {member.puzzleStreak || 0}
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Puzzle className="w-4 h-4 text-amber-500" /> Puzzles Solved
          </p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">
            {member.puzzlesSolved}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            W {member.wins || 0} / D {member.draws || 0} / L {member.losses || 0}
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-emerald-600" /> Academy Units
          </p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">
            {member.lessonsCompleted?.length || 0} / 24
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Openings Studied: {member.openingsCompleted?.length || 0} / 7
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Achievements Gallery */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Club Achievements ({unlockedSet.size} / {CLUB_ACHIEVEMENTS.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {CLUB_ACHIEVEMENTS.map((ach) => {
              const unlocked = unlockedSet.has(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-4 rounded-2xl border flex items-start gap-3.5 transition-all ${
                    unlocked
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-slate-50 border-slate-200 opacity-70'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      unlocked ? ach.colorClass : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {unlocked ? <CheckCircle2 className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900">
                      {ach.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">{ach.description}</p>
                    <p className="text-[11px] font-bold text-blue-700 mt-1">+{ach.xpBonus} XP Bonus</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Notification Preferences & Private Info */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-600" />
              Notifications
            </h2>
            {savedNotice && <span className="text-xs font-bold text-emerald-600">Saved</span>}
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
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <span>{item.label}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                      enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
            <p>
              <strong>Google Account:</strong> {firebaseUser.email}
            </p>
            <p>
              <strong>Time Control Ratings:</strong> Blitz {Math.round(member.blitzElo || member.elo)} · Rapid{' '}
              {Math.round(member.rapidElo || member.elo)} · Classical {Math.round(member.classicalElo || member.elo)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
