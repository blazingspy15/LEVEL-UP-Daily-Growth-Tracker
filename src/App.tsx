import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

  useEffect(() => {
    const id = window.setTimeout(() => {
      setShowSplash(false);
      void hideNativeSplash();
    }, 620);
    return () => window.clearTimeout(id);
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
    if (skillId) setQuickLogSkillId(skillId);
  };

  return (
    <>
      <AnimatePresence>{showSplash && <SplashScreen />}</AnimatePresence>

      {!state.profile.onboardingCompleted ? (
        <OnboardingFlow />
      ) : (
        <div className="min-h-[100dvh] bg-bg text-ink subtle-grid-bg">
          {storageError && (
            <div className="mx-auto max-w-lg bg-amber-500/20 px-4 py-2 text-center text-xs font-semibold text-amber-300">
              {storageError}
            </div>
          )}

          <main className="mx-auto min-h-[100dvh] max-w-lg px-4 pt-3 safe-top">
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
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
