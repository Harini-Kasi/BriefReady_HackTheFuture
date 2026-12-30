import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export function Toast({ toast }) {
  return (
    <div className="fixed bottom-5 right-5 z-50 pointer-events-none px-4 max-w-md flex justify-end">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.14 }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#202124] text-white text-[13.5px] font-medium shadow-popover"
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#F3B0B0] shrink-0" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 text-[#A9DCC7] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#8CD6BA] shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
