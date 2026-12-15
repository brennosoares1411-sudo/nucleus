-- Ideias escolhidas (dezembro/2026): pessoas, água, fotos com local, retrospectiva e integrações.

-- Pessoas: como conheci, presente ligado à Wishlist e encontros de grupo.
alter table public.pessoas add column if not exists como_conheci text;
alter table public.presentes add column if not exists desejo_id uuid references public.desejos on delete set null;

create table if not exists public.encontros_grupo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  grupo text not null check (length(trim(grupo)) > 0),
  nome text not null check (length(trim(nome)) > 0),
  data date not null,
  local text,
  confirmados jsonb not null default '{}', -- {pessoa_id: 'sim' | 'nao'}
  criado_em timestamptz not null default now()
);

-- Água do dia (ml por dia).
create table if not exists public.agua (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dia date not null,
  ml int not null default 0 check (ml >= 0),
  primary key (user_id, dia)
);

do $$
declare t text;
begin
  foreach t in array array['encontros_grupo', 'agua'] loop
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

-- Histórico de preço por item do estoque (vem do valor unitário da nota fiscal).
create table if not exists public.precos_item (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,                -- nome do item no estoque, sem acento e minúsculo (chave de busca)
  rotulo text not null,              -- nome como aparece para você
  data date not null,
  valor numeric(12, 2) not null check (valor > 0),
  unidade text not null default 'un', -- unidade do preço: un, kg, l...
  criado_em timestamptz not null default now()
);
create index if not exists precos_item_busca on public.precos_item (user_id, nome, data);
alter table public.precos_item enable row level security;
create policy "dono lê" on public.precos_item for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.precos_item for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.precos_item for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.precos_item for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.precos_item to authenticated, service_role;

-- Diário: áudio nos registros e lugar das fotos (rolo com mapa).
alter table public.registros add column if not exists audios text[] not null default '{}';
alter table public.registros add column if not exists locais jsonb not null default '{}'; -- { caminho_da_foto: [lat, lng] }
update storage.buckets set file_size_limit = 12582912,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/x-m4a']
where id = 'diario';

-- Guarda-roupa: preço da peça (etiqueta com custo por uso).
alter table public.pecas add column if not exists preco numeric(12, 2) check (preco >= 0);
