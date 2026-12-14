import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { CORREDORES, ROTINAS_INICIAIS, type PrefCasa } from '@/lib/casa'
import { plantaPadrao, validarPlanta } from '@/lib/planta'
import { ligarComodos } from './planta-servidor'
import { TelaCasa, type Dados } from './tela'

// Casa: planta e lista, mercado e estoque. Tudo numa página só (as abas trocam no navegador), para a lista de mercado abrir sem internet.
export default async function Casa({ searchParams }: { searchParams: Promise<{ aba?: string; p?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data

  // Primeira visita: cria as rotinas combinadas (sem cômodo; ele liga depois de desenhar a planta).
  const { data: pref } = await supabase.from('preferencias').select('casa').maybeSingle()
  const casa = (pref?.casa ?? {}) as PrefCasa
  if (!casa.semeado) {
    const { count } = await supabase.from('rotinas').select('id', { count: 'exact', head: true })
    if (!count) await supabase.from('rotinas').insert(ROTINAS_INICIAIS.map(([nome, cada]) => ({ nome, cada })))
    await supabase.from('preferencias').upsert({ casa: { ...casa, semeado: true }, atualizado_em: new Date().toISOString() })
  }

  // Planta 3D: a primeira vez nasce do desenho combinado (14/12), ligada aos cômodos que já existem.
  let planta = casa.planta ? validarPlanta(casa.planta) : null
  if (!planta) {
    const { data: cad } = await supabase.from('comodos').select('id, nome').order('criado_em')
    try {
      planta = await ligarComodos(supabase, plantaPadrao(cad ?? []))
      await supabase.from('preferencias').upsert({ casa: { ...casa, semeado: true, planta }, atualizado_em: new Date().toISOString() })
    } catch { planta = plantaPadrao(cad ?? []) }
  }

  const [comodos, rotinas, feitas, pendencias, mercado, estoque, desejos] = await Promise.all([
    supabase.from('comodos').select('id, nome, x, y, w, h, icone').order('criado_em'),
    supabase.from('rotinas').select('id, nome, comodo_id, cada, ultima').order('nome'),
    supabase.from('rotina_feitas').select('rotina_id, feita_em').order('feita_em', { ascending: false }).limit(400),
    supabase.from('pendencias').select('id, nome, comodo_id, movel, status, prazo, quem, obs, feito_em').or(`status.neq.feito,feito_em.gte.${somarDias(hoje, -30)}`).order('criado_em'),
    supabase.from('mercado').select('id, nome, quantidade, corredor, feito, estoque_id, origem').order('criado_em'),
    supabase.from('estoque').select('id, nome, quantidade, unidade, lugar, validade, estado, lote, tipo').order('nome'),
    supabase.from('desejos').select('id, nome').eq('estado', 'quero').order('criado_em', { ascending: false }),
  ])
  const dados: Dados = {
    hoje, gerado: Date.now(), abaInicial: (['casa', 'mercado', 'estoque'].includes(q.aba ?? '') ? q.aba : 'casa') as Dados['abaInicial'], pendenciaAberta: q.p ?? null,
    comodos: comodos.data ?? [], rotinas: rotinas.data ?? [], feitas: feitas.data ?? [], pendencias: pendencias.data ?? [],
    mercado: mercado.data ?? [], estoque: (estoque.data ?? []).map(e => ({ ...e, quantidade: Number(e.quantidade) })),
    corredores: casa.corredores?.length ? casa.corredores : CORREDORES, planta, desejos: desejos.data ?? [],
  }
  return <TelaCasa key={q.p ?? ""} {...dados} />
}
