import { MemberPublicProfile } from '../types/club';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  colorClass: string;
  check: (member: MemberPublicProfile, tournamentEntriesCount?: number) => boolean;
}

export const CLUB_ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-victory',
    title: 'First Victory',
    description: 'Win your first recorded chess match in the club.',
    xpBonus: 50,
    colorClass: 'bg-[#263C32] text-[#C6A56B]',
    check: (m) => (m.wins || 0) >= 1,
  },
  {
    id: 'puzzle-starter',
    title: 'Puzzle Starter',
    description: 'Solve 10 verified chess puzzles.',
    xpBonus: 40,
    colorClass: 'bg-[#C6A56B] text-[#1A2B23]',
    check: (m) => m.puzzlesSolved >= 10,
  },
  {
    id: 'tactical-mind',
    title: 'Tactical Mind',
    description: 'Solve 50 chess puzzles across mate and tactical themes.',
    xpBonus: 120,
    colorClass: 'bg-[#3B5949] text-[#F5F2EA]',
    check: (m) => m.puzzlesSolved >= 50,
  },
  {
    id: 'opening-explorer',
    title: 'Opening Explorer',
    description: 'Complete 5 classical openings in the Opening Library.',
    xpBonus: 60,
    colorClass: 'bg-[#86664D] text-[#F5F2EA]',
    check: (m) => (m.openingsCompleted?.length || 0) >= 5,
  },
  {
    id: 'seven-day-streak',
    title: 'Seven-Day Streak',
    description: 'Maintain a 7-day learning or daily puzzle streak.',
    xpBonus: 80,
    colorClass: 'bg-[#9EAA91] text-[#1A2B23]',
    check: (m) => m.streak >= 7 || (m.puzzleStreak || 0) >= 7,
  },
  {
    id: 'academy-graduate',
    title: 'Academy Scholar',
    description: 'Complete at least 10 interactive lessons in the Academy.',
    xpBonus: 90,
    colorClass: 'bg-[#263C32] text-[#F5F2EA]',
    check: (m) => (m.lessonsCompleted?.length || 0) >= 10,
  },
  {
    id: 'tournament-player',
    title: 'Tournament Player',
    description: 'Enter an official IBA Evening Chess Club tournament.',
    xpBonus: 60,
    colorClass: 'bg-[#86664D] text-[#C6A56B]',
    check: (_m, tCount = 0) => tCount >= 1,
  },
  {
    id: 'chess-master',
    title: 'Club Master',
    description: 'Reach an established club rating of 1600+ with 8+ games played.',
    xpBonus: 200,
    colorClass: 'bg-[#1A2B23] text-[#C6A56B]',
    check: (m) => m.elo >= 1600 && m.gamesPlayed >= 8,
  },
];

export function evaluateNewAchievements(
  member: MemberPublicProfile,
  tournamentEntriesCount = 0
): AchievementDef[] {
  const existing = new Set(member.achievements || []);
  return CLUB_ACHIEVEMENTS.filter(
    (ach) => !existing.has(ach.id) && ach.check(member, tournamentEntriesCount)
  );
}

export function getPlayerLevel(xp: number): { level: number; title: string; nextLevelXp: number; progressPct: number } {
  const thresholds = [
    { level: 1, xp: 0, title: 'Pawn Initiate' },
    { level: 2, xp: 100, title: 'Board Explorer' },
    { level: 3, xp: 250, title: 'Knight Challenger' },
    { level: 4, xp: 500, title: 'Bishop Tactician' },
    { level: 5, xp: 850, title: 'Rook Strategist' },
    { level: 6, xp: 1300, title: 'Club Candidate' },
    { level: 7, xp: 2000, title: 'Sukkur Grand Tactician' },
  ];
  let current = thresholds[0];
  let next = thresholds[1];
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i].xp) {
      current = thresholds[i];
      next = thresholds[i + 1] || { level: thresholds[i].level + 1, xp: thresholds[i].xp + 1000, title: 'Club Legend' };
    }
  }
  const span = Math.max(1, next.xp - current.xp);
  const progressPct = Math.min(100, Math.round(((xp - current.xp) / span) * 100));
  return { level: current.level, title: current.title, nextLevelXp: next.xp, progressPct };
}
