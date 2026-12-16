import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { CORREDORES, ROTINAS_INICIAIS, type PrefCasa } from '@/lib/casa'
import { plantaPadrao, validarPlanta } from '@/lib/planta'
import { ligarComodos } from './planta-servidor'
import { casar, daPraFazer, type Ing } from '@/lib/receitas'
import { normalizar } from '@/lib/casa'
import type { Dados } from './tela'

// Carrega a Casa e as Compras (as duas páginas usam a mesma tela; as abas trocam no navegador, para a lista de mercado abrir sem internet).
export async function carregarCasa(q: { aba?: string; p?: string }, modo: Dados['modo']): Promise<Dados> {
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
    hoje, gerado: Date.now(), modo, abaInicial: modo === 'casa' ? 'casa' : q.aba === 'estoque' ? 'estoque' : 'mercado', pendenciaAberta: q.p ?? null,
    comodos: comodos.data ?? [], rotinas: rotinas.data ?? [], feitas: feitas.data ?? [], pendencias: pendencias.data ?? [],
    mercado: mercado.data ?? [], estoque: (estoque.data ?? []).map(e => ({ ...e, quantidade: Number(e.quantidade) })),
    corredores: casa.corredores?.length ? casa.corredores : CORREDORES, planta, desejos: desejos.data ?? [],
    sugestoes: modo === 'compras' ? await sugestoes(supabase, hoje, mercado.data ?? [], estoque.data ?? []) : null,
  }
  return dados
}

type Sb = Awaited<ReturnType<typeof supabaseServidor>>
const TRIVIAL = /^(sal|água|agua|gelo)\b/
const bonito = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Lateral do mercado e cartões do estoque, sem IA: o que falta para as receitas da semana, o que você sempre compra e o que dá para fazer. */
async function sugestoes(supabase: Sb, hoje: string, mercado: { nome: string }[], estoqueBruto: { id: string; nome: string; quantidade: number; unidade: string; validade: string | null; estado: string }[]): Promise<Dados['sugestoes']> {
  const estoque = estoqueBruto.map(e => ({ ...e, quantidade: Number(e.quantidade) }))
  const [refs, receitas, precos] = await Promise.all([
    supabase.from('refeicoes').select('receita_id').gte('data', hoje).lte('data', somarDias(hoje, 7)).not('receita_id', 'is', null),
    supabase.from('receitas').select('id, nome, ingredientes').eq('rascunho', false),
    supabase.from('precos_item').select('rotulo, data').gte('data', somarDias(hoje, -120)),
  ])
  const todas = (receitas.data ?? []) as { id: string; nome: string; ingredientes: Ing[] }[]
  const naLista = (n: string) => Boolean(casar(n, mercado)) || mercado.some(m => normalizar(m.nome) === normalizar(n))
  const tem = estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')
  const ids = new Set((refs.data ?? []).map(r => r.receita_id as string))
  const semana: { nome: string; receita: string }[] = []
  for (const r of todas.filter(r => ids.has(r.id))) for (const i of r.ingredientes ?? []) {
    if (i.q == null || TRIVIAL.test(normalizar(i.nome)) || casar(i.nome, tem) || naLista(i.nome) || semana.some(s => normalizar(s.nome) === normalizar(i.nome))) continue
    semana.push({ nome: bonito(i.nome), receita: r.nome })
  }
  const vezes = new Map<string, { rotulo: string; dias: Set<string> }>()
  for (const p of precos.data ?? []) { const k = normalizar(p.rotulo); const v = vezes.get(k) ?? { rotulo: p.rotulo, dias: new Set() }; v.dias.add(p.data); vezes.set(k, v) }
  const sempre = [...vezes.values()].filter(v => v.dias.size >= 2 && !naLista(v.rotulo)).sort((a, b) => b.dias.size - a.dias.size).slice(0, 8).map(v => bonito(v.rotulo.toLowerCase()))
  const daPra = daPraFazer(todas, estoque, hoje).filter(x => x.tem === x.total).map(x => x.receita.nome)
  return { semana: semana.slice(0, 10), sempre, daPra }
}
