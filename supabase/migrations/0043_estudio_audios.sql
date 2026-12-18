-- M2 Estúdio · S8: áudios da música (beat, voz guia, bounce, mix, master). Usam a mesma fila e o mesmo envio
-- ao Drive das fitas: um áudio da música é uma fita com "papel". "grade" = segundo em que o compasso 1 começa
-- (dali saem as marcas dos blocos na onda, pelo BPM).
alter table public.estudio_fitas
  add column if not exists papel text check (papel is null or papel in ('beat', 'voz', 'bounce', 'mix', 'master')),
  add column if not exists grade numeric(7, 2) not null default 0 check (grade >= 0 and grade <= 3600);
create index if not exists estudio_fitas_papel on public.estudio_fitas (musica_id) where papel is not null;
