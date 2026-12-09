import React, { useEffect, useState } from 'react';
import {
  Trophy,
  Calendar,
  MapPin,
  Clock,
  Users,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { TournamentRecord, TournamentEntryRecord, PhysicalClubRecord } from '../types/club';

interface TournamentsPageProps {
  onOpenAuthModal: () => void;
}

export const TournamentsPage: React.FC<TournamentsPageProps> = ({ onOpenAuthModal }) => {
  const { member, isApproved } = useAuth();

  const [tab, setTab] = useState<'tournaments' | 'physical'>('tournaments');
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<TournamentRecord | null>(null);
  const [entries, setEntries] = useState<TournamentEntryRecord[]>([]);
  const [physicalRecords, setPhysicalRecords] = useState<PhysicalClubRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  const loadTournaments = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'tournaments'), orderBy('startDate', 'asc')));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRecord));
      setTournaments(list);
      if (list.length > 0 && !selectedTournament) {
        setSelectedTournament(list[0]);
      }
    } catch {
      // ignore if empty
    } finally {
      setLoading(false);
    }
  };

  const loadEntries = async (tournamentId: string) => {
    if (!isApproved) {
      setEntries([]);
      return;
    }
    try {
      const snap = await getDocs(collection(db, 'tournaments', tournamentId, 'entries'));
      const list = snap.docs
        .map((d) => d.data() as TournamentEntryRecord)
        .sort((a, b) => b.score - a.score || b.elo - a.elo);
      setEntries(list);
    } catch {
      setEntries([]);
    }
  };

  const loadPhysical = async () => {
    if (!isApproved) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'physical_records'), orderBy('sessionDate', 'desc'))
      );
      setPhysicalRecords(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PhysicalClubRecord)));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTournaments();
  }, []);

  useEffect(() => {
    if (selectedTournament) {
      loadEntries(selectedTournament.id);
    }
  }, [selectedTournament?.id, isApproved]);

  useEffect(() => {
    if (tab === 'physical' && isApproved) {
      loadPhysical();
    }
  }, [tab, isApproved]);

  const handleJoinTournament = async (t: TournamentRecord) => {
    if (!isApproved || !member) {
      onOpenAuthModal();
      return;
    }
    setJoining(true);
    try {
      await setDoc(doc(db, 'tournaments', t.id, 'entries', member.uid), {
        uid: member.uid,
        displayName: member.displayName,
        grade: member.grade,
        elo: member.elo,
        score: 0,
        approved: false,
        createdAt: serverTimestamp(),
      });
      await loadEntries(t.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tournaments/${t.id}/entries/${member.uid}`);
    } finally {
      setJoining(false);
    }
  };

  const myEntry = entries.find((e) => e.uid === member?.uid);

  // Generate sample Round 1 Swiss/Knockout pairing preview from approved entries
  const approvedEntries = entries.filter((e) => e.approved);
  const pairings: { board: number; white: TournamentEntryRecord; black?: TournamentEntryRecord }[] = [];
  for (let i = 0; i < approvedEntries.length; i += 2) {
    pairings.push({
      board: i / 2 + 1,
      white: approvedEntries[i],
      black: approvedEntries[i + 1],
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 text-white shadow-md">
        <img
          src="/assets/images/tournament_trophy_banner_1796832140359.jpg"
          alt="School Chess Tournament Trophy"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Official School Competitions
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-0.5">
              Club Tournaments & Physical Sessions
            </h1>
            <p className="text-sm text-slate-200 mt-1 max-w-2xl">
              Swiss, Knockout, Round Robin, and Class vs Class championships across 1-day, 2-day, 3-day, and custom schedules.
            </p>
          </div>
          <div className="bg-white/15 backdrop-blur-xs rounded-2xl p-1 flex items-center gap-1 self-start">
            <button
              type="button"
              onClick={() => setTab('tournaments')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${
                tab === 'tournaments' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
              }`}
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => setTab('physical')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${
                tab === 'physical' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
              }`}
            >
              Physical Club Logs
            </button>
          </div>
        </div>
      </div>

      {tab === 'tournaments' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Tournament Calendar & List */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display font-bold text-xl text-slate-900 px-1">
              Tournament Calendar
            </h2>
            {loading ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                Loading tournaments...
              </div>
            ) : tournaments.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2">
                <Trophy className="w-8 h-8 text-amber-500 mx-auto" />
                <p className="font-display font-bold text-slate-900">
                  No Scheduled Tournaments Yet
                </p>
                <p className="text-xs text-slate-500">
                  Club admins can create Swiss, Knockout, Round Robin, and Class vs Class tournaments from the Admin Portal.
                </p>
              </div>
            ) : (
              tournaments.map((t) => {
                const isSel = selectedTournament?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTournament(t)}
                    className={`w-full text-left p-5 rounded-3xl border transition-all space-y-2 ${
                      isSel
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-md'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg ${
                          t.status === 'active'
                            ? 'bg-emerald-500 text-slate-950'
                            : t.status === 'upcoming'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {t.status}
                      </span>
                      <span className={`text-xs font-semibold capitalize ${isSel ? 'text-blue-200' : 'text-slate-500'}`}>
                        {t.format.replace('_', ' ')} · {t.durationType.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-lg">{t.title}</h3>
                    <div className={`flex flex-wrap gap-3 text-xs ${isSel ? 'text-blue-100' : 'text-slate-600'}`}>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {t.startDate} – {t.endDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {t.timeControlLabel}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Tournament Details, Registration & Standings */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
            {!selectedTournament ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Select a tournament from the calendar to view pairings, schedule, and standings.
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase text-blue-600">
                      {selectedTournament.format.replace('_', ' ')} · {selectedTournament.roundsCount} Rounds
                    </p>
                    <h2 className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
                      {selectedTournament.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mt-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" /> {selectedTournament.venue}
                      </span>
                      <span>
                        Game Duration: {selectedTournament.gameDurationMinutes}m · Rest Between Rounds: {selectedTournament.restMinutes}m
                      </span>
                    </div>
                  </div>

                  {selectedTournament.status === 'upcoming' && (
                    <div className="shrink-0">
                      {myEntry ? (
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          {myEntry.approved ? 'Entry Confirmed' : 'Pending Admin Approval'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={joining}
                          onClick={() => handleJoinTournament(selectedTournament)}
                          className="btn-tactile px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_3px_0_#047857]"
                        >
                          {joining ? 'Joining...' : 'Request Entry'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Standings Table */}
                <div className="space-y-3">
                  <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    Registered Players & Standings ({entries.length})
                  </h3>

                  {!isApproved ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      Sign in as an approved club member to view live player entries and pairings.
                    </p>
                  ) : entries.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      No students registered yet. Click Request Entry to join!
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 font-bold">#</th>
                            <th className="py-2 font-bold">Student</th>
                            <th className="py-2 font-bold">Grade</th>
                            <th className="py-2 font-bold">Elo</th>
                            <th className="py-2 font-bold">Score</th>
                            <th className="py-2 font-bold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {entries.map((ent, idx) => (
                            <tr key={ent.uid}>
                              <td className="py-2.5 font-mono text-slate-500">{idx + 1}</td>
                              <td className="py-2.5 font-bold text-slate-900">{ent.displayName}</td>
                              <td className="py-2.5 text-slate-600">{ent.grade}</td>
                              <td className="py-2.5 font-mono text-blue-700">{Math.round(ent.elo)}</td>
                              <td className="py-2.5 font-mono font-bold text-slate-900">{ent.score}</td>
                              <td className="py-2.5">
                                <span
                                  className={`font-bold ${
                                    ent.approved ? 'text-emerald-700' : 'text-amber-600'
                                  }`}
                                >
                                  {ent.approved ? 'Approved' : 'Pending'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Pairings Preview */}
                {pairings.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <h3 className="font-display font-bold text-sm text-slate-900">
                      Bracket / Board Pairings
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {pairings.map((p) => (
                        <div key={p.board} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                          <p className="font-bold text-blue-700 mb-1">Board {p.board}</p>
                          <p className="font-semibold text-slate-900">White: {p.white.displayName}</p>
                          <p className="font-semibold text-slate-700">
                            Black: {p.black ? p.black.displayName : 'BYE (1 pt)'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* Physical Club Schedule & OTB Records */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-emerald-600" />
                Evening Physical Club Schedule & Over-the-Board Records
              </h2>
              <p className="text-xs text-slate-600">
                Over-the-board attendance, training topics, and physical match results recorded at IBA Public School Sukkur.
              </p>
            </div>
          </div>

          {!isApproved ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <p className="text-sm text-slate-700">
                Sign in with your approved club student account to view physical club attendance and over-the-board records.
              </p>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Open Membership Portal
              </button>
            </div>
          ) : physicalRecords.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-sm text-slate-500">
              No physical club sessions logged yet. Admins and coaches can log attendance and OTB matches from the Admin Portal.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {physicalRecords.map((rec) => (
                <div key={rec.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900">
                      {rec.topic} · <span className="text-blue-700">{rec.sessionDate}</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {rec.result === 'session'
                        ? `Attendance: ${rec.attendeesCount} students`
                        : `OTB Match: ${rec.whiteName || 'White'} vs ${rec.blackName || 'Black'} (${rec.result})`}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-xl bg-slate-100 text-slate-700 self-start sm:self-auto">
                    {rec.result === 'session' ? `${rec.attendeesCount} Present` : rec.result}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
