-- Jogos › LoL: o Riot ID ligado, o último retrato vindo da Riot (elo, maestrias, partidas) e o elo por dia.
create table if not exists public.lol_conta (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  riot_id text not null check (length(riot_id) between 3 and 40),  -- Nome#TAG
  dados jsonb not null default '{}',
  historico jsonb not null default '[]',                            -- [{dia, solo, flex}] em pontos corridos
  atualizado_em timestamptz
);
alter table public.lol_conta enable row level security;
create policy "dono lê" on public.lol_conta for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.lol_conta for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.lol_conta for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.lol_conta for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.lol_conta to authenticated, service_role;
notify pgrst, 'reload schema';
