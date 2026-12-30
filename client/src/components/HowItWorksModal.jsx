import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Link2, ShieldCheck, ListChecks, Lock } from 'lucide-react';

export function HowItWorksModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const steps = [
    {
      icon: Link2,
      title: '1. Evidence-linked extraction',
      body: 'Every confirmed or unclear requirement links directly to the exact verbatim quote in the client message. Missing decisions never carry fabricated evidence.',
    },
    {
      icon: ShieldCheck,
      title: '2. Dynamic checklist safeguards',
      body: 'Only confirmed, in-scope deliverables enter the checklist. Excluded items, future possibilities, and unverified statements stay visibly separate.',
    },
    {
      icon: ListChecks,
      title: '3. Adaptive question prioritisation',
      body: 'Deterministic rules rank blocking questions first and suppress irrelevant follow-ups when earlier decisions settle them.',
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-it-works-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-[#202124]/25"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-lg bg-white border border-[#E5E7E4] rounded-[14px] shadow-popover overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7E4]">
              <h2 id="how-it-works-title" className="text-[17px] font-semibold text-[#202124]">
                How BriefReady works
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-[8px] text-[#69716D] hover:text-[#202124] hover:bg-[#FAFAF8] transition-colors"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="flex gap-3.5">
                    <div className="w-9 h-9 rounded-[10px] bg-[#EAF7F1] text-[#147D64] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#202124] mb-0.5">{step.title}</h3>
                      <p className="text-[13.5px] text-[#69716D] leading-relaxed">{step.body}</p>
                    </div>
                  </div>
                );
              })}

              <div className="pt-4 border-t border-[#E5E7E4] flex items-start gap-2.5 text-[12.5px] text-[#69716D]">
                <Lock className="w-4 h-4 text-[#147D64] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-[#202124] font-medium">Privacy & reliability:</strong> Requests are sent only to the backend API (and Gemini when configured) during analysis. Raw requests are not logged or stored in a database. You can also choose <span className="text-[#202124] font-medium">Manual review</span> to keep everything local in your browser.
                </p>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-[#FAFAF8] border-t border-[#E5E7E4] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-[10px] bg-[#147D64] hover:bg-[#10654F] text-white text-[13.5px] font-medium transition-colors"
              >
                Got it
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
