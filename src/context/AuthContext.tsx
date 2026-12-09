import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  addDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  MemberPublicProfile,
  MemberPrivateInfo,
  MembershipApplication,
  NotificationItem,
  OnlinePlayer,
  LiveMultiplayerRoom,
  MatchInvite,
} from '../types/club';
import { evaluateNewAchievements } from '../data/achievements';

const PRIMARY_ADMIN_EMAIL = 'aaliyanawan.56@gmail.com';

export interface OpenRoomSummary {
  roomCode: string;
  hostName: string;
  hostElo: number;
  timeControl: {
    category: string;
    label: string;
    initialSec: number;
    incrementSec: number;
    delaySec: number;
  };
  rated: boolean;
  createdAt: number;
}

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  member: MemberPublicProfile | null;
  privateInfo: MemberPrivateInfo | null;
  application: MembershipApplication | null;
  isApproved: boolean;
  isAdmin: boolean;
  isCoach: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  submitApplication: (data: {
    displayName: string;
    rollNumber: string;
    grade: string;
    section: string;
    experience: 'beginner' | 'intermediate' | 'advanced';
    motivation: string;
  }) => Promise<void>;
  updateProgress: (patch: Partial<MemberPublicProfile>, tournamentCount?: number) => Promise<string[]>;
  updateNotificationPrefs: (prefs: Partial<MemberPrivateInfo>) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
  // Real-time WebSocket multiplayer & presence
  wsConnected: boolean;
  onlinePlayers: OnlinePlayer[];
  openRooms: OpenRoomSummary[];
  activeRoom: LiveMultiplayerRoom | null;
  pendingInvite: MatchInvite | null;
  wsError: string | null;
  clearWsError: () => void;
  dismissInvite: () => void;
  sendWs: (payload: Record<string, unknown>) => void;
  setActiveRoom: (room: LiveMultiplayerRoom | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [member, setMember] = useState<MemberPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<MemberPrivateInfo | null>(null);
  const [application, setApplication] = useState<MembershipApplication | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Real-time WebSocket state
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<LiveMultiplayerRoom | null>(null);
  const [pendingInvite, setPendingInvite] = useState<MatchInvite | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);

  const memberRef = useRef<MemberPublicProfile | null>(null);
  memberRef.current = member;

  // Bootstrap initial primary admin if email matches
  const ensurePrimaryAdminDoc = useCallback(async (user: User) => {
    if (user.email !== PRIMARY_ADMIN_EMAIL || !user.emailVerified) return;
    try {
      const adminDocRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminDocRef);
      if (!adminSnap.exists()) {
        await setDoc(adminDocRef, {
          uid: user.uid,
          email: user.email,
          roleTitle: 'President',
          createdAt: serverTimestamp(),
        });
      }
      const memberDocRef = doc(db, 'members', user.uid);
      const memberSnap = await getDoc(memberDocRef);
      if (!memberSnap.exists()) {
        await setDoc(memberDocRef, {
          uid: user.uid,
          displayName: user.displayName || 'Aaliyan Awan',
          grade: 'President',
          section: 'Club Executive',
          role: 'admin',
          status: 'approved',
          elo: 1500,
          blitzElo: 1500,
          rapidElo: 1500,
          classicalElo: 1500,
          ratingRd: 200,
          ratingVol: 0.06,
          gamesPlayed: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          xp: 120,
          streak: 1,
          puzzlesSolved: 0,
          puzzleStreak: 0,
          lessonsCompleted: [],
          openingsCompleted: [],
          achievements: [],
          avatarAccent: 'cobalt',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error('Admin bootstrap check:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await ensurePrimaryAdminDoc(user);
      } else {
        setMember(null);
        setPrivateInfo(null);
        setApplication(null);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensurePrimaryAdminDoc]);

  // Listen to member profile, private info, application, and notifications when signed in
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubMember = onSnapshot(
      doc(db, 'members', uid),
      (snap) => {
        setMember(snap.exists() ? (snap.data() as MemberPublicProfile) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `members/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'members', uid, 'private', 'info'),
      (snap) => {
        setPrivateInfo(snap.exists() ? (snap.data() as MemberPrivateInfo) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `members/${uid}/private/info`)
    );

    const unsubApp = onSnapshot(
      doc(db, 'applications', uid),
      (snap) => {
        setApplication(snap.exists() ? (snap.data() as MembershipApplication) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `applications/${uid}`)
    );

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', uid),
      limit(30)
    );
    const unsubNotif = onSnapshot(
      notifQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as NotificationItem))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubMember();
      unsubPrivate();
      unsubApp();
      unsubNotif();
    };
  }, [authReady, firebaseUser]);

  const isApproved = Boolean(member && member.status === 'approved');
  const isAdmin = Boolean(
    (firebaseUser?.email === PRIMARY_ADMIN_EMAIL && firebaseUser?.emailVerified) ||
      (isApproved && member?.role === 'admin')
  );
  const isCoach = Boolean(isApproved && (member?.role === 'coach' || member?.role === 'admin'));

  // Connect real-time WebSocket when approved member is signed in
  useEffect(() => {
    if (!firebaseUser || !isApproved || !member) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      setOnlinePlayers([]);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = async () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = async () => {
        if (cancelled) {
          ws.close();
          return;
        }
        try {
          const token = await firebaseUser.getIdToken();
          const current = memberRef.current;
          ws.send(
            JSON.stringify({
              type: 'auth',
              token,
              profile: {
                displayName: current?.displayName || firebaseUser.displayName || 'Student',
                elo: current?.elo || 1200,
                rd: current?.ratingRd || 350,
                vol: current?.ratingVol || 0.06,
                grade: current?.grade || 'Student',
              },
            })
          );
        } catch {
          // ignore
        }
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'auth:ok') {
            setWsConnected(true);
            setWsError(null);
          } else if (msg.type === 'presence:list') {
            setOnlinePlayers(msg.users || []);
          } else if (msg.type === 'rooms:list') {
            setOpenRooms(msg.rooms || []);
          } else if (
            msg.type === 'room:created' ||
            msg.type === 'room:state' ||
            msg.type === 'room:rematch_ready'
          ) {
            setActiveRoom(msg.room);
          } else if (msg.type === 'match:invite') {
            setPendingInvite(msg as MatchInvite);
          } else if (msg.type === 'error' || msg.type === 'auth:error') {
            setWsError(msg.error || 'Connection issue');
          }
        } catch {
          // ignore malformed packet
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [firebaseUser?.uid, isApproved]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    } else {
      setWsError('Live match server is reconnecting. Please wait a second.');
    }
  }, []);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signOut = async () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setActiveRoom(null);
    await firebaseSignOut(auth);
  };

  const submitApplication = async (data: {
    displayName: string;
    rollNumber: string;
    grade: string;
    section: string;
    experience: 'beginner' | 'intermediate' | 'advanced';
    motivation: string;
  }) => {
    if (!firebaseUser) throw new Error('Must be signed in.');
    const uid = firebaseUser.uid;
    try {
      await setDoc(doc(db, 'applications', uid), {
        uid,
        displayName: data.displayName.trim(),
        email: firebaseUser.email || '',
        rollNumber: data.rollNumber.trim(),
        grade: data.grade.trim(),
        section: data.section.trim(),
        experience: data.experience,
        motivation: data.motivation.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `applications/${uid}`);
    }
  };

  const updateProgress = async (
    patch: Partial<MemberPublicProfile>,
    tournamentCount = 0
  ): Promise<string[]> => {
    if (!firebaseUser || !member || !isApproved) return [];
    const uid = firebaseUser.uid;
    const merged: MemberPublicProfile = { ...member, ...patch };
    const newlyUnlocked = evaluateNewAchievements(merged, tournamentCount);
    const unlockedIds = newlyUnlocked.map((a) => a.id);
    const bonusXp = newlyUnlocked.reduce((sum, a) => sum + a.xpBonus, 0);

    const finalAchievements = Array.from(
      new Set([...(merged.achievements || []), ...unlockedIds])
    );

    const cleanPatch: Record<string, unknown> = {
      ...patch,
      achievements: finalAchievements,
      xp: (merged.xp || 0) + bonusXp,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(doc(db, 'members', uid), cleanPatch);
      for (const ach of newlyUnlocked) {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: uid,
          senderUid: uid,
          type: 'achievement',
          title: `Achievement Unlocked: ${ach.title}`,
          body: `${ach.description} (+${ach.xpBonus} XP)`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }
      return unlockedIds;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${uid}`);
    }
  };

  const updateNotificationPrefs = async (prefs: Partial<MemberPrivateInfo>) => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    try {
      await setDoc(
        doc(db, 'members', uid, 'private', 'info'),
        {
          uid,
          email: firebaseUser.email || privateInfo?.email || '',
          rollNumber: privateInfo?.rollNumber || 'N/A',
          ...prefs,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${uid}/private/info`);
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const getIdToken = async () => {
    if (!firebaseUser) return null;
    return firebaseUser.getIdToken();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        member,
        privateInfo,
        application,
        isApproved,
        isAdmin,
        isCoach,
        notifications,
        unreadCount,
        signInWithGoogle,
        signOut,
        submitApplication,
        updateProgress,
        updateNotificationPrefs,
        markNotificationRead,
        getIdToken,
        wsConnected,
        onlinePlayers,
        openRooms,
        activeRoom,
        pendingInvite,
        wsError,
        clearWsError: () => setWsError(null),
        dismissInvite: () => setPendingInvite(null),
        sendWs,
        setActiveRoom,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
