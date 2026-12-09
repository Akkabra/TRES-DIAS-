import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { PetalDialIcon } from '../components/BotanicalIcons';
import type {
  AppRole,
  Invitation,
  NavTab,
  NotificationEvent,
  Plan,
  UserProfile,
} from '../types';
import { BottomNav } from '../components/BottomNav';
import { NotificationToast } from '../components/NotificationPrompt';
import { OfflineBanner } from '../components/OfflineBanner';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SettingsModal } from '../components/SettingsModal';
import { WallNoteNotification } from '../components/WallNoteNotification';

interface AppShellProps {
  user: User;
  profile: UserProfile | null;
  role: AppRole | null;
  invitation: Invitation | null;
  plan: Plan | null;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onLogOut: () => void;
  latestAlert: NotificationEvent | null;
  onDismissAlert: () => void;
  latestWallAlert: NotificationEvent | null;
  onDismissWallAlert: () => void;
  children: React.ReactNode;
}

const TAB_ORDER: Record<string, number> = {
  pairing: 0,
  home: 1,
  distractions: 2,
  wall: 3,
  planning: 4,
  letter: 5,
};

const pageVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction * 14,
    y: 4,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -10,
    y: -3,
  }),
};

export const AppShell: React.FC<AppShellProps> = ({
  user,
  profile,
  role,
  invitation,
  plan,
  activeTab,
  onSelectTab,
  onLogOut,
  latestAlert,
  onDismissAlert,
  latestWallAlert,
  onDismissWallAlert,
  children,
}) => {
  const transitionKey = !invitation || !role ? 'pairing' : activeTab;
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [navMotion, setNavMotion] = useState<{ key: string; dir: number }>({
    key: transitionKey,
    dir: 1,
  });

  if (navMotion.key !== transitionKey) {
    const nextOrder = TAB_ORDER[transitionKey] ?? 1;
    const prevOrder = TAB_ORDER[navMotion.key] ?? 1;
    setNavMotion({
      key: transitionKey,
      dir: nextOrder >= prevOrder ? 1 : -1,
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col overflow-x-clip">
        <OfflineBanner />
        <NotificationToast alert={latestAlert} onDismiss={onDismissAlert} />
        <WallNoteNotification
          alert={latestWallAlert}
          onDismiss={onDismissWallAlert}
          onOpenWall={() => {
            onSelectTab('wall');
            onDismissWallAlert();
          }}
        />

        <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-md border-b border-[#29252E]/8 pt-safe">
          <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="Girasol 一日三秋"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0"
              />
              <span className="font-editorial text-lg sm:text-xl font-semibold tracking-wide whitespace-nowrap shrink-0">
                一日三秋
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="Configuración"
                aria-label="Abrir configuración"
                className="p-2 rounded-full text-[#29252E]/70 hover:text-[#29252E] hover:bg-[#29252E]/6 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <PetalDialIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 pb-nav-safe overflow-x-clip">
          <AnimatePresence mode="wait" custom={navMotion.dir} initial={false}>
            <motion.div
              key={transitionKey}
              custom={navMotion.dir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: 0.24,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {invitation && role && (
          <BottomNav
            role={role}
            invitation={invitation}
            plan={plan}
            activeTab={activeTab}
            settingsOpen={settingsOpen}
            onSelectTab={onSelectTab}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          user={user}
          profile={profile}
          role={role}
          invitation={invitation}
          plan={plan}
          onNavigate={onSelectTab}
          onLogOut={onLogOut}
        />
      </div>
    </MotionConfig>
  );
};
