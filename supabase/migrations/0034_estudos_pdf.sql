-- Estudos (M1), fase E4, 17/12: PDF dentro da aula, com grifos e a última página lida.
-- O PDF que você envia fica no bucket privado "estudos" (até 50 MB cada, o máximo do plano grátis), na sua pasta.
-- Grifo é anotação de estudo: pode ir ao Gemini, sempre a pedido.
alter table public.estudos_fontes
  add column if not exists arquivo text check (length(arquivo) <= 200),       -- caminho no bucket "estudos"
  add column if not exists ultima_pagina int check (ultima_pagina >= 1);       -- onde você parou de ler

create table if not exists public.estudos_grifos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  aula_id uuid not null references public.estudos_aulas on delete cascade,
  fonte_id uuid not null references public.estudos_fontes on delete cascade, -- o PDF
  pagina int not null check (pagina >= 1),
  cor text not null default 'amarelo' check (cor in ('amarelo', 'verde', 'azul', 'rosa')),
  rects jsonb not null check (jsonb_typeof(rects) = 'array' and jsonb_array_length(rects) between 1 and 200), -- [x, y, largura, altura] em fração da página
  texto text not null default '' check (length(texto) <= 5000),             -- vazio quando é grifo de área
  comentario text not null default '' check (length(comentario) <= 5000),
  criado_em timestamptz not null default now()
);
create index if not exists estudos_grifos_fonte on public.estudos_grifos (fonte_id, pagina);
create index if not exists estudos_grifos_curso on public.estudos_grifos (curso_id, criado_em desc);

alter table public.estudos_grifos enable row level security;
create policy "dono lê" on public.estudos_grifos for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.estudos_grifos for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.estudos_grifos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estudos_grifos for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.estudos_grifos to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estudos', 'estudos', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy "estudos: dono lê" on storage.objects for select to authenticated
  using (bucket_id = 'estudos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "estudos: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'estudos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "estudos: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'estudos' and (storage.foldername(name))[1] = (select auth.uid())::text);
