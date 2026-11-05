-- 권한 점검: SQL Editor에 붙여 넣고 실행. 끝에서 일부러 예외를 내서 모든 변경을 되돌린다(테스트 사용자도 남지 않음).
-- 기대 결과(오류 메시지 안의 RESULT):
--   profiles by trigger=2; A insert experiment ok; A insert observation ok; A insert baseline ok; A finish experiment ok;
--   A writes own result ok; A change owner denied (good); A insert result denied (good); A sees obs=1; B sees obs=0; B sees baselines=0;
--   B update A result rows=0; B delete A obs rows=0; A delete own obs rows=1; A upload own folder ok; A upload into B folder denied (good);
--   B sees files=0; A sees files=1; anon denied (good);
-- 0004(폰 안 분석)부터 앱이 본인 행의 결과 열을 쓴다. 마지막 확인(2026-11-05): 위와 동일
do $$
declare
  a uuid := '11111111-1111-4111-8111-111111111111';
  b uuid := '22222222-2222-4222-8222-222222222222';
  exp_id uuid := gen_random_uuid();
  obs_id uuid := gen_random_uuid();
  report text := '';
  n int;
begin
  insert into auth.users (id, email, aud, role) values (a, 'rls-test-a@example.invalid', 'authenticated', 'authenticated'),
                                                     (b, 'rls-test-b@example.invalid', 'authenticated', 'authenticated');
  select count(*) into n from public.profiles where id in (a, b);
  report := report || format('profiles by trigger=%s; ', n);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

  insert into public.experiments (id, title, change_type, start_at, end_at, schedule_days)
    values (exp_id, '테스트', 'shampoo', current_date, current_date + 27, '{1,4}');
  report := report || 'A insert experiment ok; ';
  insert into public.observations (id, image_path, washed_hours_ago, tags, experiment_id)
    values (obs_id, a::text || '/' || obs_id::text || '/original.jpg', 9, '{음주}', exp_id);
  report := report || 'A insert observation ok; ';
  insert into public.experiment_baselines (experiment_id, observation_id) values (exp_id, obs_id);
  report := report || 'A insert baseline ok; ';
  update public.experiments set status = 'finished' where id = exp_id;
  report := report || 'A finish experiment ok; ';

  update public.observations set status = 'done', result = '{}', model_version = 'test' where id = obs_id;
  report := report || 'A writes own result ok; ';
  begin
    update public.observations set user_id = b where id = obs_id;
    report := report || 'A change owner ALLOWED (bad); ';
  exception when insufficient_privilege then report := report || 'A change owner denied (good); ';
  end;
  begin
    insert into public.experiments (title, change_type, start_at, end_at, result) values ('x', 'shampoo', current_date, current_date, '{}');
    report := report || 'A insert result ALLOWED (bad); ';
  exception when insufficient_privilege then report := report || 'A insert result denied (good); ';
  end;

  select count(*) into n from public.observations;
  report := report || format('A sees obs=%s; ', n);

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.observations;
  report := report || format('B sees obs=%s; ', n);
  select count(*) into n from public.experiment_baselines;
  report := report || format('B sees baselines=%s; ', n);
  update public.observations set status = 'error' where id = obs_id;
  get diagnostics n = row_count;
  report := report || format('B update A result rows=%s; ', n);
  delete from public.observations where id = obs_id;
  get diagnostics n = row_count;
  report := report || format('B delete A obs rows=%s; ', n);

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from public.observations where id = obs_id;
  get diagnostics n = row_count;
  report := report || format('A delete own obs rows=%s; ', n);

  -- 사진 저장소: 내 폴더만
  insert into storage.objects (bucket_id, name, owner) values ('scalp', a::text || '/obs1/original.jpg', a);
  report := report || 'A upload own folder ok; ';
  begin
    insert into storage.objects (bucket_id, name, owner) values ('scalp', b::text || '/obs1/original.jpg', a);
    report := report || 'A upload into B folder ALLOWED (bad); ';
  exception when insufficient_privilege then report := report || 'A upload into B folder denied (good); ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where bucket_id = 'scalp';
  report := report || format('B sees files=%s; ', n);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where bucket_id = 'scalp';
  report := report || format('A sees files=%s; ', n);

  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.observations;
    report := report || format('anon sees obs=%s (should be denied); ', n);
  exception when insufficient_privilege then report := report || 'anon denied (good); ';
  end;

  raise exception 'RESULT: %', report;
end $$;
