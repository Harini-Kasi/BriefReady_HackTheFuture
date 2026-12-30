import React from 'react';
import { FilePlus2, HelpCircle } from 'lucide-react';
import { Logo } from './Logo.jsx';

export function Header({ onOpenHowItWorks, onNewRequest, showNewRequest = true }) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAFAF8]/95 backdrop-blur-sm border-b border-[#E5E7E4]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onNewRequest}
          className="rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#147D64]"
          aria-label="BriefReady home"
        >
          <Logo size={28} />
        </button>

        <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0" aria-label="Primary navigation">
          <button
            type="button"
            onClick={onOpenHowItWorks}
            aria-label="How it works"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[10px] text-[13.5px] font-medium text-[#69716D] hover:text-[#202124] hover:bg-white border border-transparent hover:border-[#E5E7E4] transition-colors whitespace-nowrap"
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">How it works</span>
          </button>

          {showNewRequest && (
            <button
              type="button"
              onClick={onNewRequest}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[10px] text-[13px] sm:text-[13.5px] font-medium text-[#202124] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] hover:border-[#B8E0CE] transition-colors shadow-subtle whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              <span>New Request</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
