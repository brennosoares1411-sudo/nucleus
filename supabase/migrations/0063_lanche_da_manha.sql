-- Cardápio: entra o lanche da manhã, entre o café e o almoço. "ceia" segue aceita para os registros antigos.
alter table public.refeicoes drop constraint if exists refeicoes_tipo_check;
alter table public.refeicoes add constraint refeicoes_tipo_check check (tipo in ('cafe', 'lanche_manha', 'almoco', 'lanche', 'jantar', 'ceia', 'extra'));
