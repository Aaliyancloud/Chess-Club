import { Timestamp } from 'firebase/firestore';

export type MemberRole = 'student' | 'coach' | 'admin';
export type MemberStatus = 'approved' | 'suspended';

export interface MemberPublicProfile {
  uid: string;
  displayName: string;
  grade: string;
  section?: string;
  role: MemberRole;
  status: MemberStatus;
  elo: number;
  blitzElo?: number;
  rapidElo?: number;
  classicalElo?: number;
  ratingRd: number;
  ratingVol?: number;
  gamesPlayed: number;
  wins?: number;
  losses?: number;
  draws?: number;
  xp: number;
  streak: number;
  puzzlesSolved: number;
  puzzleStreak?: number;
  lessonsCompleted?: string[];
  openingsCompleted?: string[];
  achievements?: string[];
  avatarAccent?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MemberPrivateInfo {
  uid: string;
  email: string;
  rollNumber: string;
  notifyDailyPuzzle?: boolean;
  notifyFriendRequests?: boolean;
  notifyMatches?: boolean;
  notifyTournaments?: boolean;
  notifyHomework?: boolean;
  updatedAt?: Timestamp;
}

export interface MembershipApplication {
  uid: string;
  displayName: string;
  email: string;
  rollNumber: string;
  grade: string;
  section?: string;
  experience: 'beginner' | 'intermediate' | 'advanced';
  motivation?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FriendshipRecord {
  id: string;
  requesterUid: string;
  recipientUid: string;
  requesterName: string;
  recipientName: string;
  participants: string[];
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TournamentRecord {
  id: string;
  title: string;
  format: 'swiss' | 'knockout' | 'round_robin' | 'class_vs_class';
  durationType: 'one_day' | 'two_days' | 'three_days' | 'custom';
  startDate: string;
  endDate: string;
  roundsCount: number;
  timeControlLabel: string;
  gameDurationMinutes: number;
  restMinutes: number;
  venue: string;
  status: 'upcoming' | 'active' | 'completed';
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TournamentEntryRecord {
  uid: string;
  displayName: string;
  grade: string;
  elo: number;
  score: number;
  approved: boolean;
  createdAt?: Timestamp;
}

export interface HomeworkRecord {
  id: string;
  title: string;
  description: string;
  taskType: 'puzzle' | 'opening' | 'tactic' | 'position' | 'analysis';
  fen: string;
  expectedMove?: string;
  assignedToUid: string;
  coachUid: string;
  coachName: string;
  dueDate: string;
  createdAt?: Timestamp;
}

export interface HomeworkSubmissionRecord {
  uid: string;
  studentName: string;
  moveOrPgn: string;
  notes?: string;
  status: 'submitted' | 'reviewed';
  feedback?: string;
  score?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  category: 'club' | 'tournament' | 'physical_meet' | 'academy';
  authorName: string;
  authorUid: string;
  createdAt?: Timestamp;
}

export interface PhysicalClubRecord {
  id: string;
  sessionDate: string;
  topic: string;
  attendeesCount: number;
  whiteName?: string;
  blackName?: string;
  result: '1-0' | '0-1' | '1/2-1/2' | 'session';
  notes?: string;
  recordedBy: string;
  createdAt?: Timestamp;
}

export interface GameRecord {
  id: string;
  whiteUid: string;
  blackUid: string;
  participants?: string[];
  whiteName: string;
  blackName: string;
  mode: 'multiplayer' | 'computer' | 'friend' | 'private';
  timeControl: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  pgn: string;
  finalFen: string;
  movesCount: number;
  createdAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  senderUid: string;
  type:
    | 'daily_puzzle'
    | 'friend_request'
    | 'match_invite'
    | 'tournament'
    | 'membership'
    | 'achievement'
    | 'rating'
    | 'homework'
    | 'announcement';
  title: string;
  body: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  target: string;
  details: string;
  createdAt?: Timestamp;
}

export interface TimeControlConfig {
  category: 'bullet' | 'blitz' | 'rapid' | 'classical' | 'custom';
  label: string;
  initialSec: number;
  incrementSec: number;
  delaySec: number;
}

export interface OnlinePlayer {
  uid: string;
  displayName: string;
  elo: number;
  rd: number;
  vol: number;
  grade: string;
}

export interface LiveMultiplayerRoom {
  roomCode: string;
  visibility: 'open' | 'private';
  rated: boolean;
  timeControl: TimeControlConfig;
  white: OnlinePlayer | null;
  black: OnlinePlayer | null;
  fen: string;
  pgn: string;
  moves: string[];
  lastMove: { from: string; to: string } | null;
  status: 'waiting' | 'active' | 'finished';
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  reason: string | null;
  whiteTimeMs: number;
  blackTimeMs: number;
  serverTimestamp: number;
  drawOfferedBy: 'w' | 'b' | null;
  rematchRequestedBy: string[];
  ratingDeltas: {
    white?: { newRating: number; newRd: number; newVol: number; delta: number };
    black?: { newRating: number; newRd: number; newVol: number; delta: number };
  } | null;
}

export interface MatchInvite {
  roomCode: string;
  fromUid: string;
  fromName: string;
  fromElo: number;
  timeControl: TimeControlConfig;
  rated: boolean;
}
