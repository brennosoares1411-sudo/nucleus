-- Fase 6: Pessoas, Lugares e Wishlist. A tabela pessoas (0002) é ampliada, sem perder os aniversários.
-- Nada é apagado: os textos antigos (tarefas.vinculo, acertos.pessoa, looks_usados.lugar) continuam; as ligações são colunas novas.

alter table public.pessoas
  add column apelido text,
  add column foto text,                      -- caminho no bucket "mundo"
  add column no_drive boolean not null default false,
  add column grupo text,
  add column relacao text,
  add column telefone text,
  add column email text,
  add column instagram text,
  add column cidade text,
  add column gostos text,
  add column notas text,
  add column datas jsonb not null default '[]',  -- [{nome, data}]
  add column lembrar_dias int check (lembrar_dias between 1 and 730),
  add column pai_id uuid references public.pessoas on delete set null,
  add column mae_id uuid references public.pessoas on delete set null;

create table public.ligacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  a_id uuid not null references public.pessoas on delete cascade,
  b_id uuid not null references public.pessoas on delete cascade,
  tipo text not null,                        -- par, namora, amigo de, irmão de...
  check (a_id <> b_id)
);

create table public.encontros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pessoa_id uuid not null references public.pessoas on delete cascade,
  data date not null,
  nota text
);

create table public.presentes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pessoa_id uuid not null references public.pessoas on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  dado_em date,                              -- vazio = ainda é ideia
  criado_em timestamptz not null default now()
);

create table public.lugares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null default 'Restaurante',
  endereco text,
  bairro text,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  preco int check (preco between 0 and 4),
  indicou text,
  indicou_id uuid references public.pessoas on delete set null,
  link text,
  notas text,
  criado_em timestamptz not null default now()
);

create table public.visitas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  lugar_id uuid not null references public.lugares on delete cascade,
  data date not null,
  pessoas uuid[] not null default '{}',      -- companhia (também conta como "vi essa pessoa")
  comida text,
  nota int check (nota between 1 and 5),
  texto text,
  foto text,
  no_drive boolean not null default false,
  criado_em timestamptz not null default now()
);
create index on public.visitas (user_id, data);

create table public.desejos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  categoria text,
  prioridade int not null default 2 check (prioridade between 1 and 3),
  roupa boolean not null default false,
  foto text,
  no_drive boolean not null default false,
  estado text not null default 'quero' check (estado in ('quero', 'comprado', 'desistido')),
  pago numeric(12, 2),
  resolvido_em date,
  confirmado_em date,                        -- última resposta ao "ainda quero?"
  criado_em timestamptz not null default now()
);

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  desejo_id uuid not null references public.desejos on delete cascade,
  nome text not null,
  link text,
  preco numeric(12, 2) check (preco > 0),
  favorita boolean not null default false,
  automatico boolean not null default false, -- a última conferência conseguiu ler o preço
  conferido_em timestamptz,
  criado_em timestamptz not null default now()
);

-- Menor preço do item em cada dia.
create table public.precos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  desejo_id uuid not null references public.desejos on delete cascade,
  data date not null,
  valor numeric(12, 2) not null,
  unique (desejo_id, data)
);

alter table public.tarefas add column pessoa_id uuid references public.pessoas on delete set null;
alter table public.tarefas add column lugar_id uuid references public.lugares on delete set null;
alter table public.acertos add column pessoa_id uuid references public.pessoas on delete set null;
alter table public.looks_usados add column lugar_id uuid references public.lugares on delete set null;

-- Se o texto antigo for editado, a ligação feita a partir dele cai (volta para "nomes soltos").
create or replace function public.soltar_ligacao() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'tarefas' and new.vinculo is distinct from old.vinculo then new.pessoa_id := null; new.lugar_id := null;
  elsif tg_table_name = 'acertos' and new.pessoa is distinct from old.pessoa then new.pessoa_id := null;
  elsif tg_table_name = 'looks_usados' and new.lugar is distinct from old.lugar then new.lugar_id := null;
  end if;
  return new;
end $$;
create trigger soltar before update of vinculo on public.tarefas for each row execute function public.soltar_ligacao();
create trigger soltar before update of pessoa on public.acertos for each row execute function public.soltar_ligacao();
create trigger soltar before update of lugar on public.looks_usados for each row execute function public.soltar_ligacao();

do $$
declare t text;
begin
  foreach t in array array['ligacoes', 'encontros', 'presentes', 'lugares', 'visitas', 'desejos', 'lojas', 'precos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

-- Fotos de pessoas, visitas e itens: bucket privado; cada usuário só mexe na própria pasta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mundo', 'mundo', false, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "mundo: dono lê" on storage.objects for select to authenticated
  using (bucket_id = 'mundo' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "mundo: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'mundo' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "mundo: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'mundo' and (storage.foldername(name))[1] = (select auth.uid())::text);
