-- Fase 2, levas (b) e (c): orçamento, fixas e renda, saldos, VR, metas, dívidas, pessoas e simulador. Mesmo RLS da 0002.

-- Limite mensal por categoria (orçamento). null = sem limite.
alter table public.categorias add column orcamento numeric(12, 2) check (orcamento > 0);

-- Saldo informado à mão e quando (sem Pluggy, o saldo é o último informado + o que entrou/saiu depois).
-- Recarga: valor que entra sozinho todo mês no dia indicado (VR: 360 no dia 1).
alter table public.contas
  add column saldo numeric(12, 2),
  add column saldo_em date,
  add column recarga numeric(12, 2) check (recarga > 0),
  add column recarga_dia int check (recarga_dia between 1 and 31);

-- Fixas, assinaturas e renda prevista (salário). "trecho" liga às transações (mesmo formato das regras).
create table public.recorrencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null check (tipo in ('fixa', 'assinatura', 'renda')),
  valor numeric(12, 2) not null check (valor > 0),
  dia int not null check (dia between 1 and 31), -- renda: ignorado; o salário cai no 5º dia útil (ou no dia confirmado)
  trecho text,
  categoria_id uuid references public.categorias on delete set null,
  conta_id uuid references public.contas on delete set null,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Metas ligadas a uma caixinha (conta poupança): sem prazo nem aporte; o progresso é o saldo dela.
create table public.metas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  alvo numeric(12, 2) not null check (alvo > 0),
  conta_id uuid references public.contas on delete set null,
  criado_em timestamptz not null default now()
);

create table public.dividas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  saldo numeric(12, 2) not null check (saldo >= 0),
  parcela numeric(12, 2) not null check (parcela > 0),
  juros numeric(6, 3) not null default 0, -- % ao mês
  fim date,
  notas text,
  criado_em timestamptz not null default now()
);

-- A receber (+) e a pagar (−) com pessoas; "dividir compra" cria uma linha por pessoa ligada à transação.
create table public.acertos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pessoa text not null check (length(trim(pessoa)) > 0),
  descricao text not null default '',
  valor numeric(12, 2) not null check (valor <> 0),
  data date not null default current_date,
  transacao_id uuid references public.transacoes on delete set null,
  quitado_em date,
  criado_em timestamptz not null default now()
);

-- Simulador: até 3 cenários salvos (o limite é da tela). blocos e ajustes em JSON.
create table public.cenarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default 'Cenário',
  blocos jsonb not null default '[]',
  ajustes jsonb not null default '{}', -- gasto variável por categoria, quando diferente da média
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

-- Colchão mínimo do simulador e outras escolhas de Finanças.
alter table public.preferencias add column financas jsonb not null default '{"colchao": 500}';

do $$
declare t text;
begin
  foreach t in array array['recorrencias', 'metas', 'dividas', 'acertos', 'cenarios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
