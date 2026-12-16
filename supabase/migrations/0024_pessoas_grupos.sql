-- Pessoas (16/12/2026): grupos de verdade (vários por pessoa, 8 iniciais, editáveis), só parentes como vínculo, campo Ele/Ela.
-- Sai: foto, notas, relação, o grupo em texto e as ligações livres. Pode apagar porque ainda não havia ninguém cadastrado.

-- Grupos: os 8 iniciais vêm prontos; dá para criar, renomear e apagar.
create table if not exists public.grupos_pessoas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 40),
  cor text not null default '#7fe0cf',
  ordem int not null default 0,
  lembrar_dias int check (lembrar_dias between 1 and 730), -- avisa se não vir alguém do grupo nesse tempo
  discreto boolean not null default false,                  -- fora do mural geral; aparece só ao filtrar pelo grupo
  criado_em timestamptz not null default now()
);
create unique index if not exists grupos_pessoas_nome on public.grupos_pessoas (user_id, lower(nome));

do $$
declare t text;
begin
  foreach t in array array['grupos_pessoas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono lê" on public.%I', t);
    execute format('drop policy if exists "dono cria" on public.%I', t);
    execute format('drop policy if exists "dono altera" on public.%I', t);
    execute format('drop policy if exists "dono apaga" on public.%I', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

-- Os 8 iniciais para quem já tem conta (a mesma lista de lib/familia.ts, GRUPOS_INICIAIS).
insert into public.grupos_pessoas (user_id, nome, cor, ordem, discreto)
select u.id, g.nome, g.cor, g.ordem, g.discreto
from auth.users u
cross join (values
  ('Amigos', '#ffd66b', 0, false), ('Trabalho', '#9bd1ff', 1, false), ('Vida amorosa', '#ffc2dd', 2, true), ('Conhecidos', '#b8c4ff', 3, false),
  ('Família', '#ffb4a2', 4, false), ('Escola', '#c9e88a', 5, false), ('Faculdade', '#d8b4fe', 6, false), ('Outros', '#7fe0cf', 7, false)
) as g(nome, cor, ordem, discreto)
on conflict do nothing;

-- Pessoa: vários grupos (na ordem em que foram marcados; o primeiro dá a cor), sexo e par.
alter table public.pessoas
  add column if not exists grupos uuid[] not null default '{}',
  add column if not exists sexo text check (sexo in ('m', 'f')),
  add column if not exists par_id uuid references public.pessoas on delete set null;

-- Apagar um grupo tira o grupo de todo mundo (array não tem chave estrangeira).
create or replace function public.tirar_grupo_apagado() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  update public.pessoas set grupos = array_remove(grupos, old.id) where user_id = old.user_id and old.id = any(grupos);
  return old;
end $$;
drop trigger if exists tirar_grupo_apagado on public.grupos_pessoas;
create trigger tirar_grupo_apagado after delete on public.grupos_pessoas for each row execute function public.tirar_grupo_apagado();

-- Encontros de grupo passam a apontar para o grupo (renomear não quebra nada).
delete from public.encontros_grupo;
alter table public.encontros_grupo drop column if exists grupo;
alter table public.encontros_grupo add column if not exists grupo_id uuid not null references public.grupos_pessoas on delete cascade;

-- Fora: foto, notas, relação, grupo em texto e as ligações livres.
alter table public.pessoas
  drop column if exists foto,
  drop column if exists no_drive,
  drop column if exists notas,
  drop column if exists relacao,
  drop column if exists grupo;
drop table if exists public.ligacoes;
