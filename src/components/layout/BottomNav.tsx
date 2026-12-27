import { motion } from 'framer-motion';
import {
  Home,
  CheckSquare,
  Brain,
  BarChart3,
  User,
} from 'lucide-react';
import type { TabId } from '../../types';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'habits', label: 'Habits', icon: CheckSquare },
  { id: 'skills', label: 'Skills', icon: Brain },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface/85 glass-nav"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pt-1.5 safe-bottom">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className="relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition active:scale-95"
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <motion.span
                  layoutId="nav-active-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-x-2 top-0.5 h-0.5 rounded-full bg-accent"
                />
              )}
              <Icon
                className={`h-5 w-5 transition-colors ${
                  active ? 'text-accent' : 'text-faint'
                }`}
                strokeWidth={active ? 2.4 : 1.9}
              />
              <span
                className={`text-[10px] font-semibold tracking-tight transition-colors ${
                  active ? 'text-ink' : 'text-faint'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
