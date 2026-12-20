-- Cardápio: café, almoço, lanche e jantar. "ceia" fica aceita para os registros antigos.
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.refeicoes'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%tipo%';
  if c is not null then execute format('alter table public.refeicoes drop constraint %I', c); end if;
end $$;
alter table public.refeicoes add constraint refeicoes_tipo_check check (tipo in ('cafe', 'almoco', 'lanche', 'jantar', 'ceia', 'extra'));
