-- Guarda-roupa das rodas: peça suja sai do sorteio e da sugestão até "Roupa lavada".
alter table public.pecas add column if not exists suja boolean not null default false;

notify pgrst, 'reload schema';
