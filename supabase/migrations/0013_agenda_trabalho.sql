-- Melhorias de 11/12: agenda por link .ics (calendário do trabalho, só leitura) e fim do roteiro de testes.

-- Agendas .ics moram na mesma tabela das do Google, com id "ics:…", e enchem o mesmo espelho `eventos`.
alter table public.agendas add column if not exists ics_url text;
alter table public.agendas add column if not exists ics_erro text;
alter table public.agendas add column if not exists ics_em timestamptz;

-- O roteiro de testes saiu do app. A tabela fica (com as suas notas) até você decidir apagar.
-- Para apagar de vez, rode só esta linha:
-- drop table if exists public.testes_progresso;
