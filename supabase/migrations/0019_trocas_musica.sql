-- Trocas de música (15/12): você e uma pessoa mandam músicas do YouTube Music uma para a outra.
-- Ela entra por um link secreto (/r/<token>), sem login, e só enxerga essa tela. Tudo dela passa pelo servidor (service role),
-- que confere o token; por isso musica_amigo_push não tem política nenhuma (só o servidor lê e grava).

create table public.musica_amigos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  token text not null unique check (length(token) >= 20),
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);

create table public.musica_recs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amigo_id uuid not null references public.musica_amigos on delete cascade,
  de_mim boolean not null,                   -- true: você mandou; false: ela mandou
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  titulo text not null,
  artista text,
  mensagem text check (length(mensagem) <= 500),
  reacao text check (reacao in ('amei', 'fogo', 'chorei', 'dancei', 'nao')),
  ouvida_em timestamptz,                     -- quando quem recebeu tocou "Ouvir"
  criado_em timestamptz not null default now()
);
create index on public.musica_recs (amigo_id, criado_em desc);

create table public.musica_amigo_push (
  endpoint text primary key,
  amigo_id uuid not null references public.musica_amigos on delete cascade,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
alter table public.musica_amigo_push enable row level security;
grant select, insert, update, delete on public.musica_amigo_push to service_role;

do $$
declare t text;
begin
  foreach t in array array['musica_amigos', 'musica_recs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
