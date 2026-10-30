-- 사용성 테스트(W13)용 행동 기록. 화면 이름·버튼 같은 사건만 남기고 사진·결과 값은 넣지 않는다.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) <= 64),
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists events_user_created on public.events (user_id, created_at);

alter table public.events enable row level security;
create policy "own events insert" on public.events for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own events read" on public.events for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.events from anon, authenticated;
grant insert (name, props) on public.events to authenticated;
grant select on public.events to authenticated;
grant all on public.events to service_role;

-- 테스트 참가자별 과제 시간 보기 (대시보드 SQL Editor에서 service role로 조회)
create or replace view public.event_timeline with (security_invoker = true) as
select user_id, name, props, created_at,
       created_at - lag(created_at) over (partition by user_id order by created_at) as since_prev
from public.events;

-- "내 기록 모두 삭제"에 행동 기록도 포함
create policy "own events delete" on public.events for delete to authenticated using (user_id = (select auth.uid()));
grant delete on public.events to authenticated;
revoke all on public.event_timeline from anon;
