-- 두피로그 초기 스키마
-- 원칙: 모든 행은 user_id로 본인 것만 다룬다(RLS). 분석 결과 열은 모델 서버(service role)만 쓴다(T4).
-- 적용: Supabase 대시보드 > SQL Editor에 붙여 넣고 실행 (또는 supabase db push)

-- ───────────────────────── 프로필 ─────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text,
  concerns text[] not null default '{}',          -- 'oily' | 'dandruff' | 'itch' | 'seborrheic' | 'hair_loss' ...
  lens_model text,
  consent jsonb not null default '{}'::jsonb,      -- {terms, privacy, sensitive_image, non_medical, push, improve_model, agreed_at}
  notification_prefs jsonb not null default '{"days":[1,4],"time":"20:00","experiment":true,"worsened":true}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── 실험 ─────────────────────────
create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  change_type text not null check (change_type in ('shampoo', 'habit', 'add_product', 'custom')),
  product_name text,
  start_at date not null default current_date,
  end_at date not null,
  schedule_days int[] not null default '{1,4}',     -- 0=일 ... 6=토
  status text not null default 'running' check (status in ('running', 'finished', 'stopped')),
  threshold numeric,                                -- 기준 사진 2장으로 정한 이 사용자의 흔들림 (없으면 서버 기본값)
  result jsonb,                                     -- 서버만 씀: {item: improved|worsened|same}
  created_at timestamptz not null default now()
);

-- ───────────────────────── 관측 (촬영 1회) ─────────────────────────
create table if not exists public.observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  site text not null default 'crown',
  image_path text not null,                         -- scalp 버킷 안: {user_id}/{id}/original.jpg
  washed_hours_ago numeric,
  tags text[] not null default '{}',
  usage_check jsonb,                                -- 실험 중 사용법 체크 (예: {"left_minutes": 3})
  device_model text,
  lens_model text,
  experiment_id uuid references public.experiments (id) on delete set null,
  -- ↓ 서버만 쓰는 열
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'done', 'error')),
  error_code text check (error_code in ('quality_low', 'not_scalp', 'server_error')),
  result jsonb,
  model_version text,
  prev_observation_id uuid references public.observations (id) on delete set null,
  changes jsonb not null default '{}'::jsonb,
  condition_match boolean
);

create index if not exists observations_user_created on public.observations (user_id, created_at desc);
create index if not exists observations_experiment on public.observations (experiment_id);

create table if not exists public.experiment_baselines (
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  observation_id uuid not null references public.observations (id) on delete cascade,
  primary key (experiment_id, observation_id)
);

-- ───────────────────────── 권한: 본인 행만 (RLS) ─────────────────────────
alter table public.profiles enable row level security;
alter table public.experiments enable row level security;
alter table public.observations enable row level security;
alter table public.experiment_baselines enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "own experiments" on public.experiments for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own observations" on public.observations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own baselines" on public.experiment_baselines for all to authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = auth.uid()))
  with check (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = auth.uid()));

-- ───────────────────────── 권한: 결과 열은 서버만 (열 단위) ─────────────────────────
-- 기본 권한에 기대지 않고 명시한다 (프로젝트 설정에 따라 public 표가 자동 노출되지 않을 수 있음)
revoke all on public.profiles, public.experiments, public.observations, public.experiment_baselines from anon, authenticated;
grant all on public.profiles, public.experiments, public.observations, public.experiment_baselines to service_role;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, delete on public.experiment_baselines to authenticated;

grant select, delete on public.observations to authenticated;
grant insert (id, site, image_path, washed_hours_ago, tags, usage_check, device_model, lens_model, experiment_id)
  on public.observations to authenticated;
grant update (washed_hours_ago, tags, usage_check, experiment_id) on public.observations to authenticated;

-- experiments.result·threshold는 서버만 쓴다
grant select, delete on public.experiments to authenticated;
grant insert (id, title, change_type, product_name, start_at, end_at, schedule_days) on public.experiments to authenticated;
grant update (title, product_name, end_at, schedule_days, status) on public.experiments to authenticated;

-- 가입 트리거 함수는 트리거로만 실행
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ───────────────────────── 실시간: 분석 완료를 앱이 바로 받도록 ─────────────────────────
alter publication supabase_realtime add table public.observations;

-- ───────────────────────── 사진 저장소 ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scalp', 'scalp', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "own scalp files read" on storage.objects for select to authenticated
  using (bucket_id = 'scalp' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own scalp files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'scalp' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own scalp files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scalp' and (storage.foldername(name))[1] = auth.uid()::text);
