-- ZERAR FINANÇAS (não tem volta). Rode no Supabase › SQL Editor só quando decidirmos as categorias novas
-- e esse código estiver no main; antes disso, a primeira visita a Finanças recria as categorias antigas.
-- Apaga, só da sua conta: transações, contas e cartões, categorias e regras, fixas/assinaturas/renda,
-- metas, quem deve/a quem deve (e acertos), cenários do simulador, salários confirmados e ajustes de Finanças.
-- Nada fora de Finanças é tocado.

begin;
delete from public.acertos;
delete from public.dividas;
delete from public.cenarios;
delete from public.metas;
delete from public.recorrencias;
delete from public.transacoes;
delete from public.regras;
delete from public.categorias;
delete from public.contas;
update public.preferencias set salarios = '{}', financas = '{"colchao": 500}';
commit;

-- Conferência: tudo deve dar 0.
select 'transacoes' t, count(*) from public.transacoes union all
select 'contas', count(*) from public.contas union all
select 'categorias', count(*) from public.categorias union all
select 'metas', count(*) from public.metas union all
select 'recorrencias', count(*) from public.recorrencias union all
select 'dividas', count(*) from public.dividas;
