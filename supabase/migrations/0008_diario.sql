-- Fase 5: Diário e Anotações. Tudo é escrito primeiro no aparelho (offline) e sincronizado depois (lib/sync.ts).
-- Os ids nascem no aparelho. atualizado_em é sempre o do banco: é por ele que se descobre edição em dois lugares.
-- Sem chaves estrangeiras entre estas tabelas, de propósito: a ordem de envio não importa e apagar um caderno
-- não altera as notas por trás (elas passam a "sem caderno").

-- Humor do dia. id = a data (AAAA-MM-DD), para PC e iPhone falarem do mesmo dia.
create table public.dias (
  id text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  humor int check (humor between 1 and 5),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.registros (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  hora text not null check (hora ~ '^\d{2}:\d{2}$'),
  texto text not null default '',
  fotos text[] not null default '{}',   -- caminhos no bucket "diario"
  atualizado_em timestamptz not null default now()
);
create index on public.registros (user_id, data);

create table public.cadernos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default '',
  cor text not null default '#2b2523',
  atualizado_em timestamptz not null default now()
);

-- blocos = [{id, t, x, ok}]; texto = os blocos em texto corrido, para a busca.
create table public.notas (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  caderno_id uuid,
  titulo text not null default '',
  blocos jsonb not null default '[]',
  texto text not null default '',
  fixada boolean not null default false,
  editada_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.artigos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text not null default '',
  etapa text not null default 'ideia' check (etapa in ('ideia', 'rascunho', 'revisao', 'finalizado')),
  blocos jsonb not null default '[]',
  texto text not null default '',
  refs jsonb not null default '[]',
  editada_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.versoes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  artigo_id uuid not null,
  titulo text not null default '',
  blocos jsonb not null default '[]',
  refs jsonb not null default '[]',
  motivo text not null default '',
  criada_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.versoes (user_id, artigo_id);

-- Um registro por foto enviada, para o backup saber o que já foi para o Drive.
create table public.anexos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  caminho text not null unique,
  no_drive boolean not null default false,
  criado_em timestamptz not null default now()
);

create or replace function public.carimbar() returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := clock_timestamp(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['dias', 'registros', 'cadernos', 'notas', 'artigos', 'versoes', 'anexos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    if t <> 'anexos' then
      execute format('create trigger carimbar before insert or update on public.%I for each row execute function public.carimbar()', t);
    end if;
  end loop;
end $$;

-- Fotos: bucket privado; cada usuário só mexe na própria pasta (<user_id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('diario', 'diario', false, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "diario: dono lê" on storage.objects for select to authenticated
  using (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "diario: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "diario: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text);
