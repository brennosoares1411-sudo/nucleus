-- Passaporte cultural (M45), 17/12: cada filme, série, álbum, livro, receita ou restaurante de um país carimba o passaporte.
-- Os carimbos automáticos vêm do que já está no app (país do TMDB, do MusicBrainz e da cozinha). Os ignorados ficam guardados
-- para não voltarem na próxima conferida. O cache guarda o que já foi perguntado aos sites (inclusive "não achei").
create table if not exists public.passaporte_carimbos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pais text not null check (pais ~ '^[A-Z]{2}$'),
  origem text not null check (origem in ('filme', 'serie', 'livro', 'album', 'receita', 'lugar', 'outro')),
  ref_id uuid,                                        -- o item no módulo de origem (vazio nos carimbos à mão sem item)
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200),
  auto boolean not null default false,
  ignorado boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, origem, ref_id, pais)
);
create index if not exists passaporte_carimbos_pais on public.passaporte_carimbos (user_id, pais);
create table if not exists public.passaporte_cache (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  chave text not null check (length(chave) <= 300),   -- 'tmdb:filme:603', 'mb:caetano veloso'
  paises text[] not null default '{}',
  lido_em timestamptz not null default now(),
  primary key (user_id, chave)
);

do $$
declare t text;
begin
  foreach t in array array['passaporte_carimbos', 'passaporte_cache'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
