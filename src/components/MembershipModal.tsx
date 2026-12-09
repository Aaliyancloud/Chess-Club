import React, { useState } from 'react';
import { X, CheckCircle2, Clock, ShieldCheck, AlertCircle, LogOut, HelpCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface MembershipModalProps {
  open: boolean;
  onClose: () => void;
}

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
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRecoveryInfo, setShowRecoveryInfo] = useState(false);

  if (!open) return null;

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.');
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!displayName.trim() || !rollNumber.trim() || !grade.trim()) {
      setErrorMsg('Please fill in your full name, school roll number, and class/grade.');
      return;
    }
    setSubmitting(true);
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
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0D9488] px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              IBA Public School Sukkur
            </p>
            <h2 className="font-display text-xl font-bold">
              Evening Chess Club Portal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close membership dialog"
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
          {feedback && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Not signed in */}
          {!firebaseUser && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <h3 className="font-display font-bold text-slate-900 mb-1">
                  Sign in with your Google School Account
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Visitors can explore the Academy, Daily Puzzles, and play against Stockfish immediately. Sign in with Google to apply for verified club membership, challenge classmates, and enter tournaments.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                className="btn-tactile w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base shadow-[0_4px_0_#1E40AF] flex items-center justify-center gap-3"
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
                className="w-full text-xs text-slate-500 hover:text-slate-800 inline-flex items-center justify-center gap-1.5 pt-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Need help recovering your Google account?
              </button>

              {showRecoveryInfo && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  Club authentication is secured directly through Google Sign-In. If you forgot your password or cannot access your Google account, use Google’s official account recovery page or speak with a club Faculty Advisor (Sir Faheem or Sir Imran) during evening hours.
                </div>
              )}
            </div>
          )}

          {/* Signed in & Approved */}
          {firebaseUser && isApproved && member && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-display font-bold text-emerald-950">
                    Verified Club Member · {member.displayName}
                  </p>
                  <p className="text-xs text-emerald-800">
                    {member.grade} {member.section ? `(${member.section})` : ''} · Role: {member.role.toUpperCase()} · Elo {Math.round(member.elo)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-tactile px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
                >
                  Continue to Club
                </button>
              </div>
            </div>
          )}

          {/* Signed in & Suspended */}
          {firebaseUser && member && member.status === 'suspended' && (
            <div className="space-y-4">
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}

          {/* Signed in, Not yet approved -> Application status or Application Form */}
          {firebaseUser && !member && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
                <span>Signed in as <strong className="text-slate-800">{firebaseUser.email}</strong></span>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="text-rose-600 hover:underline font-semibold"
                >
                  Switch Account
                </button>
              </div>

              {application && application.status === 'pending' && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-center space-y-2">
                  <Clock className="w-9 h-9 text-amber-600 mx-auto" />
                  <h3 className="font-display font-bold text-amber-950 text-lg">
                    Membership Application Pending Review
                  </h3>
                  <p className="text-sm text-amber-900 leading-relaxed">
                    Thank you, <strong>{application.displayName}</strong> (Roll #{application.rollNumber}, {application.grade}). A club admin will verify your IBA Public School Sukkur student details before activating multiplayer, friends, and rated tournaments.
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

              {!application && (
                <form onSubmit={handleApply} className="space-y-3.5">
                  <div>
                    <h3 className="font-display font-bold text-slate-900">
                      Apply for Official Club Membership
                    </h3>
                    <p className="text-xs text-slate-600">
                      Required for multiplayer games, friend challenges, homework grading, and official school tournaments.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Student Name
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Hamza Tariq"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        School Roll Number
                      </label>
                      <input
                        type="text"
                        required
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="e.g. IBA-2026-412"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Class / Grade
                      </label>
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(
                          (g) => (
                            <option key={g} value={g}>{g}</option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Section
                      </label>
                      <input
                        type="text"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="A"
                        maxLength={8}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Why do you want to join? (Optional)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={350}
                      value={motivation}
                      onChange={(e) => setMotivation(e.target.value)}
                      placeholder="I want to improve my endgame and represent my class in tournaments."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-tactile w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold shadow-[0_4px_0_#047857]"
                  >
                    {submitting ? 'Submitting Application...' : 'Submit Club Application'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
