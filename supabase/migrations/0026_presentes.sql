-- Presentes (M29), 17/12: aba dentro de Pessoas. A tabela presentes (0009) ganha status, ocasião, data, preço, link,
-- direção (dei / recebi) e "agradeci". Orçamento por ocasião e ano. Amigo secreto com link individual por participante.
alter table public.presentes add column if not exists status text not null default 'ideia' check (status in ('ideia', 'comprado', 'embrulhado', 'entregue'));
alter table public.presentes add column if not exists ocasiao text not null default 'Aniversário' check (length(ocasiao) <= 40);
alter table public.presentes add column if not exists para_data date;              -- quando vai dar (ou quando ganhou)
alter table public.presentes add column if not exists preco numeric(10, 2) check (preco >= 0);
alter table public.presentes add column if not exists link text check (length(link) <= 600);
alter table public.presentes add column if not exists direcao text not null default 'dei' check (direcao in ('dei', 'recebi'));
alter table public.presentes add column if not exists agradeci boolean not null default false;
alter table public.presentes add column if not exists notas text check (length(notas) <= 1000);
update public.presentes set status = 'entregue' where dado_em is not null and status = 'ideia';

create table if not exists public.presente_orcamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ano int not null check (ano between 2000 and 2100),
  ocasiao text not null check (length(trim(ocasiao)) > 0 and length(ocasiao) <= 40),
  valor numeric(10, 2) not null check (valor >= 0),
  unique (user_id, ano, ocasiao)
);

-- Amigo secreto. Quem tirou quem (tirou_id) não é legível pelo app: só o servidor (service role) grava e só a página
-- do link de cada participante mostra o próprio resultado. Assim nem a sua tela entrega o sorteio dos outros.
create table if not exists public.amigos_secretos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 80),
  data date,
  valor numeric(10, 2) check (valor >= 0),
  sorteado_em timestamptz,
  criado_em timestamptz not null default now()
);
create table if not exists public.amigo_participantes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sorteio_id uuid not null references public.amigos_secretos on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 60),
  pessoa_id uuid references public.pessoas on delete set null,
  token text not null unique check (length(token) >= 20),
  tirou_id uuid references public.amigo_participantes on delete set null,
  visto_em timestamptz
);
create index if not exists amigo_participantes_sorteio on public.amigo_participantes (sorteio_id);

do $$
declare t text;
begin
  foreach t in array array['presente_orcamentos', 'amigos_secretos', 'amigo_participantes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
grant select, insert, update, delete on public.presente_orcamentos, public.amigos_secretos to authenticated, service_role;
-- Participantes: o app lê e cria tudo, menos tirou_id (nem lê, nem grava).
grant select (id, user_id, sorteio_id, nome, pessoa_id, token, visto_em) on public.amigo_participantes to authenticated;
grant insert (sorteio_id, nome, pessoa_id, token) on public.amigo_participantes to authenticated;
grant update (nome, pessoa_id) on public.amigo_participantes to authenticated;
grant delete on public.amigo_participantes to authenticated;
grant select, insert, update, delete on public.amigo_participantes to service_role;
