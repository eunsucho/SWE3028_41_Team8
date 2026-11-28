-- 미용실 모드 (ADR 0014): 매장 계정이 손님별로 기록을 묶고, 손님에게 리포트 링크를 보낸다.
-- 손님은 로그인 없이 링크(추측할 수 없는 토큰)로 리포트 하나만 본다.
-- 읽기는 Edge Function `shared-report`만 한다 (service role로 shared_report()를 부르고 사진 주소를 서명).
-- anon·authenticated에는 손님 정보나 공유 토큰을 여는 정책을 두지 않는다.
-- (2026-11-28 Supabase에 먼저 적용된 것을 저장소로 옮김. 적용 버전 20261128104607)

-- 손님 (S1). owner_id = 매장(디자이너) 계정
create table if not exists public.salon_clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  phone text not null check (phone ~ '^[0-9]{9,11}$'), -- 숫자만 (01012345678)
  name text,
  consent_at timestamptz, -- 촬영 전에 받은 기록·문자 동의. 없으면 촬영·보내기를 막는다
  created_at timestamptz not null default now(),
  unique (owner_id, phone)
);
alter table public.salon_clients enable row level security;
create policy "own clients" on public.salon_clients for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- 매장 계정이 찍은 기록은 손님에게 묶인다. 개인 사용자 기록은 null
alter table public.observations add column if not exists client_id uuid references public.salon_clients (id) on delete set null;
create index if not exists observations_client_idx on public.observations (client_id, created_at) where client_id is not null;

-- 손님에게 보낸 리포트 (S2에서 만들고 S3에서 연다)
create table if not exists public.report_shares (
  -- 16바이트 난수 → base64url 22자
  token text primary key default rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '='),
  observation_id uuid not null references public.observations (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  salon_name text not null,
  designer_name text,
  designer_note text check (char_length(designer_note) <= 300),
  next_visit_on date,
  booking_url text check (booking_url is null or booking_url ~ '^https://'),
  expires_at timestamptz not null default now() + interval '90 days',
  revoked_at timestamptz,
  open_count int not null default 0,
  first_opened_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists report_shares_obs_idx on public.report_shares (observation_id);
create index if not exists report_shares_owner_idx on public.report_shares (owner_id);
alter table public.report_shares enable row level security;
-- 자기 기록에만 공유를 만들 수 있다
create policy "own shares" on public.report_shares for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.observations o where o.id = observation_id and o.user_id = (select auth.uid()))
  );

-- 링크 하나 → 손님 리포트에 필요한 것만. 전화번호·user_id·손님 이름은 돌려주지 않는다.
-- 방문 목록: 같은 손님(client_id)의 완료 기록, 없으면 같은 계정의 손님 없는 기록. 이 기록 시점까지 최근 12개
create or replace function public.shared_report(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sh public.report_shares;
  ob public.observations;
  visits jsonb;
begin
  select * into sh from public.report_shares
   where token = p_token and revoked_at is null and expires_at > now();
  if not found then return null; end if;

  select * into ob from public.observations where id = sh.observation_id and status = 'done' and result is not null;
  if not found then return null; end if;

  select coalesce(jsonb_agg(v order by v.created_at), '[]'::jsonb) into visits
  from (
    select o.id, o.created_at, o.image_path, o.washed_hours_ago, o.result
      from public.observations o
     where o.status = 'done' and o.result is not null
       and o.created_at <= ob.created_at
       and (case when ob.client_id is not null then o.client_id = ob.client_id
                 else o.user_id = ob.user_id and o.client_id is null end)
     order by o.created_at desc
     limit 12
  ) v;

  update public.report_shares
     set open_count = open_count + 1, first_opened_at = coalesce(first_opened_at, now())
   where token = sh.token;

  return jsonb_build_object(
    'salon_name', sh.salon_name,
    'designer_name', sh.designer_name,
    'designer_note', sh.designer_note,
    'next_visit_on', sh.next_visit_on,
    'booking_url', sh.booking_url,
    'expires_at', sh.expires_at,
    'visits', visits
  );
end;
$$;
revoke all on function public.shared_report(text) from public, anon, authenticated;
grant execute on function public.shared_report(text) to service_role;
