-- Fase 2, leva (a): contas, categorias, regras e transações. Mesmo modelo de RLS da 0002 (dono lê/cria/altera/apaga).
-- Valores em reais: negativo = saiu, positivo = entrou.

create table public.contas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  banco text not null default 'outro',      -- nubank, bradesco, santander, vr, outro (define o logo)
  tipo text not null check (tipo in ('corrente', 'cartao', 'poupanca', 'vr')),
  principal boolean not null default false, -- conta onde cai o salário; "pix" no lançamento rápido usa ela
  fecha int check (fecha between 1 and 31), -- cartão: dia do fechamento
  vence int check (vence between 1 and 31), -- cartão: dia do vencimento
  limite numeric(12, 2),
  arquivada boolean not null default false,
  criado_em timestamptz not null default now()
);

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  pai_id uuid references public.categorias on delete cascade, -- subcategoria
  grupo text not null check (grupo in ('despesa', 'entrada', 'movimento')), -- movimento não conta como gasto
  icone text,
  cor text,                                  -- c1..c8 da paleta, 'dinheiro' ou null (cinza)
  fixa boolean not null default false,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

-- Trecho da descrição (maiúsculo, sem acento) → categoria. Nasce da correção na revisão.
create table public.regras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  trecho text not null check (length(trecho) >= 2),
  categoria_id uuid not null references public.categorias on delete cascade,
  criado_em timestamptz not null default now(),
  unique (user_id, trecho)
);

create table public.transacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  conta_id uuid not null references public.contas on delete cascade,
  data date not null,                       -- dia da compra (São Paulo)
  descricao text not null,
  valor numeric(12, 2) not null check (valor <> 0),
  categoria_id uuid references public.categorias on delete set null,
  revisar boolean not null default true,    -- sem categoria confirmada: aparece na revisão
  sugestao_id uuid references public.categorias on delete set null, -- palpite do Gemini, só mostrado
  fatura date,                              -- cartão: vencimento da fatura em que esta linha conta
  compra_id uuid,                           -- liga as parcelas da mesma compra
  parcela int,
  parcelas int,
  externo_id text,                          -- FITID do OFX, id do CSV ou id da parcela: trava contra duplicar
  origem text not null default 'manual' check (origem in ('manual', 'ofx', 'csv', 'atalho')),
  notas text,
  criado_em timestamptz not null default now(),
  unique (conta_id, externo_id)
);
create index transacoes_data on public.transacoes (user_id, data desc);
create index transacoes_fatura on public.transacoes (conta_id, fatura) where fatura is not null;

-- Salário confirmado por mês financeiro: { "2026-12": "2026-12-04" }. Sem confirmação vale o 5º dia útil.
alter table public.preferencias add column salarios jsonb not null default '{}';
-- Lembrete das 21h (só em dia sem lançamento): desligável junto dos outros avisos.
alter table public.preferencias alter column avisos set default '{"compromissos": true, "tarefas": true, "gastos": true}';

do $$
declare t text;
begin
  foreach t in array array['contas', 'categorias', 'regras', 'transacoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
