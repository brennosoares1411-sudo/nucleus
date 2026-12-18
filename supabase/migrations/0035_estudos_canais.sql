-- Estudos (M1), fase E5, 18/12: a ponte do PC (vídeos do Telegram e arquivos da pasta tocam dentro da aula).
-- estudos.ponte = endereço https da ponte (Tailscale) e a chave que ela mostra ao iniciar. A sessão do Telegram nunca sai do PC.
alter table public.preferencias add column if not exists estudos jsonb not null default '{}';

-- Canais do Telegram que viraram curso, com o jeito de ler as legendas (padrão).
create table if not exists public.estudos_canais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  canal text not null check (canal ~ '^-?[0-9]{1,20}$'),
  titulo text not null check (length(titulo) between 1 and 300),
  padrao text not null check (padrao in ('simples', 'medcel', 'pasta', 'partes', 'pf', 'arquivo', 'blocos', 'vitrine', 'secoes')),
  curso_id uuid references public.estudos_cursos on delete set null,
  indexado_em timestamptz not null default now(),
  unique (user_id, canal)
);

alter table public.estudos_canais enable row level security;
create policy "dono lê" on public.estudos_canais for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.estudos_canais for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.estudos_canais for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estudos_canais for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.estudos_canais to authenticated, service_role;
