-- Bilheteria (M43), 17/12: shows, teatro, stand-up, festivais e exposições, do "quero ir" ao canhoto na parede.
-- O print do ingresso fica no bucket "mundo" (pasta do usuário), com o QR lido no aparelho. Aparece na Agenda (camada "Bilheteria").
create table if not exists public.bilheteria (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tipo text not null default 'show' check (tipo in ('show', 'teatro', 'standup', 'festival', 'exposicao', 'outro')),
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200),
  artista text check (length(artista) <= 200),
  status text not null default 'quero' check (status in ('quero', 'comprado', 'fui', 'perdi')),
  data date,
  hora time,
  local text check (length(local) <= 300),
  lugar_id uuid references public.lugares on delete set null,
  preco numeric(10, 2) check (preco >= 0),          -- total pago (todos os ingressos)
  quantidade int not null default 1 check (quantidade between 1 and 20),
  setor text check (length(setor) <= 120),          -- setor, fileira, cadeira
  ingresso text check (length(ingresso) <= 200),    -- print do ingresso no Storage
  qr text check (length(qr) <= 3000),               -- conteúdo do QR lido do print
  link text check (length(link) <= 600),
  nota int check (nota between 1 and 5),
  texto text check (length(texto) <= 4000),
  foto text check (length(foto) <= 200),
  setlist jsonb not null default '[]'::jsonb,
  pessoas uuid[] not null default '{}',
  criado_em timestamptz not null default now()
);
create index if not exists bilheteria_data on public.bilheteria (user_id, data);

-- Artistas que você acompanha: as datas de turnê ficam guardadas aqui (Bandsintown), lidas a pedido.
create table if not exists public.bilheteria_artistas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 200),
  shows jsonb not null default '[]'::jsonb,
  lido_em timestamptz,
  unique (user_id, nome)
);

do $$
declare t text;
begin
  foreach t in array array['bilheteria', 'bilheteria_artistas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
