-- Estudos (M1), fase E1, 17/12: cursos, fases, módulos, aulas e as fontes de cada aula (professores).
-- Hierarquia flexível: curso → fase (opcional, com o porquê) → módulo (opcional) → aula → fontes.
-- Horas = soma da duração das aulas concluídas (a fonte mais longa de cada aula). Nada é cronometrado.
create table if not exists public.estudos_cursos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200),
  descricao text check (length(descricao) <= 2000),
  tipo text not null default 'videoaulas' check (tipo in ('videoaulas', 'livro', 'idioma')),
  idioma text check (idioma in ('en', 'es', 'fr', 'libras')),
  matiz int not null default 185 check (matiz between 0 and 359),   -- cor própria do curso
  origem text check (length(origem) <= 600),                           -- playlist ou repositório de onde veio
  aberto_em timestamptz,                                               -- último aberto: o "Continuar" sai daqui
  criado_em timestamptz not null default now()
);

create table if not exists public.estudos_fases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  ordem int not null default 0,
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200),
  porque text check (length(porque) <= 2000)
);
create index if not exists estudos_fases_curso on public.estudos_fases (curso_id, ordem);

create table if not exists public.estudos_modulos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  fase_id uuid references public.estudos_fases on delete set null,
  ordem int not null default 0,
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200)
);
create index if not exists estudos_modulos_curso on public.estudos_modulos (curso_id, ordem);

create table if not exists public.estudos_aulas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  modulo_id uuid references public.estudos_modulos on delete set null,
  ordem int not null default 0,
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 300),
  texto text check (length(texto) <= 100000),                          -- visão geral / leitura da aula
  requisitos uuid[] not null default '{}',                             -- só avisam ("falta X antes"); nada tranca
  posicao int not null default 0 check (posicao >= 0),                 -- segundo em que parou
  fonte_id uuid,                                                       -- professor escolhido por último
  concluida_em timestamptz
);
create index if not exists estudos_aulas_curso on public.estudos_aulas (curso_id, ordem);
create index if not exists estudos_aulas_concluidas on public.estudos_aulas (user_id, concluida_em) where concluida_em is not null;

create table if not exists public.estudos_fontes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aula_id uuid not null references public.estudos_aulas on delete cascade,
  ordem int not null default 0,
  tipo text not null check (tipo in ('youtube', 'telegram', 'pdf', 'audio', 'link', 'livro')),
  professor text check (length(professor) <= 120),
  titulo text check (length(titulo) <= 300),
  url text check (length(url) <= 1000),
  ref text check (length(ref) <= 200),                                 -- id do vídeo do YouTube, canal/mensagem do Telegram
  duracao int check (duracao >= 0),                                    -- segundos
  paginas text check (length(paginas) <= 60)                           -- capítulo de livro: "87-112"
);
create index if not exists estudos_fontes_aula on public.estudos_fontes (aula_id, ordem);

do $$
declare t text;
begin
  foreach t in array array['estudos_cursos', 'estudos_fases', 'estudos_modulos', 'estudos_aulas', 'estudos_fontes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
