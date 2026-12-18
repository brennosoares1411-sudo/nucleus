-- Trocas de música: comentários em cada música, como um chatzinho por faixa (18/12).
-- Mesmo modelo de musica_recs: a linha é sua (user_id), de_mim diz quem escreveu. A pessoa do link escreve pelo
-- servidor (service role), que confere o token e o amigo_id; você escreve com login (RLS).

create table public.musica_rec_comentarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amigo_id uuid not null references public.musica_amigos on delete cascade,
  rec_id uuid not null references public.musica_recs on delete cascade,
  de_mim boolean not null,                   -- true: você escreveu; false: ela escreveu
  texto text not null check (length(trim(texto)) between 1 and 1000),
  lido_em timestamptz,                       -- quando o outro lado abriu a conversa da música
  criado_em timestamptz not null default now()
);
create index on public.musica_rec_comentarios (rec_id, criado_em);
create index on public.musica_rec_comentarios (amigo_id, criado_em);

alter table public.musica_rec_comentarios enable row level security;
create policy "dono lê" on public.musica_rec_comentarios for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.musica_rec_comentarios for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.musica_rec_comentarios for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.musica_rec_comentarios for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.musica_rec_comentarios to authenticated, service_role;
