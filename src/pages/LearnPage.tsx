import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { motion } from 'motion/react';
import {
  GraduationCap,
  BookOpen,
  Award,
  ClipboardList,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Star,
  UserCheck,
  Crown,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ACADEMY_LESSONS, AcademyLesson } from '../data/lessons';
import { CHESS_OPENINGS, ChessOpening } from '../data/openings';
import { MASTER_CLASSES, MasterClassProfile } from '../data/masterClasses';
import { Board2D } from '../components/chess/Board2D';
import { PieceMasteryShowcase } from '../components/home/PieceMasteryShowcase';
import { HomeworkRecord, HomeworkSubmissionRecord, MemberPublicProfile } from '../types/club';
import { chessAudio } from '../utils/chessAudio';

interface LearnPageProps {
  onOpenAuthModal: () => void;
}

export const LearnPage: React.FC<LearnPageProps> = ({ onOpenAuthModal }) => {
  const { member, isApproved, isCoach, updateProgress } = useAuth();

  const [subTab, setSubTab] = useState<'academy' | 'pieces' | 'openings' | 'masters' | 'homework'>('academy');

  // -------------------- ACADEMY LESSON RUNNER STATE --------------------
  const [selectedLevel, setSelectedLevel] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [activeLesson, setActiveLesson] = useState<AcademyLesson | null>(null);
  const [lessonStage, setLessonStage] = useState<'steps' | 'challenge' | 'quiz' | 'complete'>('steps');
  const [stepIdx, setStepIdx] = useState(0);
  const [challengeFen, setChallengeFen] = useState('');
  const [challengeFeedback, setChallengeFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedQuizIdx, setSelectedQuizIdx] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(false);

  // -------------------- OPENING LIBRARY STATE --------------------
  const [activeOpening, setActiveOpening] = useState<ChessOpening>(CHESS_OPENINGS[0]);
  const [openingPly, setOpeningPly] = useState(0);
  const [openingPracticeMode, setOpeningPracticeMode] = useState(false);
  const [openingPracticeFen, setOpeningPracticeFen] = useState(CHESS_OPENINGS[0].practiceFen);
  const [openingPracticeMsg, setOpeningPracticeMsg] = useState<string | null>(null);

  // -------------------- MASTER CLASS STATE --------------------
  const [activeMaster, setActiveMaster] = useState<MasterClassProfile>(MASTER_CLASSES[0]);
  const [masterPly, setMasterPly] = useState(0);
  const [masterQuizChoice, setMasterQuizChoice] = useState<number | null>(null);
  const [masterTacticSolved, setMasterTacticSolved] = useState(false);
  const [masterTacticMsg, setMasterTacticMsg] = useState<string | null>(null);

  // -------------------- COACHES & HOMEWORK STATE --------------------
  const [coaches, setCoaches] = useState<MemberPublicProfile[]>([]);
  const [homeworkList, setHomeworkList] = useState<HomeworkRecord[]>([]);
  const [mySubmissions, setMySubmissions] = useState<Record<string, HomeworkSubmissionRecord>>({});
  const [selectedHw, setSelectedHw] = useState<HomeworkRecord | null>(null);
  const [hwMoveInput, setHwMoveInput] = useState('');
  const [hwNotesInput, setHwNotesInput] = useState('');
  const [hwStatusMsg, setHwStatusMsg] = useState<string | null>(null);

  const completedLessons = new Set(member?.lessonsCompleted || []);
  const completedOpenings = new Set(member?.openingsCompleted || []);

  const filteredLessons = useMemo(() => {
    if (selectedLevel === 'All') return ACADEMY_LESSONS;
    return ACADEMY_LESSONS.filter((l) => l.level === selectedLevel);
  }, [selectedLevel]);

  const startLesson = (lesson: AcademyLesson) => {
    setActiveLesson(lesson);
    setLessonStage('steps');
    setStepIdx(0);
    setChallengeFen(lesson.challengeFen);
    setChallengeFeedback(null);
    setSelectedQuizIdx(null);
    setQuizCorrect(false);
  };

  const handleLessonBoardMove = (move: { from: string; to: string; promotion?: string }) => {
    if (!activeLesson || lessonStage !== 'challenge') return false;
    const uci = `${move.from}${move.to}${move.promotion || ''}`;
    const matched = activeLesson.challengeAnswerUci.includes(uci);
    if (matched) {
      const next = new Chess(challengeFen);
      try {
        next.move(move);
        setChallengeFen(next.fen());
      } catch {
        return false;
      }
      chessAudio.success();
      setChallengeFeedback({ ok: true, text: activeLesson.challengeSuccessText });
      return true;
    } else {
      chessAudio.error();
      setChallengeFeedback({
        ok: false,
        text: 'Not quite that move—read the prompt carefully and look for the active square!',
      });
      return false;
    }
  };

  const finishLesson = async () => {
    if (!activeLesson) return;
    setLessonStage('complete');
    chessAudio.success();
    if (isApproved && member && !completedLessons.has(activeLesson.id)) {
      await updateProgress({
        lessonsCompleted: [...(member.lessonsCompleted || []), activeLesson.id],
        xp: (member.xp || 0) + activeLesson.xp,
      });
    }
  };

  const openingBoardData = useMemo(() => {
    const chess = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < openingPly && i < activeOpening.moves.length; i++) {
      const m = chess.move(activeOpening.moves[i]);
      if (m) lastMove = { from: m.from, to: m.to };
    }
    return { fen: chess.fen(), lastMove };
  }, [activeOpening, openingPly]);

  const handleSelectOpening = (op: ChessOpening) => {
    setActiveOpening(op);
    setOpeningPly(0);
    setOpeningPracticeMode(false);
    setOpeningPracticeFen(op.practiceFen);
    setOpeningPracticeMsg(null);
  };

  const handleOpeningPracticeMove = (move: { from: string; to: string; promotion?: string }) => {
    const uci = `${move.from}${move.to}${move.promotion || ''}`;
    if (uci === activeOpening.practiceBestUci) {
      const next = new Chess(openingPracticeFen);
      next.move(move);
      setOpeningPracticeFen(next.fen());
      setOpeningPracticeMsg(`Correct! You played the hallmark ${activeOpening.name} move (+25 XP).`);
      chessAudio.success();
      if (isApproved && member && !completedOpenings.has(activeOpening.id)) {
        void updateProgress({
          openingsCompleted: [...(member.openingsCompleted || []), activeOpening.id],
          xp: (member.xp || 0) + 25,
        });
      }
      return true;
    }
    chessAudio.error();
    setOpeningPracticeMsg('Good try! Look for the thematic move explained in the opening guide.');
    return false;
  };

  const masterBoardData = useMemo(() => {
    const chess = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < masterPly && i < activeMaster.famousGameMoves.length; i++) {
      const m = chess.move(activeMaster.famousGameMoves[i]);
      if (m) lastMove = { from: m.from, to: m.to };
    }
    return { fen: chess.fen(), lastMove };
  }, [activeMaster, masterPly]);

  useEffect(() => {
    if (subTab !== 'homework') return;
    const load = async () => {
      try {
        const qCoaches = query(
          collection(db, 'members'),
          where('status', '==', 'approved'),
          where('role', 'in', ['coach', 'admin'])
        );
        const cSnap = await getDocs(qCoaches);
        setCoaches(cSnap.docs.map((d) => d.data() as MemberPublicProfile));
      } catch {
        // ignore
      }

      if (isApproved && member) {
        try {
          const hwQuery = isCoach
            ? query(collection(db, 'homework'))
            : query(collection(db, 'homework'), where('assignedToUid', 'in', ['all', member.uid]));
          const hSnap = await getDocs(hwQuery);
          const list = hSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as HomeworkRecord))
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setHomeworkList(list);

          const subs: Record<string, HomeworkSubmissionRecord> = {};
          for (const hw of list) {
            const subSnap = await getDoc(doc(db, 'homework', hw.id, 'submissions', member.uid));
            if (subSnap.exists()) {
              subs[hw.id] = subSnap.data() as HomeworkSubmissionRecord;
            }
          }
          setMySubmissions(subs);
        } catch {
          // ignore
        }
      }
    };
    load();
  }, [subTab, isApproved, isCoach, member?.uid]);

  const handleSubmitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHw || !member || !isApproved) return;
    if (!hwMoveInput.trim()) return;
    setHwStatusMsg(null);
    try {
      await setDoc(doc(db, 'homework', selectedHw.id, 'submissions', member.uid), {
        uid: member.uid,
        studentName: member.displayName,
        moveOrPgn: hwMoveInput.trim(),
        notes: hwNotesInput.trim(),
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMySubmissions((prev) => ({
        ...prev,
        [selectedHw.id]: {
          uid: member.uid,
          studentName: member.displayName,
          moveOrPgn: hwMoveInput.trim(),
          notes: hwNotesInput.trim(),
          status: 'submitted',
        },
      }));
      setHwStatusMsg('Homework submitted! Your coach will review it soon.');
      chessAudio.success();
    } catch (err: unknown) {
      setHwStatusMsg(err instanceof Error ? err.message : 'Unable to submit homework.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-[#263C32] text-[#F5F2EA] p-6 sm:p-8 shadow-md border border-[#1A2B23]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
              IBA Chess Academy · Interactive Curriculum
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mt-1">
              Learn Chess Step by Step
            </h1>
            <p className="text-sm sm:text-base text-[#EAE5D9] mt-1.5">
              Follow the 24-unit guided path, explore the 3D Six-Piece Studio, study classic openings &amp; world champion legends, and complete club assignments.
            </p>
          </div>
          {isApproved && member && (
            <div className="bg-[#1A2B23] border border-[#C6A56B]/35 rounded-2xl px-5 py-3 text-center shrink-0 tabular-nums">
              <p className="text-xs text-[#EAE5D9] font-semibold">Lessons Completed</p>
              <p className="font-display text-2xl font-bold text-[#C6A56B]">
                {completedLessons.size} / {ACADEMY_LESSONS.length}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF8F3] border border-[#D9D2C3] rounded-2xl p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => {
            setSubTab('academy');
            setActiveLesson(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'academy' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
          }`}
        >
          <GraduationCap className="w-4 h-4" /> Academy Path (24 Units)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('pieces')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'pieces' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
          }`}
        >
          <Crown className="w-4 h-4" /> 6-Piece 3D Studio
        </button>
        <button
          type="button"
          onClick={() => setSubTab('openings')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'openings' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
          }`}
        >
          <BookOpen className="w-4 h-4" /> Opening Library ({CHESS_OPENINGS.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('masters')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'masters' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
          }`}
        >
          <Award className="w-4 h-4" /> Master Classes (4 Legends)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('homework')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'homework' ? 'bg-[#263C32] text-[#F5F2EA]' : 'text-[#585D55] hover:bg-[#EAE5D9]'
          }`}
        >
          <ClipboardList className="w-4 h-4" /> Coaches &amp; Homework
        </button>
      </div>

      {/* 1. ACADEMY PATH */}
      {subTab === 'academy' && (
        <div>
          {activeLesson ? (
            <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D2C3] pb-4">
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveLesson(null)}
                    className="text-xs font-bold text-[#86664D] hover:text-[#263C32] hover:underline inline-flex items-center gap-1 mb-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Back to Learning Path
                  </button>
                  <h2 className="font-display text-2xl font-bold text-[#263C32]">
                    Unit {activeLesson.unitNumber}: {activeLesson.title}
                  </h2>
                  <p className="text-xs text-[#585D55]">
                    {activeLesson.level} Track · +{activeLesson.xp} XP Reward
                  </p>
                </div>

                {/* Progress Indicator */}
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className={lessonStage === 'steps' ? 'text-[#263C32]' : 'text-[#86664D]'}>
                    1. Concept
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#D9D2C3]" />
                  <span
                    className={
                      lessonStage === 'challenge'
                        ? 'text-[#263C32]'
                        : lessonStage === 'quiz' || lessonStage === 'complete'
                        ? 'text-[#86664D]'
                        : 'text-[#585D55]/60'
                    }
                  >
                    2. Board Challenge
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#D9D2C3]" />
                  <span
                    className={
                      lessonStage === 'quiz'
                        ? 'text-[#263C32]'
                        : lessonStage === 'complete'
                        ? 'text-[#86664D]'
                        : 'text-[#585D55]/60'
                    }
                  >
                    3. Quick Quiz
                  </span>
                </div>
              </div>

              {lessonStage === 'steps' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-6">
                    <Board2D
                      fen={activeLesson.steps[stepIdx].fen}
                      highlightSquares={activeLesson.steps[stepIdx].highlightSquares}
                      boardTheme="walnut"
                      interactive={false}
                      onMove={() => false}
                    />
                  </div>
                  <div className="lg:col-span-6 space-y-5">
                    <div className="bg-[#EAE5D9]/65 rounded-2xl border border-[#D9D2C3] p-5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#86664D] mb-1">
                        Concept {stepIdx + 1} of {activeLesson.steps.length}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#263C32] mb-2">
                        {activeLesson.steps[stepIdx].title}
                      </h3>
                      <p className="text-sm text-[#292D29] leading-relaxed">
                        {activeLesson.steps[stepIdx].explanation}
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        disabled={stepIdx === 0}
                        onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                        className="px-4 py-2.5 rounded-xl border border-[#D9D2C3] bg-white text-xs font-bold text-[#263C32] disabled:opacity-40"
                      >
                        Previous
                      </button>
                      {stepIdx < activeLesson.steps.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setStepIdx((i) => i + 1)}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold shadow-[0_3px_0_#13201A]"
                        >
                          Next Step
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLessonStage('challenge')}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-[#C6A56B] text-[#1A2B23] text-xs font-bold shadow-[0_3px_0_#86664D]"
                        >
                          Try Interactive Challenge
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {lessonStage === 'challenge' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-6">
                    <Board2D
                      fen={challengeFen}
                      interactive={!challengeFeedback?.ok}
                      boardTheme="walnut"
                      onMove={handleLessonBoardMove}
                    />
                  </div>
                  <div className="lg:col-span-6 space-y-5">
                    <div className="rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] p-5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#86664D]">
                        Interactive Board Challenge
                      </p>
                      <p className="font-display font-bold text-lg text-[#263C32]">
                        {activeLesson.challengePrompt}
                      </p>
                    </div>

                    {challengeFeedback && (
                      <div
                        className={`p-4 rounded-2xl border text-sm font-medium ${
                          challengeFeedback.ok
                            ? 'bg-[#263C32] border-[#263C32] text-[#F5F2EA]'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        {challengeFeedback.text}
                      </div>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setChallengeFen(activeLesson.challengeFen);
                          setChallengeFeedback(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D9D2C3] bg-white text-xs font-bold text-[#263C32]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset Board
                      </button>
                      {challengeFeedback?.ok && (
                        <button
                          type="button"
                          onClick={() => setLessonStage('quiz')}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold shadow-[0_3px_0_#13201A]"
                        >
                          Continue to Final Quiz
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {lessonStage === 'quiz' && (
                <div className="max-w-xl mx-auto py-4 space-y-5">
                  <div className="rounded-2xl bg-[#EAE5D9] border border-[#D9D2C3] p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#86664D] mb-1">
                      Knowledge Check
                    </p>
                    <h3 className="font-display font-bold text-lg text-[#263C32]">
                      {activeLesson.quizQuestion}
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {activeLesson.quizOptions.map((opt, idx) => {
                      const isPicked = selectedQuizIdx === idx;
                      const isRight = idx === activeLesson.quizCorrectIndex;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setSelectedQuizIdx(idx);
                            if (isRight) {
                              setQuizCorrect(true);
                              chessAudio.success();
                            } else {
                              setQuizCorrect(false);
                              chessAudio.error();
                            }
                          }}
                          className={`w-full text-left px-4 py-3.5 rounded-2xl border text-sm font-semibold transition-colors ${
                            isPicked && isRight
                              ? 'bg-[#263C32] border-[#263C32] text-[#F5F2EA]'
                              : isPicked && !isRight
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-white border-[#D9D2C3] hover:bg-[#EAE5D9]/50 text-[#292D29]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizCorrect && (
                    <button
                      type="button"
                      onClick={finishLesson}
                      className="btn-tactile w-full py-3.5 rounded-2xl bg-[#C6A56B] text-[#1A2B23] font-display font-bold shadow-[0_4px_0_#86664D]"
                    >
                      Complete Unit &amp; Claim +{activeLesson.xp} XP
                    </button>
                  )}
                </div>
              )}

              {lessonStage === 'complete' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="max-w-md mx-auto text-center py-8 space-y-4"
                >
                  <div className="w-16 h-16 rounded-3xl bg-[#C6A56B] text-[#1A2B23] flex items-center justify-center mx-auto shadow-md">
                    <Star className="w-9 h-9 fill-[#1A2B23]" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#263C32]">
                    Unit {activeLesson.unitNumber} Complete
                  </h3>
                  <p className="text-sm text-[#585D55]">
                    {isApproved
                      ? `You mastered "${activeLesson.title}" and earned +${activeLesson.xp} XP toward your club profile.`
                      : `Great work mastering "${activeLesson.title}"! Sign in as an approved member to save XP and unlock achievement badges.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveLesson(null)}
                    className="btn-tactile px-6 py-3 rounded-2xl bg-[#263C32] text-[#F5F2EA] font-display font-bold text-sm"
                  >
                    Return to Academy Path
                  </button>
                </motion.div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        selectedLevel === lvl
                          ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                          : 'bg-[#FAF8F3] text-[#585D55] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#585D55]">
                  Every unit includes guided board diagrams, an interactive move challenge, and a quick quiz.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLessons.map((lesson, idx) => {
                  const done = completedLessons.has(lesson.id);
                  const levelColors =
                    lesson.level === 'Beginner'
                      ? 'bg-[#263C32] text-[#F5F2EA]'
                      : lesson.level === 'Intermediate'
                      ? 'bg-[#86664D] text-[#F5F2EA]'
                      : 'bg-[#C6A56B] text-[#1A2B23]';
                  return (
                    <motion.div
                      key={lesson.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(idx * 0.025, 0.3) }}
                      className={`bg-[#FAF8F3] rounded-3xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                        done ? 'border-[#C6A56B] bg-[#EAE5D9]/35' : 'border-[#D9D2C3]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span
                            className={`w-10 h-10 rounded-2xl ${levelColors} font-display font-bold text-sm flex items-center justify-center shadow-xs tabular-nums`}
                          >
                            {lesson.unitNumber}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#585D55]">
                              {lesson.level} · +{lesson.xp} XP
                            </span>
                            {done && <CheckCircle2 className="w-5 h-5 text-[#263C32]" />}
                          </div>
                        </div>
                        <h3 className="font-display font-bold text-lg text-[#263C32]">
                          {lesson.title}
                        </h3>
                        <p className="text-xs text-[#585D55] mt-1 leading-relaxed">
                          {lesson.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson)}
                        className={`btn-tactile mt-4 w-full py-2.5 rounded-xl font-display font-bold text-xs ${
                          done
                            ? 'bg-[#EAE5D9] text-[#263C32] hover:bg-[#DFD8C8] border border-[#C6A56B]/50'
                            : 'bg-[#263C32] text-[#F5F2EA] hover:bg-[#1A2B23]'
                        }`}
                      >
                        {done ? 'Practice Again' : 'Start Lesson'}
                      </button>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. SIX-PIECE 3D INTERACTIVE STUDIO */}
      {subTab === 'pieces' && <PieceMasteryShowcase />}

      {/* 3. OPENING LIBRARY */}
      {subTab === 'openings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-4 space-y-2">
            <h2 className="font-display font-bold text-base text-[#263C32] px-2 pt-1 pb-2">
              Classical &amp; Club Openings
            </h2>
            {CHESS_OPENINGS.map((op) => {
              const isSelected = activeOpening.id === op.id;
              const isDone = completedOpenings.has(op.id);
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => handleSelectOpening(op)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32] shadow-xs'
                      : 'bg-[#F5F2EA] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                  }`}
                >
                  <div>
                    <p className="font-display font-bold text-sm">{op.name}</p>
                    <p className={`text-[11px] ${isSelected ? 'text-[#C6A56B]' : 'text-[#585D55]'}`}>
                      ECO {op.eco} · {op.difficulty} · {op.side}
                    </p>
                  </div>
                  {isDone && (
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#C6A56B]' : 'text-[#263C32]'}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#86664D]">
                  ECO {activeOpening.eco} · {activeOpening.difficulty}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#263C32]">
                  {activeOpening.name}
                </h2>
                <p className="text-sm text-[#585D55] mt-0.5">{activeOpening.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpeningPracticeMode((p) => !p);
                  setOpeningPracticeFen(activeOpening.practiceFen);
                  setOpeningPracticeMsg(null);
                }}
                className={`btn-tactile px-4 py-2.5 rounded-xl text-xs font-bold ${
                  openingPracticeMode
                    ? 'bg-[#263C32] text-[#F5F2EA]'
                    : 'bg-[#C6A56B] text-[#1A2B23] shadow-[0_3px_0_#86664D]'
                }`}
              >
                {openingPracticeMode ? 'Back to Step-by-Step Guide' : 'Practice Key Move'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-6">
                {openingPracticeMode ? (
                  <Board2D
                    fen={openingPracticeFen}
                    orientation={activeOpening.side === 'Black' ? 'b' : 'w'}
                    interactive={!openingPracticeMsg?.startsWith('Correct')}
                    boardTheme="walnut"
                    onMove={handleOpeningPracticeMove}
                  />
                ) : (
                  <Board2D
                    fen={openingBoardData.fen}
                    orientation={activeOpening.side === 'Black' ? 'b' : 'w'}
                    lastMove={openingBoardData.lastMove}
                    interactive={false}
                    boardTheme="walnut"
                    onMove={() => false}
                  />
                )}

                {!openingPracticeMode && (
                  <div className="mt-3 flex items-center justify-between gap-2 bg-[#EAE5D9]/65 p-2 rounded-2xl border border-[#D9D2C3]">
                    <button
                      type="button"
                      disabled={openingPly === 0}
                      onClick={() => setOpeningPly((p) => Math.max(0, p - 1))}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#D9D2C3] text-xs font-bold disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span className="text-xs font-mono font-bold text-[#263C32] tabular-nums">
                      Move {openingPly} / {activeOpening.moves.length}
                    </span>
                    <button
                      type="button"
                      disabled={openingPly >= activeOpening.moves.length}
                      onClick={() => setOpeningPly((p) => Math.min(activeOpening.moves.length, p + 1))}
                      className="px-3 py-1.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              <div className="md:col-span-6 space-y-4">
                {openingPracticeMode ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]">
                      <p className="text-xs font-bold uppercase text-[#86664D] mb-1">
                        Interactive Practice
                      </p>
                      <p className="text-sm font-semibold text-[#263C32]">
                        {activeOpening.practicePrompt}
                      </p>
                    </div>
                    {openingPracticeMsg && (
                      <div
                        className={`p-3.5 rounded-2xl text-xs font-bold ${
                          openingPracticeMsg.startsWith('Correct')
                            ? 'bg-[#263C32] text-[#F5F2EA]'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {openingPracticeMsg}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="p-4 rounded-2xl bg-[#EAE5D9]/70 border border-[#D9D2C3]">
                      <p className="text-xs font-bold uppercase text-[#86664D] mb-1">
                        {openingPly === 0
                          ? 'Opening Overview'
                          : `After ${Math.ceil(openingPly / 2)}. ${activeOpening.moves[openingPly - 1]}`}
                      </p>
                      <p className="text-xs text-[#292D29] leading-relaxed">
                        {openingPly === 0
                          ? activeOpening.introduction
                          : activeOpening.moveExplanations[openingPly - 1]}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-display font-bold text-xs uppercase text-[#263C32] mb-1.5">
                        Strategic Ideas
                      </h4>
                      <ul className="text-xs text-[#585D55] space-y-1 list-disc list-inside">
                        {activeOpening.strategicIdeas.map((idea) => (
                          <li key={idea}>{idea}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-display font-bold text-xs uppercase text-rose-700 mb-1.5">
                        Common Mistakes to Avoid
                      </h4>
                      <ul className="text-xs text-[#585D55] space-y-1 list-disc list-inside">
                        {activeOpening.commonMistakes.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. MASTER CLASSES */}
      {subTab === 'masters' && (
        <div className="space-y-6">
          <div className="bg-[#1A2B23] text-[#F5F2EA] rounded-3xl p-5 flex flex-col sm:flex-row items-center gap-5 border border-[#263C32]">
            <img
              src="/assets/images/masterclass_legends_art_1796832139824.jpg"
              alt="Grandmaster Study"
              className="w-28 h-20 rounded-2xl object-cover shrink-0 border border-[#C6A56B]/50"
            />
            <div>
              <h2 className="font-display text-xl font-bold">
                Educational Master Classes · Inspired by Chess Legends
              </h2>
              <p className="text-xs text-[#EAE5D9]/85 mt-1 leading-relaxed">
                Explore verified biographies, playing styles, and famous classical games from Magnus Carlsen, Hikaru Nakamura, Judit Polgár, and Levy Rozman. (Educational study series curated for students—no personal endorsement or partnership is implied.)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {MASTER_CLASSES.map((mc) => (
              <button
                key={mc.id}
                type="button"
                onClick={() => {
                  setActiveMaster(mc);
                  setMasterPly(0);
                  setMasterQuizChoice(null);
                  setMasterTacticSolved(false);
                  setMasterTacticMsg(null);
                }}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  activeMaster.id === mc.id
                    ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32] shadow-sm'
                    : 'bg-[#FAF8F3] text-[#292D29] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                }`}
              >
                <p className="font-display font-bold text-sm">{mc.name}</p>
                <p className={`text-[11px] mt-0.5 ${activeMaster.id === mc.id ? 'text-[#C6A56B]' : 'text-[#585D55]'}`}>
                  {mc.title}
                </p>
              </button>
            ))}
          </div>

          <div className="bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase text-[#86664D]">{activeMaster.famousGameEvent}</p>
                <h3 className="font-display font-bold text-lg text-[#263C32]">
                  {activeMaster.famousGameTitle}
                </h3>
              </div>
              <Board2D
                fen={masterBoardData.fen}
                lastMove={masterBoardData.lastMove}
                interactive={false}
                boardTheme="walnut"
                onMove={() => false}
              />
              <div className="flex items-center justify-between bg-[#EAE5D9]/65 p-2.5 rounded-2xl border border-[#D9D2C3]">
                <button
                  type="button"
                  disabled={masterPly === 0}
                  onClick={() => setMasterPly((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#D9D2C3] text-xs font-bold disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-xs font-mono font-bold text-[#263C32] tabular-nums">
                  Ply {masterPly} / {activeMaster.famousGameMoves.length}
                </span>
                <button
                  type="button"
                  disabled={masterPly >= activeMaster.famousGameMoves.length}
                  onClick={() =>
                    setMasterPly((p) => Math.min(activeMaster.famousGameMoves.length, p + 1))
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold disabled:opacity-40"
                >
                  Next Move
                </button>
              </div>
              {activeMaster.famousGameAnnotations[masterPly] && (
                <div className="p-3.5 rounded-2xl bg-[#EAE5D9] border border-[#D9D2C3] text-xs text-[#263C32] font-medium">
                  {activeMaster.famousGameAnnotations[masterPly]}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-bold text-[#86664D]">{activeMaster.era}</p>
                <h3 className="font-display text-2xl font-bold text-[#263C32] mt-0.5">
                  {activeMaster.name}
                </h3>
                <p className="text-xs font-semibold text-[#585D55] mb-3">{activeMaster.styleTag}</p>
                <p className="text-sm text-[#292D29] leading-relaxed">{activeMaster.biography}</p>
              </div>

              <div>
                <h4 className="font-display font-bold text-xs uppercase text-[#585D55] mb-1.5">
                  Key Hallmarks
                </h4>
                <ul className="text-xs text-[#292D29] space-y-1 list-disc list-inside">
                  {activeMaster.keyStrengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]/60 space-y-3">
                <p className="font-display font-bold text-sm text-[#263C32]">
                  Play Like {activeMaster.name.split(' ')[0]} · Mini Drill
                </p>
                <p className="text-xs text-[#585D55]">{activeMaster.tacticalPrompt}</p>
                <div className="max-w-[280px] mx-auto">
                  <Board2D
                    fen={activeMaster.tacticalFen}
                    interactive={!masterTacticSolved}
                    boardTheme="walnut"
                    onMove={(m) => {
                      const uci = `${m.from}${m.to}${m.promotion || ''}`;
                      if (activeMaster.tacticalAnswerUci.includes(uci)) {
                        setMasterTacticSolved(true);
                        setMasterTacticMsg(activeMaster.tacticalExplanation);
                        chessAudio.success();
                        return true;
                      }
                      chessAudio.error();
                      setMasterTacticMsg('Try looking for a more active check, pin, or tempo move.');
                      return false;
                    }}
                  />
                </div>
                {masterTacticMsg && (
                  <p className="text-xs font-bold text-[#263C32] bg-[#FAF8F3] p-2.5 rounded-xl border border-[#D9D2C3]">
                    {masterTacticMsg}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#263C32]">{activeMaster.question}</p>
                {activeMaster.questionOptions.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setMasterQuizChoice(idx);
                      if (idx === activeMaster.questionCorrectIndex) chessAudio.success();
                      else chessAudio.error();
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                      masterQuizChoice === idx
                        ? idx === activeMaster.questionCorrectIndex
                          ? 'bg-[#263C32] border-[#263C32] text-[#F5F2EA]'
                          : 'bg-rose-50 border-rose-400 text-rose-900'
                        : 'bg-[#F5F2EA] border-[#D9D2C3] hover:bg-[#EAE5D9]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. HUMAN COACHES & HOMEWORK */}
      {subTab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#263C32] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#86664D]" /> Club Coaches &amp; Mentors
            </h2>
            <p className="text-xs text-[#585D55] leading-relaxed">
              Verified club coaches and leaders assign tactical homework and review student games.
            </p>
            {coaches.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3] text-xs text-[#585D55]">
                Faculty Advisors <strong>Sir Faheem</strong> and <strong>Sir Imran</strong>, along with Club President <strong>Aaliyan Awan</strong> and assigned coaches, manage club assignments.
              </div>
            ) : (
              <div className="space-y-2.5">
                {coaches.map((c) => (
                  <div key={c.uid} className="p-3.5 rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3]">
                    <p className="font-display font-bold text-sm text-[#263C32]">{c.displayName}</p>
                    <p className="text-xs text-[#86664D] font-semibold uppercase">
                      {c.role} · {c.grade}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-sm p-6 space-y-5">
            <div>
              <h2 className="font-display font-bold text-xl text-[#263C32]">
                Club Homework Tasks
              </h2>
              <p className="text-xs text-[#585D55]">
                Complete assigned positions and view feedback from your coach.
              </p>
            </div>

            {!isApproved ? (
              <div className="p-8 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] space-y-3">
                <p className="text-sm text-[#292D29]">
                  Sign in with your approved school club account to view assigned homework and submit solutions.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="px-5 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
                >
                  Open Membership Portal
                </button>
              </div>
            ) : homeworkList.length === 0 ? (
              <div className="p-8 text-center bg-[#EAE5D9]/55 rounded-2xl border border-[#D9D2C3] text-sm text-[#585D55]">
                No homework tasks assigned right now. Practice Daily Puzzles or Academy Units in the meantime!
              </div>
            ) : (
              <div className="space-y-4">
                {homeworkList.map((hw) => {
                  const sub = mySubmissions[hw.id];
                  const isExpanded = selectedHw?.id === hw.id;
                  return (
                    <div key={hw.id} className="rounded-2xl border border-[#D9D2C3] p-4 space-y-3 bg-[#F5F2EA]/50">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase text-[#86664D]">
                            {hw.taskType} · Due {hw.dueDate}
                          </span>
                          <h3 className="font-display font-bold text-base text-[#263C32]">{hw.title}</h3>
                          <p className="text-xs text-[#585D55]">{hw.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHw(isExpanded ? null : hw);
                            setHwMoveInput(sub?.moveOrPgn || '');
                            setHwNotesInput(sub?.notes || '');
                            setHwStatusMsg(null);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#263C32] text-[#F5F2EA] text-xs font-bold"
                        >
                          {sub ? (sub.status === 'reviewed' ? 'Reviewed' : 'Submitted · Edit') : 'Solve & Submit'}
                        </button>
                      </div>

                      {sub?.status === 'reviewed' && (
                        <div className="p-3 rounded-xl bg-[#EAE5D9] border border-[#C6A56B] text-xs text-[#263C32]">
                          <strong>Coach Feedback ({sub.score ?? 'Graded'}/100):</strong> {sub.feedback || 'Well done!'}
                        </div>
                      )}

                      {isExpanded && (
                        <div className="pt-3 border-t border-[#D9D2C3] grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                          <Board2D
                            fen={hw.fen}
                            interactive={true}
                            boardTheme="walnut"
                            onMove={(m) => {
                              const next = new Chess(hw.fen);
                              try {
                                const res = next.move(m);
                                if (res) {
                                  setHwMoveInput(res.san);
                                  chessAudio.move();
                                  return true;
                                }
                              } catch {
                                return false;
                              }
                              return false;
                            }}
                          />
                          <form onSubmit={handleSubmitHomework} className="space-y-3">
                            <div>
                              <label className="block text-xs font-bold text-[#263C32] mb-1">
                                Move / Line (play on board or type SAN)
                              </label>
                              <input
                                type="text"
                                required
                                value={hwMoveInput}
                                onChange={(e) => setHwMoveInput(e.target.value)}
                                placeholder="e.g. Qxf7# or 1. e4 e5"
                                className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[#263C32] mb-1">
                                Explanation Notes
                              </label>
                              <textarea
                                rows={3}
                                value={hwNotesInput}
                                onChange={(e) => setHwNotesInput(e.target.value)}
                                placeholder="Explain why this move works..."
                                className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-xs"
                              />
                            </div>
                            {hwStatusMsg && (
                              <p className="text-xs font-semibold text-[#263C32]">{hwStatusMsg}</p>
                            )}
                            <button
                              type="submit"
                              className="btn-tactile w-full py-2.5 rounded-xl bg-[#C6A56B] text-[#1A2B23] text-xs font-bold"
                            >
                              Submit to {hw.coachName}
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
