import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  Check,
  X,
  Swords,
  Search,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { FriendshipRecord, MemberPublicProfile, TimeControlConfig } from '../types/club';

interface FriendsPageProps {
  onOpenPlay: () => void;
  onOpenAuthModal: () => void;
}

const QUICK_TC: TimeControlConfig = {
  category: 'rapid',
  label: '10+0 Rapid',
  initialSec: 600,
  incrementSec: 0,
  delaySec: 0,
};

export const FriendsPage: React.FC<FriendsPageProps> = ({ onOpenPlay, onOpenAuthModal }) => {
  const { member, isApproved, onlinePlayers, sendWs, wsConnected } = useAuth();

  const [members, setMembers] = useState<MemberPublicProfile[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<MemberPublicProfile | null>(null);
  const [loading, setLoading] = useState(false);

  const onlineUidSet = useMemo(() => new Set(onlinePlayers.map((p) => p.uid)), [onlinePlayers]);

  const loadSocialData = async () => {
    if (!isApproved || !member) return;
    setLoading(true);
    try {
      const mSnap = await getDocs(query(collection(db, 'members'), where('status', '==', 'approved')));
      setMembers(
        mSnap.docs
          .map((d) => d.data() as MemberPublicProfile)
          .filter((m) => m.uid !== member.uid)
          .sort((a, b) => b.elo - a.elo)
      );

      const fSnap = await getDocs(
        query(collection(db, 'friendships'), where('participants', 'array-contains', member.uid))
      );
      setFriendships(fSnap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendshipRecord)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'friendships');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSocialData();
  }, [isApproved, member?.uid]);

  const sendFriendRequest = async (target: MemberPublicProfile) => {
    if (!member || !isApproved) return;
    try {
      await addDoc(collection(db, 'friendships'), {
        requesterUid: member.uid,
        recipientUid: target.uid,
        requesterName: member.displayName,
        recipientName: target.displayName,
        participants: [member.uid, target.uid],
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        recipientUid: target.uid,
        senderUid: member.uid,
        type: 'friend_request',
        title: 'New Friend Request',
        body: `${member.displayName} (${member.grade}) wants to connect as a chess friend!`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await loadSocialData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'friendships');
    }
  };

  const respondRequest = async (fr: FriendshipRecord, status: 'accepted' | 'declined') => {
    try {
      await updateDoc(doc(db, 'friendships', fr.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadSocialData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `friendships/${fr.id}`);
    }
  };

  const handleChallenge = (targetUid: string) => {
    sendWs({
      type: 'challenge_friend',
      targetUid,
      timeControl: QUICK_TC,
      rated: true,
    });
    onOpenPlay();
  };

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.recipientUid === member?.uid
  );
  const acceptedFriendUids = new Set(
    friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => (f.requesterUid === member?.uid ? f.recipientUid : f.requesterUid))
  );
  const pendingWithUid = new Set(
    friendships
      .filter((f) => f.status === 'pending')
      .map((f) => (f.requesterUid === member?.uid ? f.recipientUid : f.requesterUid))
  );

  const filteredDirectory = members.filter((m) =>
    `${m.displayName} ${m.grade}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const friendsList = members.filter((m) => acceptedFriendUids.has(m.uid));

  if (!isApproved) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Club Friends & Student Directory
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Connect with fellow IBA Public School Sukkur chess players, see who is online right now, and launch 1-click friendly or rated matches once your club membership is approved.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-blue-600 text-white font-display font-bold text-sm"
          >
            Sign In / Apply for Membership
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Club Community
          </p>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            Friends & Online Students
          </h1>
          <p className="text-sm text-slate-600">
            Live online presence, friend requests, and instant student match challenges.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSocialData}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 self-start"
        >
          Refresh Roster
        </button>
      </div>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 space-y-3">
          <h2 className="font-display font-bold text-base text-amber-950">
            Pending Friend Requests ({incomingRequests.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {incomingRequests.map((req) => (
              <div key={req.id} className="bg-white rounded-2xl border border-amber-200 p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-sm text-slate-900">{req.requesterName}</p>
                  <p className="text-xs text-slate-500">Wants to add you</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => respondRequest(req, 'accepted')}
                    className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                    title="Accept"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => respondRequest(req, 'declined')}
                    className="p-2 rounded-xl bg-rose-100 text-rose-700 hover:bg-rose-200"
                    title="Decline"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Friends List */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            My Friends ({friendsList.length})
          </h2>
          {friendsList.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
              You haven’t added any club friends yet. Send a request to classmates in the Club Directory!
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {friendsList.map((f) => {
                const isOnline = onlineUidSet.has(f.uid);
                return (
                  <div key={f.uid} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(f)}
                      className="text-left"
                    >
                      <p className="font-semibold text-sm text-slate-900">
                        {f.displayName}{' '}
                        <span className="font-mono text-xs text-blue-700">({Math.round(f.elo)})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {f.grade} ·{' '}
                        <span className={isOnline ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                          {isOnline ? 'Online' : 'Offline'}
                        </span>
                      </p>
                    </button>
                    {isOnline ? (
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={() => handleChallenge(f.uid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
                      >
                        <Swords className="w-3.5 h-3.5" /> Challenge
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(f)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold"
                      >
                        Profile
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected Student Stats Drawer */}
          {selectedStudent && (
            <div className="mt-4 p-4 rounded-2xl bg-slate-900 text-white space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-display font-bold text-base">{selectedStudent.displayName}</p>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <p className="text-xs text-blue-200">
                {selectedStudent.grade} · Role: {selectedStudent.role.toUpperCase()}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center tabular-nums">
                <div className="bg-white/10 rounded-xl p-2">
                  <p className="text-[10px] text-slate-300">Rating</p>
                  <p className="font-mono font-bold text-sm">{Math.round(selectedStudent.elo)}</p>
                </div>
                <div className="bg-white/10 rounded-xl p-2">
                  <p className="text-[10px] text-slate-300">Games</p>
                  <p className="font-mono font-bold text-sm">{selectedStudent.gamesPlayed}</p>
                </div>
                <div className="bg-white/10 rounded-xl p-2">
                  <p className="text-[10px] text-slate-300">XP</p>
                  <p className="font-mono font-bold text-sm">{selectedStudent.xp}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full Approved Club Directory */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Verified Club Students
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student or grade..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading approved students...</div>
          ) : filteredDirectory.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
              No matching approved students found yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto pr-1">
              {filteredDirectory.map((stu) => {
                const isOnline = onlineUidSet.has(stu.uid);
                const isFriend = acceptedFriendUids.has(stu.uid);
                const isPending = pendingWithUid.has(stu.uid);
                return (
                  <div key={stu.uid} className="py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm text-slate-900">
                        {stu.displayName}{' '}
                        <span className="font-mono text-xs text-blue-700">({Math.round(stu.elo)})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {stu.grade} ·{' '}
                        <span className={isOnline ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                          {isOnline ? 'Online' : 'Offline'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isOnline && (
                        <button
                          type="button"
                          onClick={() => handleChallenge(stu.uid)}
                          className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
                        >
                          Challenge
                        </button>
                      )}
                      {!isFriend && !isPending && (
                        <button
                          type="button"
                          onClick={() => sendFriendRequest(stu)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Add Friend
                        </button>
                      )}
                      {isPending && (
                        <span className="text-xs font-semibold text-amber-600 px-2">Pending</span>
                      )}
                      {isFriend && (
                        <span className="text-xs font-bold text-emerald-700 px-2">Friend</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
