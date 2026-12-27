import type {
  AchievementDefinition,
  ChallengeDefinition,
  HabitCategory,
  LevelInfo,
} from '../types';

export const APP_STORAGE_KEY = 'level_up_growth_tracker_v1';
export const CURRENT_SCHEMA_VERSION = 2;

export const HABIT_CATEGORIES: HabitCategory[] = [
  'Education',
  'Coding & Technology',
  'Physical Fitness',
  'Mental Health',
  'Reading',
  'Communication',
  'Creativity',
  'Personal Development',
  'Other',
];

export const CATEGORY_COLORS: Record<HabitCategory, string> = {
  Education: '#38BDF8',
  'Coding & Technology': '#A3E635',
  'Physical Fitness': '#F97316',
  'Mental Health': '#A78BFA',
  Reading: '#FBBF24',
  Communication: '#FB7185',
  Creativity: '#E879F9',
  'Personal Development': '#34D399',
  Other: '#94A3B8',
};

export const LEVEL_TIERS = [
  { level: 1, title: 'Beginner', minXp: 0 },
  { level: 2, title: 'Explorer', minXp: 150 },
  { level: 3, title: 'Learner', minXp: 400 },
  { level: 4, title: 'Disciplined', minXp: 800 },
  { level: 5, title: 'Achiever', minXp: 1350 },
  { level: 6, title: 'Expert', minXp: 2100 },
  { level: 7, title: 'Master', minXp: 3200 },
];

export function computeLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let idx = 0;
  for (let i = LEVEL_TIERS.length - 1; i >= 0; i--) {
    if (safeXp >= LEVEL_TIERS[i].minXp) {
      idx = i;
      break;
    }
  }
  const current = LEVEL_TIERS[idx];
  const next = LEVEL_TIERS[idx + 1];
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextXp: current.minXp,
      progressPercent: 100,
      xpIntoLevel: safeXp - current.minXp,
      xpForNextLevel: 0,
      isMax: true,
    };
  }
  const span = next.minXp - current.minXp;
  const into = safeXp - current.minXp;
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next.minXp,
    progressPercent: Math.min(100, Math.round((into / span) * 100)),
    xpIntoLevel: into,
    xpForNextLevel: span,
    isMax: false,
  };
}

export function computeSkillLevel(totalHours: number): {
  level: number;
  hoursInLevel: number;
  hoursForNext: number;
  progress: number;
} {
  // Progressive curve: L1:0-5h, L2:5-15h, L3:15-30h, L4:30-55h, L5:55-90h, L6:90-140h, L7+: +60h
  const thresholds = [0, 5, 15, 30, 55, 90, 140, 200, 280, 400];
  let idx = 0;
  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (totalHours >= thresholds[i]) {
      idx = i;
      break;
    }
  }
  const cur = thresholds[idx];
  const nxt = thresholds[idx + 1] ?? cur + 100;
  const span = nxt - cur;
  const into = totalHours - cur;
  return {
    level: idx + 1,
    hoursInLevel: into,
    hoursForNext: span,
    progress: Math.min(100, Math.round((into / span) * 100)),
  };
}

export const XP_REWARDS = {
  HABIT: 10,
  SKILL_SESSION: 15,
  ALL_DAILY_MISSIONS: 30,
  STREAK_7_DAYS: 50,
  WEEKLY_CHALLENGE: 100,
  MILESTONE: 40,
  FOCUS_SESSION: 15,
  REFLECTION: 15,
};

export const MOTIVATIONAL_QUOTES = [
  "Small daily improvements compound into remarkable results.",
  "Consistency beats intensity every single time.",
  "Focus on the next 20 minutes — momentum does the rest.",
  "You don't need a perfect week. Just don't miss twice.",
  "Every rep, page, and line of code builds your future self.",
  "Discipline is choosing what you want most over what you want now.",
  "Show up today, even at 50%. The streak stays alive.",
  "One focused hour beats four distracted ones.",
  "Your future self is watching what you choose today.",
  "Progress is quiet while it happens, then undeniable.",
];

export const AVATAR_EMOJIS = ['🚀', '⚡', '🔥', '🧠', '🎯', '💻', '♟️', '📚', '🏆', '🌱', '🦾', '✨'];
export const AVATAR_COLORS = ['#A3E635', '#38BDF8', '#A78BFA', '#F97316', '#34D399', '#FB7185', '#FBBF24'];

export const ONBOARDING_GOALS = [
  'Build rock-solid daily discipline',
  'Master coding & tech skills',
  'Ace college academics',
  'Get fitter & healthier',
  'Read & learn consistently',
  'Sharpen focus & reduce distractions',
  'Improve communication & confidence',
];

export interface StarterSkillTemplate {
  name: string;
  category: HabitCategory;
  goal: string;
  targetHours: number;
  color: string;
  milestones: string[];
}

export const STARTER_SKILLS: StarterSkillTemplate[] = [
  {
    name: 'Web Development',
    category: 'Coding & Technology',
    goal: 'Build and deploy 3 full-stack projects',
    targetHours: 100,
    color: '#A3E635',
    milestones: [
      'Complete JavaScript fundamentals',
      'Build a responsive React app',
      'Connect backend API & database',
    ],
  },
  {
    name: 'App Development',
    category: 'Coding & Technology',
    goal: 'Ship a polished mobile app',
    targetHours: 80,
    color: '#38BDF8',
    milestones: [
      'Master navigation & state management',
      'Build local persistence & offline mode',
      'Publish first release',
    ],
  },
  {
    name: 'AI & Machine Learning',
    category: 'Coding & Technology',
    goal: 'Understand ML foundations & build AI apps',
    targetHours: 90,
    color: '#A78BFA',
    milestones: [
      'Finish Python & NumPy refresh',
      'Train first supervised ML model',
      'Build an LLM-powered project',
    ],
  },
  {
    name: 'Chess',
    category: 'Creativity',
    goal: 'Climb +250 rating through tactics & analysis',
    targetHours: 50,
    color: '#FBBF24',
    milestones: [
      'Solve 200 tactical puzzles',
      'Learn 2 solid opening repertoires',
      'Review 25 lost games deeply',
    ],
  },
  {
    name: 'Communication',
    category: 'Communication',
    goal: 'Speak clearly and confidently in any room',
    targetHours: 40,
    color: '#FB7185',
    milestones: [
      'Record 5 practice talks',
      'Lead a study group discussion',
      'Give a 5-minute presentation',
    ],
  },
  {
    name: 'Graphic Design',
    category: 'Creativity',
    goal: 'Build a clean visual design portfolio',
    targetHours: 60,
    color: '#E879F9',
    milestones: [
      'Learn typography & grid systems',
      'Recreate 5 modern UI screens',
      'Design a complete brand kit',
    ],
  },
  {
    name: 'Video Editing',
    category: 'Creativity',
    goal: 'Edit engaging short-form & long-form videos',
    targetHours: 50,
    color: '#F97316',
    milestones: [
      'Master cuts, pacing & audio sync',
      'Learn color grading fundamentals',
      'Finish 3 portfolio edits',
    ],
  },
  {
    name: 'Public Speaking',
    category: 'Communication',
    goal: 'Present ideas calmly with structure',
    targetHours: 35,
    color: '#34D399',
    milestones: [
      'Practice storytelling framework',
      'Eliminate filler words in recordings',
      'Present in front of peers',
    ],
  },
  {
    name: 'Mathematics',
    category: 'Education',
    goal: 'Strengthen problem-solving & intuition',
    targetHours: 60,
    color: '#38BDF8',
    milestones: [
      'Review core calculus/linear algebra',
      'Solve 50 timed problem sets',
      'Teach a concept in your own notes',
    ],
  },
];

export interface StarterHabitTemplate {
  title: string;
  category: HabitCategory;
  targetMinutes: number;
  xpReward: number;
  scheduleType: 'daily' | 'custom';
  customDays: number[];
}

export const STARTER_HABITS: StarterHabitTemplate[] = [
  {
    title: 'Learn coding',
    category: 'Coding & Technology',
    targetMinutes: 45,
    xpReward: 15,
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: 'Practise chess',
    category: 'Creativity',
    targetMinutes: 20,
    xpReward: 10,
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: 'Read a book',
    category: 'Reading',
    targetMinutes: 15,
    xpReward: 10,
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: 'Exercise',
    category: 'Physical Fitness',
    targetMinutes: 30,
    xpReward: 15,
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: 'Mindful breathing / journal',
    category: 'Mental Health',
    targetMinutes: 10,
    xpReward: 10,
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: 'Revise lecture notes',
    category: 'Education',
    targetMinutes: 25,
    xpReward: 10,
    scheduleType: 'custom',
    customDays: [1, 2, 3, 4, 5],
  },
  {
    title: 'Speak / write summary aloud',
    category: 'Communication',
    targetMinutes: 15,
    xpReward: 10,
    scheduleType: 'custom',
    customDays: [1, 3, 5],
  },
];

export const DAILY_CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'dc_learn_30',
    scope: 'daily',
    title: 'Deep Learner',
    description: 'Learn something new for 30 minutes today.',
    xpReward: 30,
    target: 30,
    unit: 'min',
    metric: 'learn_minutes',
    icon: 'book-open',
  },
  {
    id: 'dc_read_15',
    scope: 'daily',
    title: 'Page Turner',
    description: 'Read 10 pages (~15 min) of a book today.',
    xpReward: 25,
    target: 15,
    unit: 'min',
    metric: 'reading_minutes',
    icon: 'bookmark',
  },
  {
    id: 'dc_move_20',
    scope: 'daily',
    title: 'Body in Motion',
    description: 'Exercise for at least 20 minutes today.',
    xpReward: 30,
    target: 20,
    unit: 'min',
    metric: 'fitness_minutes',
    icon: 'dumbbell',
  },
  {
    id: 'dc_skill_45',
    scope: 'daily',
    title: 'Skill Builder',
    description: 'Practise any skill for 45 minutes today.',
    xpReward: 40,
    target: 45,
    unit: 'min',
    metric: 'skill_minutes',
    icon: 'zap',
  },
  {
    id: 'dc_all_habits',
    scope: 'daily',
    title: 'Perfect Sweep',
    description: 'Complete all of today’s scheduled habits.',
    xpReward: 35,
    target: 1,
    unit: 'sweep',
    metric: 'all_habits_today',
    icon: 'check-circle',
  },
];

export const WEEKLY_CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'wc_learn_5h',
    scope: 'weekly',
    title: '5-Hour Scholar',
    description: 'Log 5 hours of focused skill learning this week.',
    xpReward: 100,
    target: 300,
    unit: 'min',
    metric: 'weekly_learn_minutes',
    icon: 'clock',
  },
  {
    id: 'wc_habits_20',
    scope: 'weekly',
    title: 'Consistency Engine',
    description: 'Complete 20 habit sessions this week.',
    xpReward: 100,
    target: 20,
    unit: 'habits',
    metric: 'weekly_habit_count',
    icon: 'layers',
  },
  {
    id: 'wc_read_7',
    scope: 'weekly',
    title: '7-Day Reading Streak',
    description: 'Complete a reading habit every day this week.',
    xpReward: 100,
    target: 7,
    unit: 'days',
    metric: 'weekly_reading_streak',
    icon: 'flame',
  },
  {
    id: 'wc_milestone',
    scope: 'weekly',
    title: 'Milestone Hunter',
    description: 'Finish one skill learning milestone this week.',
    xpReward: 100,
    target: 1,
    unit: 'milestone',
    metric: 'weekly_milestone',
    icon: 'flag',
  },
];

export const ALL_CHALLENGES: ChallengeDefinition[] = [...DAILY_CHALLENGES, ...WEEKLY_CHALLENGES];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach_first_habit',
    title: 'First Step',
    description: 'Complete your very first habit.',
    xpBonus: 20,
    badgeColor: '#A3E635',
    icon: 'sparkles',
    requirementLabel: '1 habit completed',
  },
  {
    id: 'ach_streak_3',
    title: 'Spark Ignited',
    description: 'Maintain a 3-day consistency streak.',
    xpBonus: 30,
    badgeColor: '#F59E0B',
    icon: 'flame',
    requirementLabel: '3-day streak',
  },
  {
    id: 'ach_streak_7',
    title: 'Unstoppable Week',
    description: 'Reach a 7-day streak. Unlocks 1 Streak Freeze!',
    xpBonus: 50,
    grantsFreeze: true,
    badgeColor: '#F97316',
    icon: 'shield',
    requirementLabel: '7-day streak',
  },
  {
    id: 'ach_streak_30',
    title: 'Iron Discipline',
    description: 'Hit a 30-day streak. Unlocks 1 Streak Freeze!',
    xpBonus: 150,
    grantsFreeze: true,
    badgeColor: '#EF4444',
    icon: 'crown',
    requirementLabel: '30-day streak',
  },
  {
    id: 'ach_habits_25',
    title: 'Habit Architect',
    description: 'Complete 25 total habit check-ins.',
    xpBonus: 50,
    badgeColor: '#34D399',
    icon: 'check-check',
    requirementLabel: '25 habits done',
  },
  {
    id: 'ach_hours_10',
    title: 'Deep Worker',
    description: 'Invest 10 hours into skill development.',
    xpBonus: 60,
    grantsFreeze: true,
    badgeColor: '#38BDF8',
    icon: 'brain',
    requirementLabel: '10 learning hours',
  },
  {
    id: 'ach_focus_5',
    title: 'Flow State',
    description: 'Finish 5 Focus Timer sessions.',
    xpBonus: 40,
    badgeColor: '#A78BFA',
    icon: 'timer',
    requirementLabel: '5 timer sessions',
  },
  {
    id: 'ach_milestone_1',
    title: 'Level Shifter',
    description: 'Complete your first skill milestone.',
    xpBonus: 40,
    badgeColor: '#FBBF24',
    icon: 'flag',
    requirementLabel: '1 milestone done',
  },
  {
    id: 'ach_level_3',
    title: 'Rising Learner',
    description: 'Reach overall Level 3.',
    xpBonus: 50,
    badgeColor: '#A3E635',
    icon: 'trophy',
    requirementLabel: 'Reach Level 3',
  },
  {
    id: 'ach_level_5',
    title: 'Elite Achiever',
    description: 'Reach overall Level 5.',
    xpBonus: 100,
    grantsFreeze: true,
    badgeColor: '#E879F9',
    icon: 'award',
    requirementLabel: 'Reach Level 5',
  },
];
