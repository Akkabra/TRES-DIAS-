import React from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ButterflyNavIcon,
  DateLeafIcon,
  PaperNoteIcon,
  PetalDialIcon,
  SealedLetterIcon,
  SunDialIcon,
} from './BotanicalIcons';
import { triggerHaptic } from '../games/soundEffects';
import type { AppRole, Invitation, NavTab, Plan } from '../types';

interface BottomNavProps {
  role: AppRole;
  invitation: Invitation;
  plan: Plan | null;
  activeTab: NavTab;
  settingsOpen: boolean;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
}

type TabKey = NavTab | 'settings';

interface NavItem {
  id: TabKey;
  label: string;
  renderIcon: (isActive: boolean) => React.ReactNode;
}

const ACTIVE_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 32,
  mass: 0.72,
};

const ICON_SPRING = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 26,
};

function getActiveIconRotation(id: TabKey): number {
  switch (id) {
    case 'distractions':
      return 12;
    case 'settings':
      return 36;
    case 'wall':
      return -6;
    case 'letter':
      return -5;
    case 'planning':
      return 6;
    default:
      return 0;
  }
}

export const BottomNav: React.FC<BottomNavProps> = ({
  role,
  invitation,
  plan,
  activeTab,
  settingsOpen,
  onSelectTab,
  onOpenSettings,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const items: NavItem[] = [
    {
      id: 'home',
      label: 'Inicio',
      renderIcon: (active) => (
        <SunDialIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
      ),
    },
    {
      id: 'distractions',
      label: 'Juegos',
      renderIcon: (active) => (
        <ButterflyNavIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
      ),
    },
    {
      id: 'wall',
      label: 'Notas',
      renderIcon: (active) => (
        <PaperNoteIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
      ),
    },
  ];

  if (role === 'guest') {
    if (invitation.planSent) {
      items.push({
        id: 'letter',
        label: 'Invitación',
        renderIcon: (active) => (
          <SealedLetterIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
        ),
      });
    }
  } else {
    if (invitation.status === 'accepted') {
      items.push({
        id: 'planning',
        label: 'Planificar',
        renderIcon: (active) => (
          <DateLeafIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
        ),
      });
    }
    if (plan || invitation.planSent) {
      items.push({
        id: 'letter',
        label: 'Invitación',
        renderIcon: (active) => (
          <SealedLetterIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
        ),
      });
    }
  }

  items.push({
    id: 'settings',
    label: 'Ajustes',
    renderIcon: (active) => (
      <PetalDialIcon className="w-5 h-5" strokeWidth={active ? 2.05 : 1.65} />
    ),
  });

  const handlePress = (item: NavItem, isAlreadyActive: boolean) => {
    if (!isAlreadyActive) {
      triggerHaptic(8);
    }
    if (item.id === 'settings') {
      onOpenSettings();
    } else {
      onSelectTab(item.id);
    }
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#F7F4EF]/94 backdrop-blur-md border-t border-[#29252E]/10 pb-safe"
    >
      <LayoutGroup id="bottom-nav-group">
        <div
          className="max-w-xl mx-auto grid items-center h-[58px] sm:h-[62px] px-1 sm:px-2"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const isActive =
              item.id === 'settings' ? settingsOpen : !settingsOpen && activeTab === item.id;

            return (
              <motion.button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                aria-haspopup={item.id === 'settings' ? 'dialog' : undefined}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.91 }}
                transition={{ duration: 0.12 }}
                onClick={() => handlePress(item, isActive)}
                className={`relative min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 rounded-2xl transition-colors min-h-[46px] select-none ${
                  isActive
                    ? 'text-[#29252E] font-semibold'
                    : 'text-[#29252E]/50 hover:text-[#29252E]/85'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-top-bar"
                    transition={prefersReducedMotion ? { duration: 0 } : ACTIVE_PILL_SPRING}
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2.5px] rounded-full bg-[#29252E]/75"
                  />
                )}

                <span className="relative px-2.5 sm:px-3.5 py-1 rounded-full flex items-center justify-center">
                  {isActive && (
                    <motion.span
                      layoutId="bottom-nav-active-pill"
                      transition={prefersReducedMotion ? { duration: 0 } : ACTIVE_PILL_SPRING}
                      className="absolute inset-0 rounded-full bg-[#F8E8A8] shadow-[0_2px_10px_-3px_rgba(41,37,46,0.16)]"
                    />
                  )}

                  <motion.span
                    className="relative z-10 flex items-center justify-center"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : isActive
                          ? {
                              y: -1,
                              scale: 1.08,
                              rotate: [0, getActiveIconRotation(item.id), 0],
                            }
                          : { y: 0, scale: 1, rotate: 0 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : {
                            y: ICON_SPRING,
                            scale: ICON_SPRING,
                            rotate: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
                          }
                    }
                  >
                    {item.renderIcon(isActive)}
                  </motion.span>
                </span>

                <motion.span
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : {
                          opacity: isActive ? 1 : 0.72,
                          y: isActive ? 0 : 0.5,
                        }
                  }
                  transition={{ duration: 0.18 }}
                  className="text-[10px] sm:text-[11px] tracking-tight leading-none truncate max-w-full"
                >
                  {item.label}
                </motion.span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>
    </nav>
  );
};
