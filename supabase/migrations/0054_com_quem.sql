-- Cultura, segunda rodada: "assisti com quem" em Filmes e séries (várias pessoas) e comentário em Livros e álbuns.
alter table public.titulos add column if not exists com_quem uuid[] not null default '{}';
alter table public.livros add column if not exists comentario text;
alter table public.albuns add column if not exists comentario text;
notify pgrst, 'reload schema';
