-- M2 Estúdio · S2: estrutura (blocos com a letra em ChordPro), versões da letra e rascunho por música.

create table public.estudio_blocos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.estudio_musicas on delete cascade,
  ordem int not null default 0,
  tipo text not null default 'verso' check (tipo in ('intro', 'verso', 'pre', 'refrao', 'ponte', 'hook', 'drop', 'instr', 'outro', 'livre')),
  nome text not null check (char_length(nome) between 1 and 60),
  compassos smallint not null default 8 check (compassos between 1 and 256),
  batidas smallint not null default 4 check (batidas between 1 and 16),
  energia smallint not null default 3 check (energia between 1 and 5),
  repete_de uuid references public.estudio_blocos on delete set null,
  tom text check (tom is null or char_length(tom) <= 6),
  bpm numeric(5, 1) check (bpm is null or bpm between 20 and 300),
  letra text not null default '' check (char_length(letra) <= 20000),
  -- elisões desfeitas por linha: { "texto da linha": [índice da palavra, ...] }
  elisoes jsonb not null default '{}',
  criado_em timestamptz not null default now()
);
create index estudio_blocos_musica on public.estudio_blocos (musica_id);

-- Foto da letra inteira: [{ id, nome, letra }]. Sem nome = automática (uma por sessão de escrita).
create table public.estudio_versoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.estudio_musicas on delete cascade,
  nome text check (nome is null or char_length(nome) between 1 and 80),
  foto jsonb not null default '[]',
  criada_em timestamptz not null default now()
);
create index estudio_versoes_musica on public.estudio_versoes (musica_id, criada_em desc);

create table public.estudio_rascunho (
  musica_id uuid primary key references public.estudio_musicas on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texto text not null default '' check (char_length(texto) <= 50000),
  mexido_em timestamptz not null default now()
);

-- Última vez que a letra mudou: mais de 10 min parado fecha a sessão e guarda uma versão automática.
alter table public.estudio_musicas add column if not exists letra_em timestamptz;

do $$ declare t text; begin foreach t in array array['estudio_blocos', 'estudio_versoes', 'estudio_rascunho'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
end loop; end $$;
