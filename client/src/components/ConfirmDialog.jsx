import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, onCancel, danger = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-[#202124]/25"
            onClick={onCancel}
          />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-sm bg-white border border-[#E5E7E4] rounded-[14px] p-5 shadow-popover"
          >
            <h2 id="confirm-dialog-title" className="text-[16px] font-semibold text-[#202124] mb-1.5">
              {title}
            </h2>
            <p id="confirm-dialog-desc" className="text-[13.5px] text-[#69716D] leading-relaxed mb-5">
              {message}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-1.5 rounded-[10px] text-[13.5px] font-medium text-[#202124] bg-white hover:bg-[#FAFAF8] border border-[#E5E7E4] transition-colors"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`px-3.5 py-1.5 rounded-[10px] text-[13.5px] font-medium text-white transition-colors ${
                  danger ? 'bg-[#A23B3B] hover:bg-[#8A3030]' : 'bg-[#147D64] hover:bg-[#10654F]'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
