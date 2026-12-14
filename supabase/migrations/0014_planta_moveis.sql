-- Fase 9, etapa 4: pendência ligada a um móvel da planta 3D (o id do móvel vive em preferencias.casa.planta).
alter table public.pendencias add column if not exists movel text check (movel is null or length(movel) <= 40);
