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
      <div className="relative rounded-3xl overflow-hidden bg-[#1A2B23] text-[#F5F2EA] shadow-md border border-[#263C32]">
        <img
          src="/assets/images/tournament_trophy_banner_1796832140359.jpg"
          alt="School Chess Tournament Trophy"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
              Official School Competitions
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mt-0.5">
              Club Tournaments &amp; Physical Sessions
            </h1>
            <p className="text-sm text-[#EAE5D9] mt-1 max-w-2xl">
              Swiss, Knockout, Round Robin, and Class vs Class championships across 1-day, 2-day, 3-day, and custom schedules.
            </p>
          </div>
          <div className="bg-[#263C32]/90 border border-[#9EAA91]/30 rounded-2xl p-1 flex items-center gap-1 self-start">
            <button
              type="button"
              onClick={() => setTab('tournaments')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'tournaments' ? 'bg-[#C6A56B] text-[#1A2B23]' : 'text-[#F5F2EA] hover:bg-[#1A2B23]'
              }`}
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => setTab('physical')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'physical' ? 'bg-[#C6A56B] text-[#1A2B23]' : 'text-[#F5F2EA] hover:bg-[#1A2B23]'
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
            <h2 className="font-display font-bold text-xl text-[#263C32] px-1">
              Tournament Calendar
            </h2>
            {loading ? (
              <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-8 text-center text-xs text-[#585D55]">
                Loading tournaments...
              </div>
            ) : tournaments.length === 0 ? (
              <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] p-8 text-center space-y-2">
                <Trophy className="w-8 h-8 text-[#C6A56B] mx-auto" />
                <p className="font-display font-bold text-[#263C32]">
                  No Scheduled Tournaments Yet
                </p>
                <p className="text-xs text-[#585D55]">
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
                        ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32] shadow-md'
                        : 'bg-[#FAF8F3] text-[#292D29] border-[#D9D2C3] hover:border-[#86664D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg ${
                          t.status === 'active'
                            ? 'bg-[#C6A56B] text-[#1A2B23]'
                            : t.status === 'upcoming'
                            ? 'bg-[#EAE5D9] text-[#263C32]'
                            : 'bg-[#D9D2C3] text-[#585D55]'
                        }`}
                      >
                        {t.status}
                      </span>
                      <span className={`font-semibold capitalize ${isSel ? 'text-[#C6A56B]' : 'text-[#585D55]'}`}>
                        {t.format.replace('_', ' ')} · {t.durationType.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-lg">{t.title}</h3>
                    <div className={`flex flex-wrap gap-3 text-xs ${isSel ? 'text-[#EAE5D9]' : 'text-[#585D55]'}`}>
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
          <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-6">
            {!selectedTournament ? (
              <div className="p-8 text-center text-sm text-[#585D55]">
                Select a tournament from the calendar to view pairings, schedule, and standings.
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#D9D2C3] pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#86664D]">
                      {selectedTournament.format.replace('_', ' ')} · {selectedTournament.roundsCount} Rounds
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#263C32] mt-0.5">
                      {selectedTournament.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#585D55] mt-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#86664D]" /> {selectedTournament.venue}
                      </span>
                      <span>
                        Game Duration: {selectedTournament.gameDurationMinutes}m · Rest Between Rounds: {selectedTournament.restMinutes}m
                      </span>
                    </div>
                  </div>

                  {selectedTournament.status === 'upcoming' && (
                    <div className="shrink-0">
                      {myEntry ? (
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAE5D9] border border-[#263C32]/30 text-[#263C32] text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          {myEntry.approved ? 'Entry Confirmed' : 'Pending Admin Approval'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={joining}
                          onClick={() => handleJoinTournament(selectedTournament)}
                          className="btn-tactile px-5 py-2.5 rounded-xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] text-xs font-bold shadow-[0_3px_0_#13201A]"
                        >
                          {joining ? 'Joining...' : 'Request Entry'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Standings Table */}
                <div className="space-y-3">
                  <h3 className="font-display font-bold text-base text-[#263C32] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#86664D]" />
                    Registered Players &amp; Standings ({entries.length})
                  </h3>

                  {!isApproved ? (
                    <p className="text-xs text-[#585D55] bg-[#EAE5D9]/55 p-4 rounded-2xl border border-[#D9D2C3]">
                      Sign in as an approved club member to view live player entries and pairings.
                    </p>
                  ) : entries.length === 0 ? (
                    <p className="text-xs text-[#585D55] bg-[#EAE5D9]/55 p-4 rounded-2xl border border-[#D9D2C3]">
                      No students registered yet. Click Request Entry to join!
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#D9D2C3] text-[#585D55]">
                            <th className="py-2 font-bold">#</th>
                            <th className="py-2 font-bold">Student</th>
                            <th className="py-2 font-bold">Grade</th>
                            <th className="py-2 font-bold">Elo</th>
                            <th className="py-2 font-bold">Score</th>
                            <th className="py-2 font-bold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D9D2C3]/60 tabular-nums">
                          {entries.map((ent, idx) => (
                            <tr key={ent.uid}>
                              <td className="py-2.5 font-mono text-[#585D55]">{idx + 1}</td>
                              <td className="py-2.5 font-bold text-[#263C32]">{ent.displayName}</td>
                              <td className="py-2.5 text-[#585D55]">{ent.grade}</td>
                              <td className="py-2.5 font-mono text-[#86664D]">{Math.round(ent.elo)}</td>
                              <td className="py-2.5 font-mono font-bold text-[#263C32]">{ent.score}</td>
                              <td className="py-2.5">
                                <span
                                  className={`font-bold ${
                                    ent.approved ? 'text-[#263C32]' : 'text-[#86664D]'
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
                  <div className="space-y-2.5 pt-2 border-t border-[#D9D2C3]">
                    <h3 className="font-display font-bold text-sm text-[#263C32]">
                      Bracket / Board Pairings
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {pairings.map((p) => (
                        <div key={p.board} className="p-3 rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3] text-xs">
                          <p className="font-bold text-[#86664D] mb-1">Board {p.board}</p>
                          <p className="font-semibold text-[#263C32]">White: {p.white.displayName}</p>
                          <p className="font-semibold text-[#585D55]">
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
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-5">
          <div>
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#86664D]" />
              Evening Physical Club Schedule &amp; Over-the-Board Records
            </h2>
            <p className="text-xs text-[#585D55]">
              Over-the-board attendance, training topics, and physical match results recorded at IBA Public School Sukkur.
            </p>
          </div>

          {!isApproved ? (
            <div className="p-8 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] space-y-3">
              <p className="text-sm text-[#292D29]">
                Sign in with your approved club student account to view physical club attendance and over-the-board records.
              </p>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-5 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
              >
                Open Membership Portal
              </button>
            </div>
          ) : physicalRecords.length === 0 ? (
            <div className="p-8 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] text-sm text-[#585D55]">
              No physical club sessions logged yet. Admins and coaches can log attendance and OTB matches from the Admin Portal.
            </div>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60">
              {physicalRecords.map((rec) => (
                <div key={rec.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#263C32]">
                      {rec.topic} · <span className="text-[#86664D] font-mono">{rec.sessionDate}</span>
                    </p>
                    <p className="text-xs text-[#585D55] mt-0.5">
                      {rec.result === 'session'
                        ? `Attendance: ${rec.attendeesCount} students`
                        : `OTB Match: ${rec.whiteName || 'White'} vs ${rec.blackName || 'Black'} (${rec.result})`}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-[#EAE5D9] text-[#263C32] self-start sm:self-auto">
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
