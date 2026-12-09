import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  GraduationCap,
  BookOpen,
  Award,
  ClipboardList,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  RotateCcw,
  Star,
  UserCheck,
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
import { HomeworkRecord, HomeworkSubmissionRecord, MemberPublicProfile } from '../types/club';
import { chessAudio } from '../utils/chessAudio';

interface LearnPageProps {
  onOpenAuthModal: () => void;
}

export const LearnPage: React.FC<LearnPageProps> = ({ onOpenAuthModal }) => {
  const { member, isApproved, isCoach, updateProgress } = useAuth();

  const [subTab, setSubTab] = useState<'academy' | 'openings' | 'masters' | 'homework'>('academy');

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

  // Opening replay position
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

  // Master Class game replay
  const masterBoardData = useMemo(() => {
    const chess = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < masterPly && i < activeMaster.famousGameMoves.length; i++) {
      const m = chess.move(activeMaster.famousGameMoves[i]);
      if (m) lastMove = { from: m.from, to: m.to };
    }
    return { fen: chess.fen(), lastMove };
  }, [activeMaster, masterPly]);

  // Load coaches & homework when entering homework sub-tab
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
        // ignore if empty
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
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#2563EB] text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              IBA Chess Academy · Interactive Curriculum
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
              Learn Chess Step by Step
            </h1>
            <p className="text-sm sm:text-base text-teal-50 mt-1.5">
              Follow the 24-unit guided path, explore classic openings, study world champion styles, and complete assignments from club coaches.
            </p>
          </div>
          {isApproved && member && (
            <div className="bg-white/15 backdrop-blur-xs border border-white/25 rounded-2xl px-5 py-3 text-center shrink-0 tabular-nums">
              <p className="text-xs text-teal-100 font-semibold">Lessons Completed</p>
              <p className="font-display text-2xl font-extrabold text-white">
                {completedLessons.size} / {ACADEMY_LESSONS.length}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Tabs inside Learn (Videos/Master Classes & Coaches stay inside Learn) */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => {
            setSubTab('academy');
            setActiveLesson(null);
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'academy' ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" /> Academy Path (24 Units)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('openings')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'openings' ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" /> Opening Library ({CHESS_OPENINGS.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('masters')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'masters' ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Award className="w-4 h-4" /> Master Classes (4 Legends)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('homework')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'homework' ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-4 h-4" /> Coaches & Homework
        </button>
      </div>

      {/* 1. ACADEMY PATH */}
      {subTab === 'academy' && (
        <div>
          {activeLesson ? (
            /* Interactive Lesson Runner */
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveLesson(null)}
                    className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1 mb-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Back to Learning Path
                  </button>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Unit {activeLesson.unitNumber}: {activeLesson.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeLesson.level} Track · +{activeLesson.xp} XP Reward
                  </p>
                </div>

                {/* Progress Indicator */}
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className={lessonStage === 'steps' ? 'text-blue-600' : 'text-emerald-600'}>
                    1. Concept
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <span
                    className={
                      lessonStage === 'challenge'
                        ? 'text-blue-600'
                        : lessonStage === 'quiz' || lessonStage === 'complete'
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }
                  >
                    2. Board Challenge
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <span
                    className={
                      lessonStage === 'quiz'
                        ? 'text-blue-600'
                        : lessonStage === 'complete'
                        ? 'text-emerald-600'
                        : 'text-slate-400'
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
                      interactive={false}
                      onMove={() => false}
                    />
                  </div>
                  <div className="lg:col-span-6 space-y-5">
                    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
                        Concept {stepIdx + 1} of {activeLesson.steps.length}
                      </p>
                      <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                        {activeLesson.steps[stepIdx].title}
                      </h3>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {activeLesson.steps[stepIdx].explanation}
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        disabled={stepIdx === 0}
                        onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      {stepIdx < activeLesson.steps.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setStepIdx((i) => i + 1)}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-[0_3px_0_#1D4ED8]"
                        >
                          Next Step
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLessonStage('challenge')}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-[0_3px_0_#047857]"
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
                      onMove={handleLessonBoardMove}
                    />
                  </div>
                  <div className="lg:col-span-6 space-y-5">
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                        Interactive Board Challenge
                      </p>
                      <p className="font-display font-bold text-lg text-slate-900">
                        {activeLesson.challengePrompt}
                      </p>
                    </div>

                    {challengeFeedback && (
                      <div
                        className={`p-4 rounded-2xl border text-sm font-medium ${
                          challengeFeedback.ok
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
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
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset Board
                      </button>
                      {challengeFeedback?.ok && (
                        <button
                          type="button"
                          onClick={() => setLessonStage('quiz')}
                          className="btn-tactile px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-[0_3px_0_#1D4ED8]"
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
                  <div className="rounded-2xl bg-blue-50 border border-blue-200 p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-1">
                      Knowledge Check
                    </p>
                    <h3 className="font-display font-bold text-lg text-slate-900">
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
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                              : isPicked && !isRight
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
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
                      className="btn-tactile w-full py-3.5 rounded-2xl bg-emerald-600 text-white font-display font-bold shadow-[0_4px_0_#047857]"
                    >
                      Complete Unit & Claim +{activeLesson.xp} XP
                    </button>
                  )}
                </div>
              )}

              {lessonStage === 'complete' && (
                <div className="max-w-md mx-auto text-center py-8 space-y-4">
                  <div className="w-16 h-16 rounded-3xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-md">
                    <Star className="w-9 h-9 fill-slate-950" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold text-slate-900">
                    Unit {activeLesson.unitNumber} Complete!
                  </h3>
                  <p className="text-sm text-slate-600">
                    {isApproved
                      ? `You mastered "${activeLesson.title}" and earned +${activeLesson.xp} XP toward your club profile.`
                      : `Great work mastering "${activeLesson.title}"! Sign in as an approved member to save XP and unlock achievement badges.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveLesson(null)}
                    className="btn-tactile px-6 py-3 rounded-2xl bg-[#1E3A8A] text-white font-display font-bold text-sm"
                  >
                    Return to Academy Path
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Duolingo-Inspired Path Map */
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        selectedLevel === lvl
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  Every unit includes guided board diagrams, an interactive move challenge, and a quick quiz.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLessons.map((lesson) => {
                  const done = completedLessons.has(lesson.id);
                  const levelColors =
                    lesson.level === 'Beginner'
                      ? 'bg-emerald-500'
                      : lesson.level === 'Intermediate'
                      ? 'bg-blue-600'
                      : 'bg-violet-600';
                  return (
                    <div
                      key={lesson.id}
                      className={`bg-white rounded-3xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                        done ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span
                            className={`w-10 h-10 rounded-2xl ${levelColors} text-white font-display font-extrabold text-sm flex items-center justify-center shadow-xs tabular-nums`}
                          >
                            {lesson.unitNumber}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500">
                              {lesson.level} · +{lesson.xp} XP
                            </span>
                            {done && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                          </div>
                        </div>
                        <h3 className="font-display font-bold text-lg text-slate-900">
                          {lesson.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {lesson.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson)}
                        className={`btn-tactile mt-4 w-full py-2.5 rounded-xl font-display font-bold text-xs ${
                          done
                            ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {done ? 'Practice Again' : 'Start Lesson'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. OPENING LIBRARY */}
      {subTab === 'openings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Opening Selector */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-2">
            <h2 className="font-display font-bold text-base text-slate-900 px-2 pt-1 pb-2">
              Classical & Club Openings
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
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <p className="font-display font-bold text-sm">{op.name}</p>
                    <p className={`text-[11px] ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                      ECO {op.eco} · {op.difficulty} · {op.side}
                    </p>
                  </div>
                  {isDone && (
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-300' : 'text-emerald-600'}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Interactive Opening Study Board */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  ECO {activeOpening.eco} · {activeOpening.difficulty}
                </p>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {activeOpening.name}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">{activeOpening.tagline}</p>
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
                    ? 'bg-slate-900 text-white'
                    : 'bg-amber-400 text-slate-950 shadow-[0_3px_0_#B45309]'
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
                    onMove={handleOpeningPracticeMove}
                  />
                ) : (
                  <Board2D
                    fen={openingBoardData.fen}
                    orientation={activeOpening.side === 'Black' ? 'b' : 'w'}
                    lastMove={openingBoardData.lastMove}
                    interactive={false}
                    onMove={() => false}
                  />
                )}

                {!openingPracticeMode && (
                  <div className="mt-3 flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200">
                    <button
                      type="button"
                      disabled={openingPly === 0}
                      onClick={() => setOpeningPly((p) => Math.max(0, p - 1))}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                      Move {openingPly} / {activeOpening.moves.length}
                    </span>
                    <button
                      type="button"
                      disabled={openingPly >= activeOpening.moves.length}
                      onClick={() => setOpeningPly((p) => Math.min(activeOpening.moves.length, p + 1))}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              <div className="md:col-span-6 space-y-4">
                {openingPracticeMode ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                      <p className="text-xs font-bold uppercase text-amber-800 mb-1">
                        Interactive Practice
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {activeOpening.practicePrompt}
                      </p>
                    </div>
                    {openingPracticeMsg && (
                      <div
                        className={`p-3.5 rounded-2xl text-xs font-bold ${
                          openingPracticeMsg.startsWith('Correct')
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {openingPracticeMsg}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
                      <p className="text-xs font-bold uppercase text-blue-700 mb-1">
                        {openingPly === 0
                          ? 'Opening Overview'
                          : `After ${Math.ceil(openingPly / 2)}. ${activeOpening.moves[openingPly - 1]}`}
                      </p>
                      <p className="text-xs text-slate-800 leading-relaxed">
                        {openingPly === 0
                          ? activeOpening.introduction
                          : activeOpening.moveExplanations[openingPly - 1]}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-display font-bold text-xs uppercase text-slate-600 mb-1.5">
                        Strategic Ideas
                      </h4>
                      <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside">
                        {activeOpening.strategicIdeas.map((idea) => (
                          <li key={idea}>{idea}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-display font-bold text-xs uppercase text-rose-600 mb-1.5">
                        Common Mistakes to Avoid
                      </h4>
                      <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside">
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

      {/* 3. MASTER CLASSES */}
      {subTab === 'masters' && (
        <div className="space-y-6">
          <div className="bg-slate-900 text-white rounded-3xl p-5 flex flex-col sm:flex-row items-center gap-5">
            <img
              src="/assets/images/masterclass_legends_art_1796832139824.jpg"
              alt="Grandmaster Study"
              className="w-28 h-20 rounded-2xl object-cover shrink-0 border border-slate-700"
            />
            <div>
              <h2 className="font-display text-xl font-bold">
                Educational Master Classes · Inspired by Chess Legends
              </h2>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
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
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm'
                    : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className="font-display font-bold text-sm">{mc.name}</p>
                <p className={`text-[11px] mt-0.5 ${activeMaster.id === mc.id ? 'text-blue-200' : 'text-slate-500'}`}>
                  {mc.title}
                </p>
              </button>
            ))}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-amber-600">{activeMaster.famousGameEvent}</p>
                  <h3 className="font-display font-bold text-lg text-slate-900">
                    {activeMaster.famousGameTitle}
                  </h3>
                </div>
              </div>
              <Board2D
                fen={masterBoardData.fen}
                lastMove={masterBoardData.lastMove}
                interactive={false}
                onMove={() => false}
              />
              <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  disabled={masterPly === 0}
                  onClick={() => setMasterPly((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                  Ply {masterPly} / {activeMaster.famousGameMoves.length}
                </span>
                <button
                  type="button"
                  disabled={masterPly >= activeMaster.famousGameMoves.length}
                  onClick={() =>
                    setMasterPly((p) => Math.min(activeMaster.famousGameMoves.length, p + 1))
                  }
                  className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-40"
                >
                  Next Move
                </button>
              </div>
              {activeMaster.famousGameAnnotations[masterPly] && (
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-950 font-medium">
                  {activeMaster.famousGameAnnotations[masterPly]}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-bold text-teal-700">{activeMaster.era}</p>
                <h3 className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
                  {activeMaster.name}
                </h3>
                <p className="text-xs font-semibold text-slate-500 mb-3">{activeMaster.styleTag}</p>
                <p className="text-sm text-slate-700 leading-relaxed">{activeMaster.biography}</p>
              </div>

              <div>
                <h4 className="font-display font-bold text-xs uppercase text-slate-600 mb-1.5">
                  Key Hallmarks
                </h4>
                <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside">
                  {activeMaster.keyStrengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>

              {/* Signature Tactical Drill */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                <p className="font-display font-bold text-sm text-amber-950">
                  Play Like {activeMaster.name.split(' ')[0]} · Mini Drill
                </p>
                <p className="text-xs text-amber-900">{activeMaster.tacticalPrompt}</p>
                <div className="max-w-[280px] mx-auto">
                  <Board2D
                    fen={activeMaster.tacticalFen}
                    interactive={!masterTacticSolved}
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
                  <p className="text-xs font-bold text-slate-900 bg-white/80 p-2.5 rounded-xl">
                    {masterTacticMsg}
                  </p>
                )}
              </div>

              {/* Master Quiz */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">{activeMaster.question}</p>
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
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : 'bg-rose-50 border-rose-400 text-rose-900'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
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

      {/* 4. HUMAN COACHES & HOMEWORK */}
      {subTab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Verified Human Coaches */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-600" /> Club Coaches & Mentors
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Verified club coaches and leaders assign tactical homework and review student games.
            </p>
            {coaches.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Faculty Advisors <strong>Sir Faheem</strong> and <strong>Sir Imran</strong>, along with Club President <strong>Aaliyan Awan</strong> and assigned coaches, manage club assignments.
              </div>
            ) : (
              <div className="space-y-2.5">
                {coaches.map((c) => (
                  <div key={c.uid} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <p className="font-display font-bold text-sm text-slate-900">{c.displayName}</p>
                    <p className="text-xs text-blue-700 font-semibold uppercase">
                      {c.role} · {c.grade}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assigned Homework */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl text-slate-900">
                  Club Homework Tasks
                </h2>
                <p className="text-xs text-slate-500">
                  Complete assigned positions and view feedback from your coach.
                </p>
              </div>
            </div>

            {!isApproved ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <p className="text-sm text-slate-700">
                  Sign in with your approved school club account to view assigned homework and submit solutions.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                >
                  Open Membership Portal
                </button>
              </div>
            ) : homeworkList.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-sm text-slate-500">
                No homework tasks assigned right now. Practice Daily Puzzles or Academy Units in the meantime!
              </div>
            ) : (
              <div className="space-y-4">
                {homeworkList.map((hw) => {
                  const sub = mySubmissions[hw.id];
                  const isExpanded = selectedHw?.id === hw.id;
                  return (
                    <div key={hw.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase text-blue-600">
                            {hw.taskType} · Due {hw.dueDate}
                          </span>
                          <h3 className="font-display font-bold text-base text-slate-900">{hw.title}</h3>
                          <p className="text-xs text-slate-600">{hw.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHw(isExpanded ? null : hw);
                            setHwMoveInput(sub?.moveOrPgn || '');
                            setHwNotesInput(sub?.notes || '');
                            setHwStatusMsg(null);
                          }}
                          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                        >
                          {sub ? (sub.status === 'reviewed' ? 'Reviewed' : 'Submitted · Edit') : 'Solve & Submit'}
                        </button>
                      </div>

                      {sub?.status === 'reviewed' && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                          <strong>Coach Feedback ({sub.score ?? 'Graded'}/100):</strong> {sub.feedback || 'Well done!'}
                        </div>
                      )}

                      {isExpanded && (
                        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                          <Board2D
                            fen={hw.fen}
                            interactive={true}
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
                              <label className="block text-xs font-bold text-slate-700 mb-1">
                                Move / Line (play on board or type SAN)
                              </label>
                              <input
                                type="text"
                                required
                                value={hwMoveInput}
                                onChange={(e) => setHwMoveInput(e.target.value)}
                                placeholder="e.g. Qxf7# or 1. e4 e5"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1">
                                Explanation Notes
                              </label>
                              <textarea
                                rows={3}
                                value={hwNotesInput}
                                onChange={(e) => setHwNotesInput(e.target.value)}
                                placeholder="Explain why this move works..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                              />
                            </div>
                            {hwStatusMsg && (
                              <p className="text-xs font-semibold text-emerald-700">{hwStatusMsg}</p>
                            )}
                            <button
                              type="submit"
                              className="btn-tactile w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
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
