import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Pin, X } from 'lucide-react';
import type { NotificationEvent } from '../types';

interface WallNoteNotificationProps {
  alert: NotificationEvent | null;
  onDismiss: () => void;
  onOpenWall: () => void;
}

export const WallNoteNotification: React.FC<WallNoteNotificationProps> = ({
  alert,
  onDismiss,
  onOpenWall,
}) => {
  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key={alert.notificationId}
          role="alertdialog"
          aria-live="assertive"
          aria-label="Nueva nota en la pared"
          initial={{ opacity: 0, y: -48, scale: 0.88, rotate: -4 }}
          animate={{ opacity: 1, y: 0, scale: 1, rotate: -0.6 }}
          exit={{ opacity: 0, y: -36, scale: 0.9, rotate: 2 }}
          transition={{ type: 'spring', stiffness: 360, damping: 24, mass: 0.9 }}
          className="fixed top-[max(0.85rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md"
        >
          <div className="relative rounded-2xl bg-[#F8E8A8] border border-[#DFC66C] shadow-[0_20px_42px_-12px_rgba(41,37,46,0.34),0_4px_12px_-2px_rgba(41,37,46,0.12)] px-4 sm:px-5 pt-5 pb-4 text-[#29252E]">
            {/* Sticky tape strip */}
            <div
              aria-hidden="true"
              className="absolute -top-2 left-1/2 -translate-x-1/2 w-14 h-3.5 bg-[#F7F4EF]/85 border border-[#29252E]/12 rounded-[2px] shadow-xs -rotate-1"
            />

            <div className="flex items-start gap-3">
              <motion.div
                animate={{ scale: [1, 1.12, 1], rotate: [0, -6, 6, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                className="w-10 h-10 rounded-xl bg-[#29252E] text-[#F8E8A8] flex items-center justify-center shrink-0 shadow-xs mt-0.5"
              >
                <Pin className="w-4 h-4" />
              </motion.div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#B86243] animate-pulse shrink-0" />
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#29252E]/70 font-semibold truncate">
                    {alert.title}
                  </p>
                </div>
                <p className="mt-1 font-editorial text-xl font-semibold text-[#29252E] leading-snug break-words">
                  {alert.body}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenWall}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#29252E] text-[#F7F4EF] text-xs font-medium hover:bg-[#3A3540] transition min-h-[38px]"
                  >
                    <span>Ver en la pared</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="px-3.5 py-2 rounded-full bg-[#29252E]/10 hover:bg-[#29252E]/15 text-xs font-medium text-[#29252E] transition min-h-[38px]"
                  >
                    Cerrar
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                className="p-2 -mr-1 -mt-1 rounded-full hover:bg-[#29252E]/10 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                aria-label="Descartar notificación de nota"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
