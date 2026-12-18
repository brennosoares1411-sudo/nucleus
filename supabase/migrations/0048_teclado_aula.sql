-- M18 Sala de teclado · T3: progresso por trecho (maior andamento tocado limpo, voltas e último dia).
-- Formato: {"Parte B": {"melhor": 0.65, "voltas": 4, "em": "2026-12-18"}}
alter table public.teclado_musicas
  add column progresso jsonb not null default '{}'::jsonb check (jsonb_typeof(progresso) = 'object');
