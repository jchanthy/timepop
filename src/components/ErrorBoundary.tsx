import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('TimesPop ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing your classroom data.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendly =
          'The classroom database reached its free daily quota. Local study mode will resume after a refresh, and cloud quota resets tomorrow.';
      } else if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendly =
          'Cloud sync permission check failed. Please sign in with a verified Google account or continue in local study mode.';
      }

      return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">
              Classroom Sync Interrupted
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Classroom
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
