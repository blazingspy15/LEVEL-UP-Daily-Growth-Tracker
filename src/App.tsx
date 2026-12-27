import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './store/AppContext';
import { BottomNav } from './components/layout/BottomNav';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { HomeView } from './components/views/HomeView';
import { HabitsView } from './components/views/HabitsView';
import { SkillsView } from './components/views/SkillsView';
import { ProgressView } from './components/views/ProgressView';
import { ProfileView } from './components/views/ProfileView';
import { FocusTimerModal } from './components/timer/FocusTimerModal';
import { ReflectionModal } from './components/reflection/ReflectionModal';
import { ToastStack } from './components/ui/ToastStack';
import { LevelUpModal } from './components/ui/LevelUpModal';
import { SplashScreen } from './components/ui/SplashScreen';
import { hideNativeSplash, registerNativeLifecycleListeners } from './lib/native';
import type { TabId } from './types';

function AppShell() {
  const {
    state,
    isHydrated,
    storageError,
    timerOpen,
    setTimerOpen,
    reflectionOpen,
    setReflectionOpen,
    levelUp,
    dismissLevelUp,
  } = useApp();
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [progressSubTab, setProgressSubTab] = useState<string | undefined>(undefined);
  const [openHabitCreate, setOpenHabitCreate] = useState(false);
  const [quickLogSkillId, setQuickLogSkillId] = useState<string | null>(null);
  const [swUpdateReg, setSwUpdateReg] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setShowSplash(false);
      void hideNativeSplash();
    }, 550);
    return () => window.clearTimeout(id);
  }, []);

  // Listen for PWA Service Worker update available
  useEffect(() => {
    const onSwUpdate = (e: Event) => {
      const reg = (e as CustomEvent<ServiceWorkerRegistration>).detail;
      if (reg) setSwUpdateReg(reg);
    };
    window.addEventListener('levelup-sw-update', onSwUpdate);
    return () => window.removeEventListener('levelup-sw-update', onSwUpdate);
  }, []);

  // Android hardware back button & resume handling
  useEffect(() => {
    return registerNativeLifecycleListeners({
      onBackButton: () => {
        if (levelUp) {
          dismissLevelUp();
          return true;
        }
        if (timerOpen) {
          setTimerOpen(false);
          return true;
        }
        if (reflectionOpen) {
          setReflectionOpen(false);
          return true;
        }
        if (openHabitCreate) {
          setOpenHabitCreate(false);
          return true;
        }
        if (quickLogSkillId) {
          setQuickLogSkillId(null);
          return true;
        }
        if (activeTab !== 'home') {
          setActiveTab('home');
          return true;
        }
        return false;
      },
      onAppResume: () => {
        window.dispatchEvent(new Event('focus'));
      },
    });
  }, [
    levelUp,
    dismissLevelUp,
    timerOpen,
    setTimerOpen,
    reflectionOpen,
    setReflectionOpen,
    openHabitCreate,
    quickLogSkillId,
    activeTab,
  ]);

  const handleApplySwUpdate = () => {
    swUpdateReg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    setSwUpdateReg(null);
    window.location.reload();
  };

  const handleNavigate = (tab: TabId, subTab?: string) => {
    if (tab === 'progress') setProgressSubTab(subTab);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickAddHabit = () => {
    setActiveTab('habits');
    setOpenHabitCreate(true);
  };

  const handleQuickLogSkill = (skillId?: string) => {
    setActiveTab('skills');
    if (skillId) {
      setQuickLogSkillId(skillId);
    } else if (state.skills.length > 0) {
      setQuickLogSkillId(state.skills[0].id);
    }
  };

  const keepSplash = showSplash || !isHydrated;

  return (
    <>
      <AnimatePresence>{keepSplash && <SplashScreen />}</AnimatePresence>

      {!isHydrated ? null : !state.profile.onboardingCompleted ? (
        <OnboardingFlow />
      ) : (
        <div className="min-h-[100dvh] overflow-x-clip bg-bg text-ink subtle-grid-bg">
          {storageError && (
            <div
              role="alert"
              className="mx-auto max-w-lg bg-amber-500/20 px-4 py-2 text-center text-xs font-semibold text-amber-300"
            >
              {storageError}
            </div>
          )}

          {swUpdateReg && (
            <div className="mx-auto flex max-w-lg items-center justify-between gap-2 bg-accent-soft px-4 py-2 text-xs font-semibold text-ink">
              <span>New version of LEVEL UP available.</span>
              <button
                onClick={handleApplySwUpdate}
                className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-accent-ink"
              >
                <RefreshCw className="h-3 w-3" />
                Update
              </button>
            </div>
          )}

          <main className="mx-auto min-h-[100dvh] max-w-lg px-4 pt-3 pb-[env(safe-area-inset-bottom)] safe-top">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {activeTab === 'home' && (
                  <HomeView
                    onNavigate={handleNavigate}
                    onQuickAddHabit={handleQuickAddHabit}
                    onQuickLogSkill={handleQuickLogSkill}
                  />
                )}
                {activeTab === 'habits' && (
                  <HabitsView
                    externalCreateOpen={openHabitCreate}
                    onExternalCreateClose={() => setOpenHabitCreate(false)}
                  />
                )}
                {activeTab === 'skills' && (
                  <SkillsView
                    quickLogSkillId={quickLogSkillId}
                    onQuickLogHandled={() => setQuickLogSkillId(null)}
                  />
                )}
                {activeTab === 'progress' && (
                  <ProgressView
                    key={progressSubTab ?? 'default'}
                    initialSubTab={progressSubTab}
                  />
                )}
                {activeTab === 'profile' && <ProfileView />}
              </motion.div>
            </AnimatePresence>
          </main>

          <BottomNav
            activeTab={activeTab}
            onSelect={(tab) => handleNavigate(tab)}
          />
          <FocusTimerModal />
          <ReflectionModal
            open={reflectionOpen}
            onClose={() => setReflectionOpen(false)}
          />
          <LevelUpModal />
        </div>
      )}

      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </MotionConfig>
  );
}
