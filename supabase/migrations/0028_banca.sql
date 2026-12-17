-- Banca (M39), 17/12: notícias dos sites e portais que você escolhe, separados por assunto. Cada assunto vira um jornal
-- na banca. As fontes são feeds RSS/Atom (achados a partir do endereço do site) ou buscas do Google Notícias.
-- As manchetes ficam 14 dias; as guardadas ficam até você tirar.
create table if not exists public.banca_assuntos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 40),
  cor text check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);
create table if not exists public.banca_fontes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  assunto_id uuid not null references public.banca_assuntos on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 120),
  site text check (length(site) <= 600),
  feed text not null check (length(feed) <= 1000),
  atualizado_em timestamptz,
  erro text check (length(erro) <= 300),
  criado_em timestamptz not null default now(),
  unique (assunto_id, feed)
);
create table if not exists public.banca_itens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fonte_id uuid not null references public.banca_fontes on delete cascade,
  guid text not null check (length(guid) <= 600),
  titulo text not null check (length(titulo) <= 400),
  link text not null check (length(link) <= 1200),
  resumo text check (length(resumo) <= 400),
  imagem text check (length(imagem) <= 1000),
  publicado_em timestamptz not null default now(),
  lido boolean not null default false,
  guardado boolean not null default false,
  unique (fonte_id, guid)
);
create index if not exists banca_itens_data on public.banca_itens (user_id, publicado_em desc);

do $$
declare t text;
begin
  foreach t in array array['banca_assuntos', 'banca_fontes', 'banca_itens'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
