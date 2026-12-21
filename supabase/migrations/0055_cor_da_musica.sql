-- Estúdio e Teclado novos: cada música tem a sua cor. Sem esta migração o app funciona: a cor sai do id da música.
alter table public.estudio_musicas add column if not exists cor text check (cor is null or cor ~ '^#[0-9a-f]{6}$');
alter table public.teclado_musicas add column if not exists cor text check (cor is null or cor ~ '^#[0-9a-f]{6}$');
notify pgrst, 'reload schema';
