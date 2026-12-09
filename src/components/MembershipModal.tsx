import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  LogOut,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface MembershipModalProps {
  open: boolean;
  onClose: () => void;
}

const WIZARD_STEPS = [
  { num: 1, label: 'Sign In' },
  { num: 2, label: 'Student Info' },
  { num: 3, label: 'Review' },
  { num: 4, label: 'Submit' },
  { num: 5, label: 'Status' },
];

export const MembershipModal: React.FC<MembershipModalProps> = ({ open, onClose }) => {
  const {
    firebaseUser,
    member,
    application,
    isApproved,
    signInWithGoogle,
    signOut,
    submitApplication,
  } = useAuth();

  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [rollNumber, setRollNumber] = useState('');
  const [grade, setGrade] = useState('Grade 9');
  const [section, setSection] = useState('A');
  const [experience, setExperience] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [motivation, setMotivation] = useState('');
  const [formStage, setFormStage] = useState<'info' | 'review' | 'submitting'>('info');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRecoveryInfo, setShowRecoveryInfo] = useState(false);

  useEffect(() => {
    if (firebaseUser?.displayName && !displayName) {
      setDisplayName(firebaseUser.displayName);
    }
  }, [firebaseUser?.displayName]);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setFeedback(null);
      setFormStage('info');
    }
  }, [open]);

  if (!open) return null;

  // Determine current visual step 1..5
  const currentStep = (() => {
    if (!firebaseUser) return 1;
    if (member || application) return 5;
    if (formStage === 'info') return 2;
    if (formStage === 'review') return 3;
    return 4;
  })();

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.');
    }
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!displayName.trim() || !rollNumber.trim() || !grade.trim()) {
      setErrorMsg('Please fill in your full student name, school roll number, and class/grade.');
      return;
    }
    setFormStage('review');
  };

  const handleFinalSubmit = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setFormStage('submitting');
    try {
      await submitApplication({
        displayName,
        rollNumber,
        grade,
        section,
        experience,
        motivation,
      });
      setFeedback('Application submitted! A club admin or faculty advisor will verify your student details shortly.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit membership application.');
      setFormStage('review');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1A2B23]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="relative w-full max-w-lg bg-[#FAF8F3] rounded-3xl shadow-2xl border border-[#D9D2C3] overflow-hidden my-8"
      >
        {/* Header */}
        <div className="bg-[#263C32] px-6 py-5 text-[#F5F2EA] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A56B]">
              IBA Public School Sukkur
            </p>
            <h2 className="font-display text-xl font-bold mt-0.5">
              Evening Chess Club Portal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close membership dialog"
            className="p-2 rounded-xl bg-[#F5F2EA]/10 hover:bg-[#F5F2EA]/20 text-[#F5F2EA] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5-Step Guided Progress Indicator */}
        <div className="bg-[#EAE5D9] px-5 py-3 border-b border-[#D9D2C3]">
          <div className="flex items-center justify-between gap-1">
            {WIZARD_STEPS.map((st, idx) => {
              const done = currentStep > st.num || (st.num === 5 && (Boolean(member) || application?.status === 'approved'));
              const active = currentStep === st.num && !done;
              return (
                <React.Fragment key={st.num}>
                  <div className="flex flex-col items-center gap-1 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-mono font-bold flex items-center justify-center transition-colors ${
                        done
                          ? 'bg-[#263C32] text-[#C6A56B]'
                          : active
                          ? 'bg-[#C6A56B] text-[#1A2B23] ring-2 ring-[#263C32]/20'
                          : 'bg-[#FAF8F3] text-[#585D55] border border-[#D9D2C3]'
                      }`}
                    >
                      {done ? '✓' : st.num}
                    </span>
                    <span
                      className={`text-[10px] font-bold whitespace-nowrap ${
                        active || done ? 'text-[#263C32]' : 'text-[#585D55]'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                  {idx < WIZARD_STEPS.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 -mt-4 rounded-full transition-colors ${
                        currentStep > st.num ? 'bg-[#263C32]' : 'bg-[#D9D2C3]'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
          {feedback && (
            <div className="p-3.5 rounded-2xl bg-[#EAE5D9] border border-[#263C32]/30 text-[#263C32] text-sm flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#263C32]" />
              <span>{feedback}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {/* STEP 1: Sign In */}
            {!firebaseUser && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="space-y-4"
              >
                <div className="rounded-2xl bg-[#EAE5D9]/65 border border-[#D9D2C3] p-4">
                  <h3 className="font-display font-bold text-[#263C32] mb-1">
                    Step 1 · Sign in with Google
                  </h3>
                  <p className="text-sm text-[#585D55] leading-relaxed">
                    Visitors can explore the Academy, Daily Puzzles, and Stockfish games anytime. Sign in to apply for official IBA Public School Sukkur club membership, friend challenges, and rated tournaments.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="btn-tactile w-full py-3.5 px-4 rounded-2xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] font-display font-bold text-base shadow-[0_4px_0_#13201A] flex items-center justify-center gap-3"
                >
                  <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  Continue with Google
                </button>

                <button
                  type="button"
                  onClick={() => setShowRecoveryInfo((s) => !s)}
                  className="w-full text-xs text-[#585D55] hover:text-[#263C32] inline-flex items-center justify-center gap-1.5 pt-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Need help recovering your Google account?
                </button>

                {showRecoveryInfo && (
                  <div className="p-3.5 rounded-2xl bg-[#EAE5D9] border border-[#C6A56B]/50 text-xs text-[#292D29] leading-relaxed">
                    Club authentication is secured directly through Google Sign-In. If you cannot access your Google account, use Google’s account recovery page or speak with Faculty Advisors Sir Faheem or Sir Imran.
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 5: Approved Member */}
            {firebaseUser && isApproved && member && (
              <motion.div
                key="step-5-approved"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4"
              >
                <div className="rounded-2xl bg-[#EAE5D9] border border-[#263C32]/30 p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#263C32] text-[#C6A56B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-[#263C32]">
                      Verified Club Member · {member.displayName}
                    </p>
                    <p className="text-xs text-[#585D55]">
                      {member.grade} {member.section ? `(${member.section})` : ''} · {member.role.toUpperCase()} · Elo {Math.round(member.elo)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-tactile px-5 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] text-sm font-semibold"
                  >
                    Continue to Club
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 5: Suspended */}
            {firebaseUser && member && member.status === 'suspended' && (
              <motion.div key="step-5-suspended" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4">
                  <h3 className="font-display font-bold text-rose-900 mb-1">
                    Membership Temporarily Suspended
                  </h3>
                  <p className="text-sm text-rose-800">
                    Your club account is currently paused. Please speak with President Aaliyan Awan or Faculty Advisors Sir Faheem / Sir Imran to resolve this.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-[#292D29] border border-[#D9D2C3] hover:bg-[#EAE5D9]"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </motion.div>
            )}

            {/* STEPS 2–5: Signed in, Not yet member */}
            {firebaseUser && !member && (
              <motion.div key="step-2-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[#585D55] bg-[#EAE5D9]/60 px-3.5 py-2.5 rounded-xl border border-[#D9D2C3]">
                  <span className="truncate mr-2">
                    Signed in as <strong className="text-[#263C32]">{firebaseUser.email}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="text-rose-700 hover:underline font-semibold shrink-0"
                  >
                    Switch Account
                  </button>
                </div>

                {/* STEP 5: Pending / Rejected status */}
                {application && application.status === 'pending' && (
                  <div className="rounded-2xl bg-[#EAE5D9] border border-[#C6A56B] p-5 text-center space-y-2">
                    <Clock className="w-9 h-9 text-[#86664D] mx-auto" />
                    <h3 className="font-display font-bold text-[#263C32] text-lg">
                      Application Pending Review
                    </h3>
                    <p className="text-sm text-[#585D55] leading-relaxed">
                      Thank you, <strong className="text-[#263C32]">{application.displayName}</strong> (Roll #{application.rollNumber}, {application.grade}). A club admin will verify your IBA Public School Sukkur student details before activating multiplayer, friends, and rated tournaments.
                    </p>
                  </div>
                )}

                {application && application.status === 'rejected' && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-1">
                    <p className="font-display font-bold text-rose-900">Application Not Approved</p>
                    <p className="text-sm text-rose-800">
                      {application.reviewNote || 'Your previous application could not be verified. Please contact a Faculty Advisor for assistance.'}
                    </p>
                  </div>
                )}

                {/* STEP 2: Student Info Form */}
                {!application && formStage === 'info' && (
                  <form onSubmit={handleProceedToReview} className="space-y-3.5">
                    <div>
                      <h3 className="font-display font-bold text-[#263C32]">
                        Step 2 · Student Details
                      </h3>
                      <p className="text-xs text-[#585D55]">
                        Required to verify your enrollment at IBA Public School Sukkur.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#263C32] mb-1">
                          Full Student Name
                        </label>
                        <input
                          type="text"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Hamza Tariq"
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#263C32]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#263C32] mb-1">
                          School Roll Number
                        </label>
                        <input
                          type="text"
                          required
                          value={rollNumber}
                          onChange={(e) => setRollNumber(e.target.value)}
                          placeholder="e.g. IBA-2026-412"
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#263C32]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-[#263C32] mb-1">
                          Class / Grade
                        </label>
                        <select
                          value={grade}
                          onChange={(e) => setGrade(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#263C32]"
                        >
                          {['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(
                            (g) => (
                              <option key={g} value={g}>{g}</option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#263C32] mb-1">
                          Section
                        </label>
                        <input
                          type="text"
                          value={section}
                          onChange={(e) => setSection(e.target.value)}
                          placeholder="A"
                          maxLength={8}
                          className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#263C32]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#263C32] mb-1">
                        Current Chess Experience
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setExperience(lvl)}
                            className={`py-2 px-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                              experience === lvl
                                ? 'bg-[#263C32] text-[#F5F2EA] border-[#263C32]'
                                : 'bg-white text-[#585D55] border-[#D9D2C3] hover:bg-[#EAE5D9]/60'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#263C32] mb-1">
                        Why do you want to join? (Optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={350}
                        value={motivation}
                        onChange={(e) => setMotivation(e.target.value)}
                        placeholder="I want to improve my endgame and represent my class in tournaments."
                        className="w-full px-3 py-2 rounded-xl border border-[#D9D2C3] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#263C32]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn-tactile w-full py-3 rounded-2xl bg-[#263C32] hover:bg-[#1A2B23] text-[#F5F2EA] font-display font-bold shadow-[0_4px_0_#13201A] inline-flex items-center justify-center gap-2"
                    >
                      Review Application <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {/* STEP 3: Review Application */}
                {!application && formStage === 'review' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display font-bold text-[#263C32]">
                        Step 3 · Review Your Application
                      </h3>
                      <p className="text-xs text-[#585D55]">
                        Confirm your student credentials before sending to club leadership.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#EAE5D9]/70 border border-[#D9D2C3] p-4 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#585D55]">Student Name</span>
                        <strong className="text-[#263C32]">{displayName}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#585D55]">School Roll Number</span>
                        <strong className="font-mono text-[#263C32]">{rollNumber}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#585D55]">Class &amp; Section</span>
                        <strong className="text-[#263C32]">{grade} ({section || '—'})</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#585D55]">Experience Level</span>
                        <strong className="capitalize text-[#86664D]">{experience}</strong>
                      </div>
                      {motivation.trim() && (
                        <div className="pt-2 border-t border-[#D9D2C3]">
                          <span className="text-[#585D55] block mb-0.5">Note</span>
                          <p className="italic text-[#292D29]">"{motivation.trim()}"</p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFormStage('info')}
                        className="px-4 py-3 rounded-2xl border border-[#D9D2C3] bg-white hover:bg-[#EAE5D9] text-xs font-bold text-[#263C32] inline-flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={handleFinalSubmit}
                        className="btn-tactile flex-1 py-3 rounded-2xl bg-[#C6A56B] hover:bg-[#D1B37D] text-[#1A2B23] font-display font-bold shadow-[0_4px_0_#86664D]"
                      >
                        Confirm &amp; Submit Application
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 4: Submitting */}
                {!application && formStage === 'submitting' && (
                  <div className="py-10 text-center space-y-3">
                    <Loader2 className="w-8 h-8 text-[#263C32] animate-spin mx-auto" />
                    <p className="font-display font-bold text-[#263C32]">
                      Submitting Application to Club Portal...
                    </p>
                    <p className="text-xs text-[#585D55]">
                      Recording your student credentials securely.
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
