import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message);
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error.includes('Missing or insufficient permissions')
          ? 'Access restricted by club membership rules. Make sure your school account is approved or signed in.'
          : parsed.error;
      }
    } catch {
      // plain text error
    }
    return { hasError: true, errorMessage: message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F2EA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FAF8F3] rounded-3xl border border-[#D9D2C3] shadow-lg p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#A33B2E]/10 text-[#A33B2E] flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#263C32] mb-2">
              Something went sideways
            </h2>
            <p className="text-sm text-[#585D55] mb-6 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#263C32] text-[#F5F2EA] font-semibold shadow-sm hover:bg-[#1A2B23]"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Club Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
