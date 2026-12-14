-- Revisão de 14/12, etapa 3: segundo estoque (limpeza, higiene e casa) e versões próprias de receitas.
alter table public.estoque add column if not exists tipo text not null default 'comida';
alter table public.estoque drop constraint if exists estoque_tipo_check;
alter table public.estoque add constraint estoque_tipo_check check (tipo in ('comida', 'limpeza', 'higiene', 'casa'));
-- Versão própria: aponta para a receita de onde veio (a original continua igual).
alter table public.receitas add column if not exists original_id uuid references public.receitas on delete set null;
