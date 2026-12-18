-- M18 Sala de teclado · T4: prática por dia (segundos contados sozinhos, com correção à mão) e por música.
create table public.teclado_dias (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dia date not null,
  segundos integer not null default 0 check (segundos between 0 and 86400),
  musicas jsonb not null default '{}'::jsonb check (jsonb_typeof(musicas) = 'object'),
  primary key (user_id, dia)
);

alter table public.teclado_dias enable row level security;
create policy "dono lê" on public.teclado_dias for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.teclado_dias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.teclado_dias for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.teclado_dias for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.teclado_dias to authenticated, service_role;
