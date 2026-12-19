-- M18 Sala de teclado: o vídeo do YouTube escolhido para a música (tutorial de piano ou a gravação original).
alter table public.teclado_musicas
  add column if not exists tutorial text check (tutorial is null or tutorial ~ '^[A-Za-z0-9_-]{6,20}$');
