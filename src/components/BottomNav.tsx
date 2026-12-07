import React from 'react';
import { motion } from 'motion/react';
import { CalendarHeart, Clock, Mail, Sparkles, StickyNote } from 'lucide-react';
import type { AppRole, Invitation, NavTab, Plan } from '../types';

interface BottomNavProps {
  role: AppRole;
  invitation: Invitation;
  plan: Plan | null;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ReactNode;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  role,
  invitation,
  plan,
  activeTab,
  onSelectTab,
}) => {
  const items: NavItem[] = [
    {
      id: 'home',
      label: 'Inicio',
      icon: <Clock className="w-5 h-5" />,
    },
  ];

  items.push({
    id: 'distractions',
    label: 'Distracciones',
    icon: <Sparkles className="w-5 h-5" />,
  });

  items.push({
    id: 'wall',
    label: 'Notas',
    icon: <StickyNote className="w-5 h-5" />,
  });

  if (role === 'guest') {
    if (invitation.planSent) {
      items.push({
        id: 'letter',
        label: 'Invitación',
        icon: <Mail className="w-5 h-5" />,
      });
    }
  } else {
    if (invitation.status === 'accepted') {
      items.push({
        id: 'planning',
        label: 'Planificar',
        icon: <CalendarHeart className="w-5 h-5" />,
      });
    }
    if (plan || invitation.planSent) {
      items.push({
        id: 'letter',
        label: 'Invitación',
        icon: <Mail className="w-5 h-5" />,
      });
    }
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#F7F4EF]/94 backdrop-blur-md border-t border-[#29252E]/10 pb-safe"
    >
      <div
        className="max-w-xl mx-auto grid items-center h-[54px] sm:h-14 px-1 sm:px-2"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-2xl transition-colors min-h-[44px] ${
                isActive
                  ? 'text-[#29252E] font-semibold'
                  : 'text-[#29252E]/50 hover:text-[#29252E]/80'
              }`}
            >
              <span className="relative px-2 sm:px-3 py-1 rounded-full flex items-center justify-center">
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#F8E8A8]"
                  />
                )}
                <span className="relative z-10">{item.icon}</span>
              </span>
              <span className="text-[10px] sm:text-[11px] tracking-tight leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
