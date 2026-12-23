-- Cardápio: mais de um prato por refeição (arroz e feijão + bife). Sai o índice único de um item por dia e refeição.
do $$
declare i text;
begin
  for i in select indexrelid::regclass::text from pg_index where indrelid = 'public.refeicoes'::regclass and indisunique and not indisprimary loop
    execute 'drop index ' || i;
  end loop;
end $$;
