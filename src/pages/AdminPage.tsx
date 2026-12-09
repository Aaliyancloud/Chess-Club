import React, { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Shield,
  UserCheck,
  Users,
  Trophy,
  ClipboardList,
  Megaphone,
  History,
  Check,
  X,
  Lock,
  Loader2,
} from 'lucide-react';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  MembershipApplication,
  MemberPublicProfile,
  TournamentRecord,
  TournamentEntryRecord,
  HomeworkRecord,
  HomeworkSubmissionRecord,
  AuditLogRecord,
} from '../types/club';

export const AdminPage: React.FC = () => {
  const { firebaseUser, authReady, member, isAdmin, getIdToken } = useAuth();

  const [adminTab, setAdminTab] = useState<
    'applications' | 'members' | 'tournaments' | 'homework' | 'announcements' | 'audit'
  >('applications');

  const [serverStats, setServerStats] = useState<{ onlineCount: number; activeRoomsCount: number } | null>(null);
  const [applications, setApplications] = useState<MembershipApplication[]>([]);
  const [members, setMembers] = useState<MemberPublicProfile[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [selectedTournId, setSelectedTournId] = useState<string | null>(null);
  const [tournEntries, setTournEntries] = useState<TournamentEntryRecord[]>([]);
  const [homeworkList, setHomeworkList] = useState<HomeworkRecord[]>([]);
  const [selectedHwId, setSelectedHwId] = useState<string | null>(null);
  const [hwSubmissions, setHwSubmissions] = useState<HomeworkSubmissionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Forms state
  const [tTitle, setTTitle] = useState('');
  const [tFormat, setTFormat] = useState<'swiss' | 'knockout' | 'round_robin' | 'class_vs_class'>('swiss');
  const [tDuration, setTDuration] = useState<'one_day' | 'two_days' | 'three_days' | 'custom'>('one_day');
  const [tStartDate, setTStartDate] = useState('2026-12-15');
  const [tEndDate, setTEndDate] = useState('2026-12-15');
  const [tRounds, setTRounds] = useState(5);
  const [tTimeLabel, setTTimeLabel] = useState('10+5 Rapid');
  const [tGameMin, setTGameMin] = useState(25);
  const [tRestMin, setTRestMin] = useState(10);
  const [tVenue, setTVenue] = useState('IBA Public School Sukkur Chess Hall');

  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwType, setHwType] = useState<'puzzle' | 'opening' | 'tactic' | 'position' | 'analysis'>('tactic');
  const [hwFen, setHwFen] = useState('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
  const [hwDueDate, setHwDueDate] = useState('2026-12-20');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCat, setAnnCat] = useState<'club' | 'tournament' | 'physical_meet' | 'academy'>('club');

  const [physDate, setPhysDate] = useState('2026-12-12');
  const [physTopic, setPhysTopic] = useState('Evening Rook Endgames & OTB Clock Practice');
  const [physAttendees, setPhysAttendees] = useState(24);
  const [physResult, setPhysResult] = useState<'session' | '1-0' | '0-1' | '1/2-1/2'>('session');
  const [physWhite, setPhysWhite] = useState('');
  const [physBlack, setPhysBlack] = useState('');
  const [physNotes, setPhysNotes] = useState('');

  const logAudit = async (action: string, target: string, details: string) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'audit_logs'), {
        actorUid: firebaseUser.uid,
        actorName: member?.displayName || firebaseUser.displayName || 'Admin',
        action,
        target,
        details: details.slice(0, 380),
        createdAt: serverTimestamp(),
      });
    } catch {
      // ignore audit failure
    }
  };

  const loadAllAdminData = async () => {
    if (!isAdmin) return;
    try {
      const token = await getIdToken();
      if (token) {
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setServerStats({ onlineCount: data.onlineCount, activeRoomsCount: data.activeRoomsCount });
        }
      }
    } catch {
      // ignore
    }

    try {
      const appSnap = await getDocs(collection(db, 'applications'));
      setApplications(
        appSnap.docs
          .map((d) => d.data() as MembershipApplication)
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      );

      const memSnap = await getDocs(collection(db, 'members'));
      setMembers(
        memSnap.docs
          .map((d) => d.data() as MemberPublicProfile)
          .sort((a, b) => b.elo - a.elo)
      );

      const tSnap = await getDocs(collection(db, 'tournaments'));
      setTournaments(tSnap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRecord)));

      const hSnap = await getDocs(collection(db, 'homework'));
      setHomeworkList(hSnap.docs.map((d) => ({ id: d.id, ...d.data() } as HomeworkRecord)));

      const aSnap = await getDocs(
        query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(40))
      );
      setAuditLogs(aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLogRecord)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin');
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAllAdminData();
    }
  }, [authReady, isAdmin]);

  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-10 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#263C32] animate-spin mx-auto" />
          <p className="font-display font-bold text-lg text-[#263C32]">
            Verifying Administrator Session...
          </p>
          <p className="text-xs text-[#585D55]">
            Checking your IBA Public School Sukkur club credentials.
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#FAF8F3] rounded-3xl border border-rose-200 shadow-sm p-8 text-center space-y-3">
          <Lock className="w-10 h-10 text-rose-700 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#263C32]">
            Protected Admin Area
          </h1>
          <p className="text-sm text-[#585D55]">
            This command center is restricted strictly to verified club administrators.
          </p>
        </div>
      </div>
    );
  }

  const handleApproveApplication = async (app: MembershipApplication) => {
    setStatusMessage(null);
    try {
      await setDoc(doc(db, 'members', app.uid), {
        uid: app.uid,
        displayName: app.displayName,
        grade: app.grade,
        section: app.section || '',
        role: 'student',
        status: 'approved',
        elo: 1200,
        blitzElo: 1200,
        rapidElo: 1200,
        classicalElo: 1200,
        ratingRd: 350,
        ratingVol: 0.06,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        xp: 50,
        streak: 1,
        puzzlesSolved: 0,
        puzzleStreak: 0,
        lessonsCompleted: [],
        openingsCompleted: [],
        achievements: [],
        avatarAccent: 'walnut',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'members', app.uid, 'private', 'info'), {
        uid: app.uid,
        email: app.email,
        rollNumber: app.rollNumber,
        notifyDailyPuzzle: true,
        notifyFriendRequests: true,
        notifyMatches: true,
        notifyTournaments: true,
        notifyHomework: true,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'applications', app.uid), {
        status: 'approved',
        reviewNote: 'Verified student of IBA Public School Sukkur.',
        updatedAt: serverTimestamp(),
      });

      if (firebaseUser) {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: app.uid,
          senderUid: firebaseUser.uid,
          type: 'membership',
          title: 'Club Membership Approved!',
          body: 'Welcome to IBA Public School Sukkur Evening Chess Club! Multiplayer, Friends, and Tournaments are now unlocked.',
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      await logAudit('APPROVE_MEMBER', app.uid, `Approved ${app.displayName} (${app.grade}, Roll #${app.rollNumber})`);
      setStatusMessage(`Approved ${app.displayName} as an official club member.`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `members/${app.uid}`);
    }
  };

  const handleRejectApplication = async (app: MembershipApplication) => {
    const note = 'Could not verify student roll number. Please contact a Faculty Advisor.';
    try {
      await updateDoc(doc(db, 'applications', app.uid), {
        status: 'rejected',
        reviewNote: note,
        updatedAt: serverTimestamp(),
      });
      if (firebaseUser) {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: app.uid,
          senderUid: firebaseUser.uid,
          type: 'membership',
          title: 'Membership Application Update',
          body: note,
          read: false,
          createdAt: serverTimestamp(),
        });
      }
      await logAudit('REJECT_APPLICATION', app.uid, `Rejected application for ${app.displayName}`);
      setStatusMessage(`Marked ${app.displayName}'s application as rejected.`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${app.uid}`);
    }
  };

  const handleUpdateMemberRoleOrStatus = async (
    target: MemberPublicProfile,
    newRole: 'student' | 'coach' | 'admin',
    newStatus: 'approved' | 'suspended'
  ) => {
    try {
      await updateDoc(doc(db, 'members', target.uid), {
        role: newRole,
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (newRole === 'admin') {
        await setDoc(doc(db, 'admins', target.uid), {
          uid: target.uid,
          email: `${target.uid}@club.local`,
          roleTitle: 'Club Admin',
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', target.uid)).catch(() => {});
      }
      await logAudit('UPDATE_MEMBER', target.uid, `${target.displayName} -> role=${newRole}, status=${newStatus}`);
      setStatusMessage(`Updated ${target.displayName}: ${newRole} (${newStatus}).`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${target.uid}`);
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !tTitle.trim()) return;
    try {
      await addDoc(collection(db, 'tournaments'), {
        title: tTitle.trim(),
        format: tFormat,
        durationType: tDuration,
        startDate: tStartDate,
        endDate: tEndDate,
        roundsCount: Number(tRounds) || 5,
        timeControlLabel: tTimeLabel.trim(),
        gameDurationMinutes: Number(tGameMin) || 25,
        restMinutes: Number(tRestMin) || 10,
        venue: tVenue.trim(),
        status: 'upcoming',
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit('CREATE_TOURNAMENT', tTitle, `${tFormat} (${tDuration})`);
      setTTitle('');
      setStatusMessage('Tournament created successfully.');
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'tournaments');
    }
  };

  const loadTournEntries = async (tid: string) => {
    setSelectedTournId(tid);
    const snap = await getDocs(collection(db, 'tournaments', tid, 'entries'));
    setTournEntries(snap.docs.map((d) => d.data() as TournamentEntryRecord));
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !hwTitle.trim()) return;
    try {
      new Chess(hwFen.trim());
    } catch {
      setStatusMessage('Invalid FEN for homework assignment.');
      return;
    }
    try {
      await addDoc(collection(db, 'homework'), {
        title: hwTitle.trim(),
        description: hwDesc.trim() || 'Find the best move or plan in this position.',
        taskType: hwType,
        fen: hwFen.trim(),
        assignedToUid: 'all',
        coachUid: firebaseUser.uid,
        coachName: member?.displayName || 'Club Coach',
        dueDate: hwDueDate,
        createdAt: serverTimestamp(),
      });
      await logAudit('ASSIGN_HOMEWORK', hwTitle, `Due ${hwDueDate}`);
      setHwTitle('');
      setHwDesc('');
      setStatusMessage('Homework assigned to all club students.');
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'homework');
    }
  };

  const loadHwSubmissions = async (hwId: string) => {
    setSelectedHwId(hwId);
    const snap = await getDocs(collection(db, 'homework', hwId, 'submissions'));
    setHwSubmissions(snap.docs.map((d) => d.data() as HomeworkSubmissionRecord));
  };

  const handleGradeSubmission = async (hwId: string, sub: HomeworkSubmissionRecord, score: number, feedback: string) => {
    try {
      await updateDoc(doc(db, 'homework', hwId, 'submissions', sub.uid), {
        status: 'reviewed',
        score,
        feedback,
        updatedAt: serverTimestamp(),
      });
      await logAudit('GRADE_HOMEWORK', sub.uid, `Scored ${score}/100 on ${hwId}`);
      await loadHwSubmissions(hwId);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homework/${hwId}/submissions/${sub.uid}`);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !annTitle.trim() || !annBody.trim()) return;
    try {
      await addDoc(collection(db, 'announcements'), {
        title: annTitle.trim(),
        body: annBody.trim(),
        category: annCat,
        authorName: member?.displayName || 'Club Admin',
        authorUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit('PUBLISH_ANNOUNCEMENT', annTitle, annCat);
      setAnnTitle('');
      setAnnBody('');
      setStatusMessage('Announcement published to the club bulletin.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'announcements');
    }
  };

  const handleLogPhysicalRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !physTopic.trim()) return;
    try {
      await addDoc(collection(db, 'physical_records'), {
        sessionDate: physDate,
        topic: physTopic.trim(),
        attendeesCount: Number(physAttendees) || 0,
        ...(physWhite.trim() ? { whiteName: physWhite.trim() } : {}),
        ...(physBlack.trim() ? { blackName: physBlack.trim() } : {}),
        result: physResult,
        ...(physNotes.trim() ? { notes: physNotes.trim() } : {}),
        recordedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit('LOG_PHYSICAL_SESSION', physDate, `${physTopic} (${physAttendees} attendees)`);
      setStatusMessage('Physical club session / OTB record saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'physical_records');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="bg-[#263C32] text-[#F5F2EA] rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md border border-[#1A2B23]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B] flex items-center gap-1.5">
            <Shield className="w-4 h-4" /> Protected Admin Command Center
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">
            Club Governance &amp; Operations
          </h1>
          <p className="text-xs text-[#EAE5D9] mt-1">
            Signed in as {firebaseUser?.email} · {members.length} Approved Members ·{' '}
            {applications.filter((a) => a.status === 'pending').length} Pending Applications
          </p>
        </div>

        {serverStats && (
          <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
            <div className="bg-[#1A2B23] px-4 py-2.5 rounded-2xl border border-[#9EAA91]/25">
              Online Students: <span className="text-[#C6A56B]">{serverStats.onlineCount}</span>
            </div>
            <div className="bg-[#1A2B23] px-4 py-2.5 rounded-2xl border border-[#9EAA91]/25">
              Live Matches: <span className="text-[#C6A56B]">{serverStats.activeRoomsCount}</span>
            </div>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="p-4 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] text-[#263C32] text-sm font-semibold">
          {statusMessage}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[#FAF8F3] border border-[#D9D2C3] rounded-2xl p-1.5 shadow-2xs w-fit">
        {([
          { id: 'applications', label: 'Applications', icon: UserCheck },
          { id: 'members', label: 'Members & Roles', icon: Users },
          { id: 'tournaments', label: 'Tournaments', icon: Trophy },
          { id: 'homework', label: 'Homework & Coaches', icon: ClipboardList },
          { id: 'announcements', label: 'Bulletin & OTB', icon: Megaphone },
          { id: 'audit', label: 'Security Audit', icon: History },
        ] as const).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setAdminTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                adminTab === t.id ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. MEMBERSHIP APPLICATIONS */}
      {adminTab === 'applications' && (
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#263C32]">
            Student Membership Applications
          </h2>
          {applications.length === 0 ? (
            <p className="text-sm text-[#585D55] py-6 text-center">No membership applications submitted yet.</p>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60">
              {applications.map((app) => (
                <div key={app.uid} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-base text-[#263C32]">
                      {app.displayName}{' '}
                      <span className="text-xs font-mono text-[#86664D]">(Roll #{app.rollNumber})</span>
                    </p>
                    <p className="text-xs text-[#585D55]">
                      {app.grade} {app.section ? `(${app.section})` : ''} · {app.email} · Experience: {app.experience}
                    </p>
                    {app.motivation && (
                      <p className="text-xs text-[#585D55] mt-1 italic">"{app.motivation}"</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {app.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApproveApplication(app)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] text-xs font-bold"
                        >
                          <Check className="w-4 h-4" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectApplication(app)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                        >
                          <X className="w-4 h-4" /> Reject
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-bold uppercase px-3 py-1 rounded-xl ${
                          app.status === 'approved'
                            ? 'bg-[#EAE5D9] text-[#263C32]'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {app.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. MEMBERS & ROLES */}
      {adminTab === 'members' && (
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#263C32]">
            Club Members, Coaches &amp; Permissions
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9D2C3] text-[#585D55]">
                  <th className="py-2 font-bold">Member</th>
                  <th className="py-2 font-bold">Grade</th>
                  <th className="py-2 font-bold">Elo</th>
                  <th className="py-2 font-bold">Role</th>
                  <th className="py-2 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D2C3]/60">
                {members.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-3 font-bold text-[#263C32]">{m.displayName}</td>
                    <td className="py-3 text-[#585D55]">{m.grade}</td>
                    <td className="py-3 font-mono text-[#86664D] tabular-nums">{Math.round(m.elo)}</td>
                    <td className="py-3">
                      <select
                        value={m.role}
                        onChange={(e) =>
                          handleUpdateMemberRoleOrStatus(
                            m,
                            e.target.value as 'student' | 'coach' | 'admin',
                            m.status
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-[#D9D2C3] bg-white font-semibold text-[#263C32]"
                      >
                        <option value="student">Student</option>
                        <option value="coach">Coach</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <select
                        value={m.status}
                        onChange={(e) =>
                          handleUpdateMemberRoleOrStatus(
                            m,
                            m.role,
                            e.target.value as 'approved' | 'suspended'
                          )
                        }
                        className={`px-2 py-1 rounded-lg border font-semibold ${
                          m.status === 'approved'
                            ? 'border-[#9EAA91] bg-[#EAE5D9] text-[#263C32]'
                            : 'border-rose-300 bg-rose-50 text-rose-800'
                        }`}
                      >
                        <option value="approved">Approved</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. TOURNAMENTS MANAGER */}
      {adminTab === 'tournaments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateTournament} className="lg:col-span-5 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Create Tournament</h2>
            <input
              type="text"
              required
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              placeholder="e.g. Sukkur Winter Swiss Open"
              className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={tFormat}
                onChange={(e) => setTFormat(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs bg-white"
              >
                <option value="swiss">Swiss</option>
                <option value="knockout">Knockout</option>
                <option value="round_robin">Round Robin</option>
                <option value="class_vs_class">Class vs Class</option>
              </select>
              <select
                value={tDuration}
                onChange={(e) => setTDuration(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs bg-white"
              >
                <option value="one_day">1-Day Event</option>
                <option value="two_days">2-Day Event</option>
                <option value="three_days">3-Day Event</option>
                <option value="custom">Custom Schedule</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={tStartDate} onChange={(e) => setTStartDate(e.target.value)} className="px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              <input type="date" value={tEndDate} onChange={(e) => setTEndDate(e.target.value)} className="px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-[#585D55]">Rounds</label>
                <input type="number" min={1} max={15} value={tRounds} onChange={(e) => setTRounds(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#585D55]">Game Min</label>
                <input type="number" min={5} max={180} value={tGameMin} onChange={(e) => setTGameMin(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#585D55]">Rest Min</label>
                <input type="number" min={0} max={120} value={tRestMin} onChange={(e) => setTRestMin(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              </div>
            </div>
            <input type="text" value={tTimeLabel} onChange={(e) => setTTimeLabel(e.target.value)} placeholder="Time Control (e.g. 10+5)" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            <input type="text" value={tVenue} onChange={(e) => setTVenue(e.target.value)} placeholder="Venue" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            <button type="submit" className="btn-tactile w-full py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold">
              Publish Tournament
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Manage Tournaments &amp; Entries</h2>
            {tournaments.map((t) => (
              <div key={t.id} className="p-4 rounded-2xl border border-[#D9D2C3] bg-[#F5F2EA]/50 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#263C32]">{t.title}</p>
                    <p className="text-xs text-[#585D55]">{t.startDate} · {t.format}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        await updateDoc(doc(db, 'tournaments', t.id), {
                          status: e.target.value,
                          updatedAt: serverTimestamp(),
                        });
                        await loadAllAdminData();
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-[#D9D2C3] text-xs font-bold bg-white"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => loadTournEntries(t.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
                    >
                      Entries
                    </button>
                  </div>
                </div>
                {selectedTournId === t.id && (
                  <div className="pt-2 border-t border-[#D9D2C3] space-y-2">
                    {tournEntries.length === 0 ? (
                      <p className="text-xs text-[#585D55]">No entries yet.</p>
                    ) : (
                      tournEntries.map((ent) => (
                        <div key={ent.uid} className="flex items-center justify-between text-xs bg-[#EAE5D9]/65 p-2.5 rounded-xl">
                          <span><strong>{ent.displayName}</strong> ({ent.grade}) · Score: {ent.score}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateDoc(doc(db, 'tournaments', t.id, 'entries', ent.uid), {
                                  approved: !ent.approved,
                                });
                                await loadTournEntries(t.id);
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold ${ent.approved ? 'bg-[#263C32] text-[#F5F2EA]' : 'bg-[#C6A56B] text-[#1A2B23]'}`}
                            >
                              {ent.approved ? 'Approved' : 'Approve Entry'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateDoc(doc(db, 'tournaments', t.id, 'entries', ent.uid), {
                                  score: ent.score + 1,
                                });
                                await loadTournEntries(t.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-[#86664D] text-[#F5F2EA] font-bold"
                            >
                              +1 Pt
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. HOMEWORK & COACHES */}
      {adminTab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateHomework} className="lg:col-span-5 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Assign Homework Task</h2>
            <input type="text" required value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="Title (e.g. Back Rank Mate Exercise)" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm" />
            <select value={hwType} onChange={(e) => setHwType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs bg-white">
              <option value="tactic">Tactical Puzzle</option>
              <option value="opening">Opening Line</option>
              <option value="position">Position Study</option>
              <option value="analysis">Game Analysis</option>
            </select>
            <input type="text" required value={hwFen} onChange={(e) => setHwFen(e.target.value)} placeholder="FEN Position" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs font-mono" />
            <input type="date" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            <textarea rows={2} value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} placeholder="Instructions for students..." className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            <button type="submit" className="btn-tactile w-full py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold">
              Assign to Club Students
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Review Homework Submissions</h2>
            {homeworkList.map((hw) => (
              <div key={hw.id} className="p-4 rounded-2xl border border-[#D9D2C3] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-[#263C32]">{hw.title}</p>
                    <p className="text-xs text-[#585D55]">Due {hw.dueDate}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadHwSubmissions(hw.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
                  >
                    View Submissions
                  </button>
                </div>
                {selectedHwId === hw.id && (
                  <div className="pt-2 border-t border-[#D9D2C3] space-y-2">
                    {hwSubmissions.length === 0 ? (
                      <p className="text-xs text-[#585D55]">No student submissions yet.</p>
                    ) : (
                      hwSubmissions.map((sub) => (
                        <div key={sub.uid} className="p-3 rounded-xl bg-[#EAE5D9]/65 text-xs flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#263C32]">{sub.studentName} · Move: <span className="font-mono text-[#86664D]">{sub.moveOrPgn}</span></p>
                            {sub.notes && <p className="text-[#585D55]">{sub.notes}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleGradeSubmission(hw.id, sub, 100, 'Accurate calculation and clean notes!')}
                            className="px-3 py-1.5 rounded-lg bg-[#263C32] text-[#F5F2EA] font-bold"
                          >
                            {sub.status === 'reviewed' ? `Graded (${sub.score})` : 'Mark Reviewed (100)'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. ANNOUNCEMENTS & PHYSICAL OTB LOGS */}
      {adminTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form onSubmit={handlePublishAnnouncement} className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Publish Club Announcement</h2>
            <input type="text" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement Headline" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm" />
            <select value={annCat} onChange={(e) => setAnnCat(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] text-xs bg-white">
              <option value="club">General Club Update</option>
              <option value="tournament">Tournament Notice</option>
              <option value="physical_meet">Evening Physical Meet</option>
              <option value="academy">Academy Update</option>
            </select>
            <textarea rows={3} required value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Announcement details..." className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm" />
            <button type="submit" className="btn-tactile w-full py-2.5 rounded-xl bg-[#C6A56B] text-[#1A2B23] text-xs font-bold shadow-[0_3px_0_#86664D]">
              Publish to Club Bulletin
            </button>
          </form>

          <form onSubmit={handleLogPhysicalRecord} className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
            <h2 className="font-display font-bold text-xl text-[#263C32]">Log Physical Club Session / OTB Result</h2>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={physDate} onChange={(e) => setPhysDate(e.target.value)} className="px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              <input type="number" min={0} max={500} value={physAttendees} onChange={(e) => setPhysAttendees(Number(e.target.value))} placeholder="Attendees" className="px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            </div>
            <input type="text" required value={physTopic} onChange={(e) => setPhysTopic(e.target.value)} placeholder="Session Topic or OTB Event" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm" />
            <div className="grid grid-cols-3 gap-2">
              <input type="text" value={physWhite} onChange={(e) => setPhysWhite(e.target.value)} placeholder="White (if OTB)" className="px-2 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              <input type="text" value={physBlack} onChange={(e) => setPhysBlack(e.target.value)} placeholder="Black (if OTB)" className="px-2 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
              <select value={physResult} onChange={(e) => setPhysResult(e.target.value as any)} className="px-2 py-2 rounded-xl border border-[#D9D2C3] text-xs bg-white">
                <option value="session">Attendance Session</option>
                <option value="1-0">1-0</option>
                <option value="0-1">0-1</option>
                <option value="1/2-1/2">1/2-1/2</option>
              </select>
            </div>
            <input type="text" value={physNotes} onChange={(e) => setPhysNotes(e.target.value)} placeholder="Optional session notes" className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs" />
            <button type="submit" className="btn-tactile w-full py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold">
              Save Physical Record
            </button>
          </form>
        </div>
      )}

      {/* 6. SECURITY & AUDIT LOGS */}
      {adminTab === 'audit' && (
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-3">
          <h2 className="font-display font-bold text-xl text-[#263C32]">Security &amp; Moderation Audit Logs</h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#585D55] py-4">No audit actions logged yet.</p>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold text-[#86664D] mr-2">{log.action}</span>
                    <span className="font-semibold text-[#263C32]">{log.actorName}</span>
                    <p className="text-[#585D55] mt-0.5">{log.details}</p>
                  </div>
                  <span className="font-mono text-[#585D55] shrink-0">{log.target}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
