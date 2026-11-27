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
      let friendly = 'មានបញ្ហាបន្តិចបន្តួច។ សូមសាកល្បងម្តងទៀត។';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendly = 'ទិន្នន័យលើ Cloud ពេញកំណត់ថ្ងៃនេះ។ អ្នកអាចបន្តលេងលើឧបករណ៍នេះបាន។';
      } else if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendly = 'សូមចូលគណនី Google ម្តងទៀត ឬបន្តលេងលើឧបករណ៍នេះ។';
      }

      return (
        <div className="min-h-screen bg-[#F2F7FF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border-2 border-sky-100 rounded-3xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 mb-2">
              មានបញ្ហាបន្តិចបន្តួច
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white text-sm font-display font-extrabold hover:bg-sky-600 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              ត្រឡប់ទៅវិញ
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
