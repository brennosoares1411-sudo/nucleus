-- Finanças, revisão de 16/12: nome limpo e editável de cada transação; a regra "lembrar" guarda nome e categoria.
-- `descricao` continua sendo o texto do banco (é dele que saem as regras e a trava contra duplicar).
alter table public.transacoes add column if not exists nome text check (nome is null or length(trim(nome)) > 0);
alter table public.regras add column if not exists nome text check (nome is null or length(trim(nome)) > 0);
-- Regra só de nome (sem categoria) passa a existir.
alter table public.regras alter column categoria_id drop not null;
