import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Trophy, Flame, Megaphone, Sparkles } from 'lucide-react';
import { collection, query, where, orderBy, getDocs, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { MemberPublicProfile, AnnouncementRecord } from '../types/club';
import { useAuth } from '../context/AuthContext';

export const LeaderboardsPage: React.FC = () => {
  const { member } = useAuth();
  const [members, setMembers] = useState<MemberPublicProfile[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [category, setCategory] = useState<
    'overall' | 'blitz' | 'rapid' | 'classical' | 'xp' | 'improved'
  >('overall');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const mSnap = await getDocs(
          query(collection(db, 'members'), where('status', '==', 'approved'))
        );
        setMembers(mSnap.docs.map((d) => d.data() as MemberPublicProfile));
      } catch {
        // ignore
      }
      try {
        const aSnap = await getDocs(
          query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(10))
        );
        setAnnouncements(aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AnnouncementRecord)));
      } catch {
        // ignore
      }
      setLoading(false);
    };
    load();
  }, []);

  const ranked = useMemo(() => {
    const copy = [...members];
    if (category === 'blitz') {
      return copy.sort((a, b) => (b.blitzElo || b.elo) - (a.blitzElo || a.elo));
    }
    if (category === 'rapid') {
      return copy.sort((a, b) => (b.rapidElo || b.elo) - (a.rapidElo || a.elo));
    }
    if (category === 'classical') {
      return copy.sort((a, b) => (b.classicalElo || b.elo) - (a.classicalElo || a.elo));
    }
    if (category === 'xp') {
      return copy.sort((a, b) => b.xp - a.xp || b.streak - a.streak);
    }
    if (category === 'improved') {
      return copy.sort(
        (a, b) => (b.elo - 1200) * (b.gamesPlayed > 0 ? 1 : 0) - (a.elo - 1200) * (a.gamesPlayed > 0 ? 1 : 0)
      );
    }
    return copy.sort((a, b) => b.elo - a.elo);
  }, [members, category]);

  const getScoreDisplay = (m: MemberPublicProfile) => {
    if (category === 'blitz') return `${Math.round(m.blitzElo || m.elo)} Blitz`;
    if (category === 'rapid') return `${Math.round(m.rapidElo || m.elo)} Rapid`;
    if (category === 'classical') return `${Math.round(m.classicalElo || m.elo)} Classical`;
    if (category === 'xp') return `${m.xp} XP`;
    if (category === 'improved') {
      const diff = Math.round(m.elo - 1200);
      return `${diff >= 0 ? '+' : ''}${diff} Elo`;
    }
    return `${Math.round(m.elo)} Elo`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
          Glicko-2 Club Standings & Bulletins
        </p>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">
          Club Leaderboards
        </h1>
        <p className="text-sm text-slate-600">
          Separate time-control ratings, academy XP streaks, and official provisional indicators for new club players.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 w-fit shadow-2xs">
        {([
          { id: 'overall', label: 'Highest Rated' },
          { id: 'blitz', label: 'Blitz' },
          { id: 'rapid', label: 'Rapid' },
          { id: 'classical', label: 'Classical' },
          { id: 'xp', label: 'XP & Streaks' },
          { id: 'improved', label: 'Most Improved' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              category === tab.id ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Standings Table */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              IBA Sukkur Club Rankings
            </h2>
            {member && (
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-xl tabular-nums">
                Your Rating: {Math.round(member.elo)} (RD {Math.round(member.ratingRd)})
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading leaderboard...</div>
          ) : ranked.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-sm text-slate-500">
              Approved members will appear on the club leaderboard as soon as accounts are verified.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 font-bold">Rank</th>
                    <th className="py-2.5 font-bold">Student</th>
                    <th className="py-2.5 font-bold">Grade</th>
                    <th className="py-2.5 font-bold">Games</th>
                    <th className="py-2.5 font-bold">Streak</th>
                    <th className="py-2.5 font-bold text-right">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {ranked.map((m, idx) => {
                    const isProvisional = m.gamesPlayed < 8 || m.ratingRd > 130;
                    const isMe = m.uid === member?.uid;
                    return (
                      <tr key={m.uid} className={isMe ? 'bg-blue-50/70' : ''}>
                        <td className="py-3 font-display font-bold">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-xs ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                ? 'bg-slate-200 text-slate-900'
                                : idx === 2
                                ? 'bg-orange-200 text-orange-950'
                                : 'text-slate-600'
                            }`}
                          >
                            {idx === 0 ? <Trophy className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                        </td>
                        <td className="py-3">
                          <p className="font-bold text-slate-900">
                            {m.displayName} {isMe && <span className="text-xs text-blue-600">(You)</span>}
                          </p>
                          {isProvisional && (
                            <p className="text-[10px] font-semibold text-amber-600">
                              Provisional · RD {Math.round(m.ratingRd)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 text-xs text-slate-600">{m.grade}</td>
                        <td className="py-3 font-mono text-xs text-slate-700">{m.gamesPlayed}</td>
                        <td className="py-3 text-xs font-bold text-orange-600">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5" /> {m.streak}d
                          </span>
                        </td>
                        <td className="py-3 text-right font-mono font-bold text-blue-700">
                          {getScoreDisplay(m)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Announcements Feed */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amber-500" />
            Club Announcements
          </h2>
          {announcements.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-1.5">
              <Sparkles className="w-6 h-6 text-amber-500 mx-auto" />
              <p>Club announcements from leadership and faculty advisors will appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    {a.category.replace('_', ' ')} · {a.authorName}
                  </p>
                  <h3 className="font-display font-bold text-sm text-slate-900">{a.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
