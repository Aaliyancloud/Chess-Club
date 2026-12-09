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
        <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EAE5D9] text-[#263C32] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#263C32]">
            Club Friends &amp; Student Directory
          </h1>
          <p className="text-sm text-[#585D55] leading-relaxed">
            Connect with fellow IBA Public School Sukkur chess players, see who is online right now, and launch 1-click friendly or rated matches once your club membership is approved.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="btn-tactile px-6 py-3 rounded-2xl bg-[#263C32] text-[#F5F2EA] font-display font-bold text-sm"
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
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#86664D]">
            Club Community
          </p>
          <h1 className="font-display text-3xl font-bold text-[#263C32] mt-0.5">
            Friends &amp; Online Students
          </h1>
          <p className="text-sm text-[#585D55]">
            Live online presence, friend requests, and instant student match challenges.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSocialData}
          className="px-4 py-2 rounded-xl bg-[#FAF8F3] border border-[#D9D2C3] text-xs font-bold text-[#263C32] hover:bg-[#EAE5D9] self-start"
        >
          Refresh Roster
        </button>
      </div>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <div className="bg-[#EAE5D9] border border-[#C6A56B] rounded-3xl p-5 space-y-3">
          <h2 className="font-display font-bold text-base text-[#263C32]">
            Pending Friend Requests ({incomingRequests.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {incomingRequests.map((req) => (
              <div key={req.id} className="bg-[#FAF8F3] rounded-2xl border border-[#D9D2C3] p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-sm text-[#263C32]">{req.requesterName}</p>
                  <p className="text-xs text-[#585D55]">Wants to add you</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => respondRequest(req, 'accepted')}
                    className="p-2 rounded-xl bg-[#263C32] text-[#F5F2EA] hover:bg-[#1A2B23]"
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
        <div className="lg:col-span-5 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#86664D]" />
            My Friends ({friendsList.length})
          </h2>
          {friendsList.length === 0 ? (
            <div className="p-6 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] text-xs text-[#585D55]">
              You haven’t added any club friends yet. Send a request to classmates in the Club Directory.
            </div>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60">
              {friendsList.map((f) => {
                const isOnline = onlineUidSet.has(f.uid);
                return (
                  <div key={f.uid} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(f)}
                      className="text-left"
                    >
                      <p className="font-semibold text-sm text-[#263C32]">
                        {f.displayName}{' '}
                        <span className="font-mono text-xs text-[#86664D]">({Math.round(f.elo)})</span>
                      </p>
                      <p className="text-xs text-[#585D55]">
                        {f.grade} ·{' '}
                        <span className={isOnline ? 'text-[#263C32] font-bold' : 'text-[#585D55]/70'}>
                          {isOnline ? 'Online' : 'Offline'}
                        </span>
                      </p>
                    </button>
                    {isOnline ? (
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={() => handleChallenge(f.uid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] text-xs font-bold"
                      >
                        <Swords className="w-3.5 h-3.5" /> Challenge
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(f)}
                        className="px-3 py-1.5 rounded-xl bg-[#EAE5D9] text-[#263C32] text-xs font-semibold"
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
            <div className="mt-4 p-4 rounded-2xl bg-[#263C32] text-[#F5F2EA] space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-display font-bold text-base">{selectedStudent.displayName}</p>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="text-xs text-[#C6A56B] hover:underline"
                >
                  Close
                </button>
              </div>
              <p className="text-xs text-[#EAE5D9]">
                {selectedStudent.grade} · Role: {selectedStudent.role.toUpperCase()}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center tabular-nums">
                <div className="bg-[#1A2B23] rounded-xl p-2">
                  <p className="text-[10px] text-[#9EAA91]">Rating</p>
                  <p className="font-mono font-bold text-sm">{Math.round(selectedStudent.elo)}</p>
                </div>
                <div className="bg-[#1A2B23] rounded-xl p-2">
                  <p className="text-[10px] text-[#9EAA91]">Games</p>
                  <p className="font-mono font-bold text-sm">{selectedStudent.gamesPlayed}</p>
                </div>
                <div className="bg-[#1A2B23] rounded-xl p-2">
                  <p className="text-[10px] text-[#9EAA91]">XP</p>
                  <p className="font-mono font-bold text-sm">{selectedStudent.xp}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full Approved Club Directory */}
        <div className="lg:col-span-7 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#86664D]" />
              Verified Club Students
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#585D55] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student or grade..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#263C32]"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#585D55]">Loading approved students...</div>
          ) : filteredDirectory.length === 0 ? (
            <div className="p-8 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] text-xs text-[#585D55]">
              No matching approved students found yet.
            </div>
          ) : (
            <div className="divide-y divide-[#D9D2C3]/60 max-h-[520px] overflow-y-auto pr-1">
              {filteredDirectory.map((stu) => {
                const isOnline = onlineUidSet.has(stu.uid);
                const isFriend = acceptedFriendUids.has(stu.uid);
                const isPending = pendingWithUid.has(stu.uid);
                return (
                  <div key={stu.uid} className="py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm text-[#263C32]">
                        {stu.displayName}{' '}
                        <span className="font-mono text-xs text-[#86664D]">({Math.round(stu.elo)})</span>
                      </p>
                      <p className="text-xs text-[#585D55]">
                        {stu.grade} ·{' '}
                        <span className={isOnline ? 'text-[#263C32] font-bold' : 'text-[#585D55]/70'}>
                          {isOnline ? 'Online' : 'Offline'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isOnline && (
                        <button
                          type="button"
                          onClick={() => handleChallenge(stu.uid)}
                          className="px-3 py-1.5 rounded-xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] text-xs font-bold"
                        >
                          Challenge
                        </button>
                      )}
                      {!isFriend && !isPending && (
                        <button
                          type="button"
                          onClick={() => sendFriendRequest(stu)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAE5D9] hover:bg-[#DFD8C8] text-[#263C32] text-xs font-bold"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Add Friend
                        </button>
                      )}
                      {isPending && (
                        <span className="text-xs font-semibold text-[#86664D] px-2">Pending</span>
                      )}
                      {isFriend && (
                        <span className="text-xs font-bold text-[#263C32] px-2">Friend</span>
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
