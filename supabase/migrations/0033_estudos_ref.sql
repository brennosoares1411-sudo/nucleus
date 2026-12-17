-- Estudos (M1), fase E3, 17/12: a referência da fonte passa de 200 para 1000 caracteres.
-- Guarda o caminho do PDF ou áudio na pasta do PC (importado do Trilhas; a ponte da E5 abre por ele). Alguns passam de 200.
alter table public.estudos_fontes drop constraint if exists estudos_fontes_ref_check;
alter table public.estudos_fontes add constraint estudos_fontes_ref_check check (length(ref) <= 1000);
