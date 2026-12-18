-- M18 Sala de teclado · T8: tocar com a original (faixa do Spotify e onde cai o primeiro acorde)
-- e o rascunho de acordes da IA, que entra "não conferido" até você confirmar.
alter table public.teclado_musicas
  add column if not exists original text check (original is null or original ~ '^[A-Za-z0-9]{22}$'),
  add column if not exists original_ini numeric(7,2) not null default 0 check (original_ini >= 0 and original_ini <= 3600),
  add column if not exists conferido boolean not null default true;
