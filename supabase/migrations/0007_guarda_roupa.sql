-- Fase 4: Guarda-roupa. Peças, looks e o look usado em cada dia. Fotos no Storage (bucket privado). Mesmo RLS da 0002/0006.

-- Peça. Rascunho = chegou (Atalho, colar, arquivo) e ainda não foi revisada: só a foto é certa; o tipo vem na revisão.
-- compartimento: uma das partes fixas do armário (lib/guarda-roupa.ts, COMPARTIMENTOS).
create table public.pecas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default 'Peça' check (length(trim(nome)) > 0),
  tipo text,
  categoria text check (categoria in ('roupas', 'calcados', 'acessorios', 'perfumes')),
  cor text,                  -- #rrggbb
  cor_nome text,
  estacoes text[] not null default '{}',   -- Calor, Meia-estação, Frio (vazio = qualquer)
  ocasioes text[] not null default '{}',   -- Casual, Trabalho, Sair, Treino, Evento (vazio = qualquer)
  tamanho text,
  material text,
  compra date,
  compartimento text,
  foto text not null,        -- caminho no Storage: <user_id>/<uuid>.<png|webp>
  favorita boolean not null default false,
  rascunho boolean not null default true,
  destino text check (destino in ('doar', 'vender', 'manter')),
  destino_em date,
  saiu_em date,              -- doada ou vendida: sai do armário, fica no histórico
  no_drive boolean not null default false, -- foto já copiada para o Google Drive (backup)
  criado_em timestamptz not null default now(),
  check (rascunho or (tipo is not null and categoria is not null))
);
create index on public.pecas (user_id, rascunho);

-- Look salvo: colagem. itens = [{p: id da peça, x, y, s (largura %), r (giro)}].
create table public.looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  ocasiao text,
  favorito boolean not null default false,
  itens jsonb not null default '[]',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Look usado num dia (um por dia). pecas guarda o que foi usado, mesmo se o look mudar depois. O Diário (fase 5) só lê.
create table public.looks_usados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  look_id uuid references public.looks on delete set null,
  pecas uuid[] not null default '{}',
  lugar text,                -- texto livre até Lugares chegar (fase 6)
  ocasiao text,
  criado_em timestamptz not null default now()
);
create unique index on public.looks_usados (user_id, data);

do $$
declare t text;
begin
  foreach t in array array['pecas', 'looks', 'looks_usados'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

-- Fotos: bucket privado; cada usuário só mexe na própria pasta (<user_id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guarda-roupa', 'guarda-roupa', false, 4194304, array['image/png', 'image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "guarda-roupa: dono lê" on storage.objects for select to authenticated
  using (bucket_id = 'guarda-roupa' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "guarda-roupa: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'guarda-roupa' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "guarda-roupa: dono troca" on storage.objects for update to authenticated
  using (bucket_id = 'guarda-roupa' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "guarda-roupa: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'guarda-roupa' and (storage.foldername(name))[1] = (select auth.uid())::text);
