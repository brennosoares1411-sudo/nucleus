-- Fase 23: Finanças pelo Meu Pluggy. Contas ligadas a uma conta do Pluggy e transações vindas dele.
alter table public.contas add column if not exists pluggy_id text unique;

alter table public.transacoes drop constraint if exists transacoes_origem_check;
alter table public.transacoes add constraint transacoes_origem_check check (origem in ('manual', 'ofx', 'csv', 'atalho', 'pluggy'));

-- Conexões do Meu Pluggy (itemId de cada banco). Só o servidor lê (integracoes não tem política).
alter table public.integracoes add column if not exists pluggy_itens jsonb not null default '[]'::jsonb;
