-- M2 Estúdio · S7: a fita esperta. Tom e BPM detectados no aparelho (com a segunda opção e "confirmado"),
-- "sem tempo fixo", aparar sem estragar o original (início e fim em segundos) e marcadores.

alter table public.estudio_fitas
  add column if not exists tom text check (tom is null or char_length(tom) <= 6),
  add column if not exists tom_alt text check (tom_alt is null or char_length(tom_alt) <= 6),
  add column if not exists tom_ok boolean not null default false,
  add column if not exists bpm numeric(5, 1) check (bpm is null or bpm between 20 and 300),
  add column if not exists bpm_alt numeric(5, 1) check (bpm_alt is null or bpm_alt between 20 and 300),
  add column if not exists bpm_ok boolean not null default false,
  add column if not exists sem_tempo boolean not null default false,
  add column if not exists aparar_ini numeric(7, 2) check (aparar_ini is null or aparar_ini >= 0),
  add column if not exists aparar_fim numeric(7, 2) check (aparar_fim is null or aparar_fim > 0),
  add column if not exists marcadores jsonb not null default '[]' check (jsonb_typeof(marcadores) = 'array' and jsonb_array_length(marcadores) <= 100),
  add column if not exists analisada boolean not null default false;
