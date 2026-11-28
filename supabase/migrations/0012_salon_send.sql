-- 미용실 모드 S2 (ADR 0014): 매장 정보와 "손님에게 보내기" 한 번에.
-- 매장 이름이 있으면 미용실 모드. 디자이너 이름은 리포트·문자에 쓴다.
-- (2026-11-28 Supabase에 먼저 적용된 0012_salon_send + 0012_salon_send_definer를 합쳐 저장소로 옮김)
alter table public.profiles
  add column if not exists salon_name text check (char_length(salon_name) <= 40),
  add column if not exists designer_name text check (char_length(designer_name) <= 20);

-- 손님·공유 표는 직접 쓰지 못하게 하고, 아래 함수로만 만든다
revoke all on public.salon_clients, public.report_shares from anon, authenticated;
grant all on public.salon_clients, public.report_shares to service_role;
grant select, delete on public.salon_clients to authenticated;
grant update (name) on public.salon_clients to authenticated;
grant select on public.report_shares to authenticated;
grant update (revoked_at) on public.report_shares to authenticated;

-- 손님 저장(전화번호 기준, 동의 시각 갱신) → 이 기록을 손님에게 묶기 → 리포트 링크 만들기. 토큰을 돌려준다.
-- security definer: 표에 직접 쓰기 권한은 없고, 함수 안에서 호출한 사람(auth.uid())의 것만 다룬다.
create or replace function public.send_salon_report(
  p_observation uuid,
  p_phone text,
  p_name text,
  p_note text,
  p_next_visit date
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof public.profiles;
  cid uuid;
  tok text;
begin
  if uid is null then raise exception 'login_required'; end if;
  if p_phone !~ '^01[016789][0-9]{7,8}$' then raise exception 'phone_invalid'; end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'note_too_long'; end if;
  perform 1 from public.observations where id = p_observation and user_id = uid and status = 'done';
  if not found then raise exception 'observation_not_found'; end if;
  select * into prof from public.profiles where id = uid;
  if coalesce(btrim(prof.salon_name), '') = '' then raise exception 'salon_name_required'; end if;

  insert into public.salon_clients (owner_id, phone, name, consent_at)
  values (uid, p_phone, nullif(btrim(p_name), ''), now())
  on conflict (owner_id, phone) do update
    set name = coalesce(excluded.name, public.salon_clients.name), consent_at = now()
  returning id into cid;

  update public.observations set client_id = cid where id = p_observation and user_id = uid;

  insert into public.report_shares (observation_id, owner_id, salon_name, designer_name, designer_note, next_visit_on)
  values (p_observation, uid, btrim(prof.salon_name), nullif(btrim(prof.designer_name), ''), nullif(btrim(p_note), ''), p_next_visit)
  returning token into tok;
  return tok;
end;
$$;
revoke all on function public.send_salon_report(uuid, text, text, text, date) from public, anon;
grant execute on function public.send_salon_report(uuid, text, text, text, date) to authenticated;
