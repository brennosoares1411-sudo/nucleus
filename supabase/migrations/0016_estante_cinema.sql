-- Fase 9, etapa 6 (Cultura): capa desenhada do livro (só quando não há capa real) e a imagem de fundo do TMDB para a tela do cinema.
alter table public.livros add column if not exists desenho jsonb;   -- {"cor": "#1f3a5f", "estilo": "classica" | "faixa" | "minimal"}
alter table public.titulos add column if not exists fundo text;     -- caminho do backdrop no TMDB (/abc.jpg)
