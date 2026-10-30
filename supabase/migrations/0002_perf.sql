-- 성능 점검(Supabase advisor) 반영
-- 1) RLS에서 auth.uid()를 행마다 다시 부르지 않도록 (select auth.uid())로 감싼다
-- 2) 외래 키에 인덱스

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "own experiments" on public.experiments;
create policy "own experiments" on public.experiments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own observations" on public.observations;
create policy "own observations" on public.observations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own baselines" on public.experiment_baselines;
create policy "own baselines" on public.experiment_baselines for all to authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = (select auth.uid())));

drop policy if exists "own scalp files read" on storage.objects;
drop policy if exists "own scalp files upload" on storage.objects;
drop policy if exists "own scalp files delete" on storage.objects;
create policy "own scalp files read" on storage.objects for select to authenticated
  using (bucket_id = 'scalp' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own scalp files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'scalp' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own scalp files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scalp' and (storage.foldername(name))[1] = (select auth.uid())::text);

create index if not exists experiments_user on public.experiments (user_id, created_at desc);
create index if not exists experiment_baselines_observation on public.experiment_baselines (observation_id);
create index if not exists observations_prev on public.observations (prev_observation_id);
