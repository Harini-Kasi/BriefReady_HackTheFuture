import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Something unexpected went wrong while rendering the workspace.',
    };
  }

  componentDidCatch() {
    // Intentionally avoid logging raw client request contents.
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E7E4] rounded-[14px] p-6 shadow-subtle">
            <div className="w-10 h-10 rounded-[10px] bg-[#FDF6E9] border border-[#F0D5A8] flex items-center justify-center text-[#B7791F] mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-[18px] font-semibold text-[#202124] mb-1.5">
              Something interrupted the view
            </h1>
            <p className="text-[14px] text-[#69716D] leading-relaxed mb-5">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#147D64] hover:bg-[#10654F] text-white text-[14px] font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
