-- Fase 0: base. Usuário único, dados isolados por RLS.

-- 1. Só e-mails desta lista conseguem criar conta (o e-mail é inserido à parte, fora do repositório).
create table public.acesso_permitido (email text primary key);
alter table public.acesso_permitido enable row level security; -- sem políticas: ninguém lê pela API

create function public.barrar_desconhecidos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.acesso_permitido where lower(email) = lower(new.email)) then
    raise exception 'Acesso restrito';
  end if;
  return new;
end $$;

create trigger barrar_desconhecidos before insert on auth.users
  for each row execute function public.barrar_desconhecidos();

-- 2. Preferências (tema). Primeira tabela com dados do usuário: modelo de RLS para as próximas.
create table public.preferencias (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  tema text not null default 'sistema' check (tema in ('sistema', 'claro', 'escuro')),
  atualizado_em timestamptz not null default now()
);
alter table public.preferencias enable row level security;
create policy "dono lê" on public.preferencias for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.preferencias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.preferencias for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 3. Integrações (token do Google Drive). Sem políticas: só o servidor, com a chave secreta, lê e grava.
create table public.integracoes (
  user_id uuid primary key references auth.users on delete cascade,
  google_refresh_token text,
  drive_pasta_id text,
  ultimo_backup timestamptz,
  ultimo_erro text
);
alter table public.integracoes enable row level security;

-- 4. Permissões explícitas (projetos novos podem não expor tabelas novas à API automaticamente).
grant select, insert, update on public.preferencias to authenticated;
grant select, insert, update, delete on public.preferencias, public.integracoes to service_role;
