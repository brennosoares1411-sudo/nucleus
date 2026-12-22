-- Estúdio com Biblioteca, Projetos e Mural em canvas; Teclado com a aula feita de um vídeo. Só acrescenta: nada é apagado.

-- ---------- músicas e projetos ----------
alter table public.estudio_musicas
  add column if not exists status text check (status in ('ideia', 'andamento', 'concluida', 'arquivada')),
  add column if not exists estrelas smallint not null default 0 check (estrelas between 0 and 5);
-- as etapas antigas (0 a 6) viram um dos quatro status; a coluna etapa continua guardada
update public.estudio_musicas set status = case when etapa = 0 then 'ideia' when etapa >= 6 then 'concluida' else 'andamento' end where status is null;
alter table public.estudio_musicas alter column status set default 'ideia';
alter table public.estudio_musicas alter column status set not null;

alter table public.estudio_projetos
  add column if not exists tipo text check (tipo is null or char_length(tipo) <= 30),
  add column if not exists conceito text not null default '' check (char_length(conceito) <= 50000);

-- anexos: além de links, o caminho de um .flp ou .als no computador
alter table public.estudio_anexos drop constraint if exists estudio_anexos_url_check;
alter table public.estudio_anexos add constraint estudio_anexos_url_check
  check (char_length(url) <= 2000 and (url ~ '^https?://' or url ~* '\.(flp|als)$'));

-- ---------- mural ----------
alter table public.mural_itens drop constraint if exists mural_itens_tipo_check;
alter table public.mural_itens add constraint mural_itens_tipo_check
  check (tipo in ('imagem', 'frase', 'cor', 'link', 'texto', 'lista', 'emoji', 'secao', 'cartao', 'audio'));
alter table public.mural_itens drop constraint if exists mural_itens_x_check;
alter table public.mural_itens drop constraint if exists mural_itens_y_check;
alter table public.mural_itens drop constraint if exists mural_itens_largura_check;
alter table public.mural_itens alter column x type numeric(8, 1), alter column y type numeric(8, 1);
alter table public.mural_itens
  add constraint mural_itens_x_check check (x between -100000 and 100000),
  add constraint mural_itens_y_check check (y between -100000 and 100000),
  add constraint mural_itens_largura_check check (largura between 40 and 5000),
  add column if not exists altura int check (altura is null or altura between 30 and 5000), -- null = ainda sem lugar no canvas
  add column if not exists dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object');

create table if not exists public.mural_setas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  de uuid not null references public.mural_itens on delete cascade,
  para uuid not null references public.mural_itens on delete cascade,
  primary key (de, para),
  check (de <> para)
);
alter table public.mural_setas enable row level security;
create policy "dono lê" on public.mural_setas for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.mural_setas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.mural_setas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.mural_setas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.mural_setas to authenticated, service_role;

-- ---------- teclado: a aula ----------
-- aula = {versao, fonte, video, partes: [{nome, t0, t1, bpm, batidas, tempos, exato, textos}]}; null = música só com cifra.
-- As notas da mão esquerda como no vídeo ficam em `esquerda`, no formato da melodia.
alter table public.teclado_musicas
  add column if not exists aula jsonb check (aula is null or jsonb_typeof(aula) = 'object'),
  add column if not exists esquerda jsonb not null default '[]'::jsonb check (jsonb_typeof(esquerda) = 'array');

notify pgrst, 'reload schema';
