-- Estudos (M1), fase E2, 17/12: notas presas ao minuto do vídeo (ou soltas, na aula) e palavras guardadas.
-- Tudo isto é anotação de estudo: pode ir ao Gemini, sempre a pedido. O que a IA cria só vira nota se você guardar.
create table if not exists public.estudos_notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  aula_id uuid not null references public.estudos_aulas on delete cascade,
  fonte_id uuid references public.estudos_fontes on delete set null,   -- de qual vídeo/professor é o minuto
  segundo int check (segundo >= 0),                                    -- vazio = nota da aula, sem minuto
  texto text not null check (length(trim(texto)) > 0 and length(texto) <= 5000),
  da_ia boolean not null default false,                                -- resumo ou explicação do Gemini que você guardou
  criado_em timestamptz not null default now()
);
create index if not exists estudos_notas_aula on public.estudos_notas (aula_id, segundo);
create index if not exists estudos_notas_curso on public.estudos_notas (curso_id, criado_em desc);

create table if not exists public.estudos_palavras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  aula_id uuid references public.estudos_aulas on delete set null,
  fonte_id uuid references public.estudos_fontes on delete set null,
  segundo int check (segundo >= 0),                                    -- o trecho do vídeo (toca de 4 s antes)
  palavra text not null check (length(trim(palavra)) > 0 and length(palavra) <= 200),
  significado text check (length(significado) <= 1000),                -- tradução ou definição
  frase text check (length(frase) <= 1000),                            -- exemplo de uso
  criado_em timestamptz not null default now()
);
create index if not exists estudos_palavras_curso on public.estudos_palavras (curso_id, criado_em desc);
create index if not exists estudos_palavras_aula on public.estudos_palavras (aula_id);

do $$
declare t text;
begin
  foreach t in array array['estudos_notas', 'estudos_palavras'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
