-- LEVEL UP – Daily Growth Tracker (Supabase PostgreSQL Schema)
-- Ready for optional cloud synchronization via Row Level Security (RLS).

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  avatar_emoji text default '🚀',
  avatar_color text default '#A3E635',
  avatar_data_url text,
  joined_date date not null default current_date,
  daily_xp_goal integer not null default 60,
  daily_habit_goal integer not null default 4,
  weekly_learning_hours_goal numeric not null default 7,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  week_start text not null default 'mon' check (week_start in ('mon', 'sun')),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  notifications_enabled boolean not null default false,
  reminder_time text not null default '09:00',
  reminder_days integer[] not null default '{1,2,3,4,5,6,0}',
  streak_freezes integer not null default 1,
  sound_enabled boolean not null default true,
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.habits (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  title text not null,
  category text not null,
  schedule_type text not null check (schedule_type in ('daily', 'weekly', 'custom')),
  custom_days integer[] not null default '{0,1,2,3,4,5,6}',
  weekly_target integer not null default 7,
  target_minutes integer not null default 20,
  xp_reward integer not null default 10,
  reminder_enabled boolean not null default false,
  reminder_time text,
  notes text,
  color text,
  archived boolean not null default false,
  created_date date not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_completions (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  habit_id text not null references public.habits(id) on delete cascade,
  date date not null,
  completed boolean not null default true,
  minutes_spent integer not null default 0,
  completed_at timestamptz not null default now(),
  unique(user_id, habit_id, date)
);

create table if not exists public.rest_days (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  reason text,
  primary key(user_id, date)
);

create table if not exists public.skills (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  category text not null,
  goal text not null,
  target_hours numeric not null default 50,
  color text not null default '#A3E635',
  created_date date not null,
  milestones jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_sessions (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  skill_id text references public.skills(id) on delete set null,
  habit_id text references public.habits(id) on delete set null,
  date date not null,
  minutes integer not null,
  note text not null default '',
  source text not null default 'manual' check (source in ('manual', 'timer')),
  created_at timestamptz not null default now()
);

create table if not exists public.xp_transactions (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  dedupe_key text not null,
  amount integer not null,
  source text not null,
  label text not null,
  date date not null,
  created_at timestamptz not null default now(),
  unique(user_id, dedupe_key)
);

create table if not exists public.challenge_states (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  challenge_id text not null,
  period_key text not null,
  accepted boolean not null default false,
  claimed boolean not null default false,
  unique(user_id, challenge_id, period_key)
);

create table if not exists public.streak_freeze_uses (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  primary key(user_id, date)
);

create table if not exists public.unlocked_achievements (
  user_id uuid not null references auth.users on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key(user_id, achievement_id)
);

alter table public.profiles enable row level security;
alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.rest_days enable row level security;
alter table public.skills enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.xp_transactions enable row level security;
alter table public.challenge_states enable row level security;
alter table public.streak_freeze_uses enable row level security;
alter table public.unlocked_achievements enable row level security;

create policy "Users manage own profile" on public.profiles for all using (auth.uid() = id);
create policy "Users manage own habits" on public.habits for all using (auth.uid() = user_id);
create policy "Users manage own completions" on public.habit_completions for all using (auth.uid() = user_id);
create policy "Users manage own rest days" on public.rest_days for all using (auth.uid() = user_id);
create policy "Users manage own skills" on public.skills for all using (auth.uid() = user_id);
create policy "Users manage own sessions" on public.learning_sessions for all using (auth.uid() = user_id);
create policy "Users manage own xp" on public.xp_transactions for all using (auth.uid() = user_id);
create policy "Users manage own challenges" on public.challenge_states for all using (auth.uid() = user_id);
create policy "Users manage own freeze uses" on public.streak_freeze_uses for all using (auth.uid() = user_id);
create policy "Users manage own achievements" on public.unlocked_achievements for all using (auth.uid() = user_id);
