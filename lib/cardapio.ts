// Lógica do Cardápio sem banco e sem tela: marmitas que restam, o que já foi comido, espaços livres e a soma das compras.
import { HORARIOS, maisDias, normalizar } from './casa.ts'
import { fmtQtd, type Ing } from './receitas.ts'

export type Refeicao = { id: string; data: string; tipo: string; nome_extra: string | null; hora_extra: string | null; espaco: string; receita_id: string | null; texto: string | null; comeu: boolean; preparo_id: string | null
  nao_comi?: boolean; marmita_id?: string | null; criado_em?: string }
/** Parte da marmita: receita do caderno ou só um nome. l = lugar (0 base, 1 proteína, 2 legume, 3+ extras). */
export type Parte = { l: number; r?: string; t?: string }
export type Marmita = { id: string; data: string; itens: Parte[]; n: number; ajuste: number; vence: string }
/** Um prato no cardápio. A marmita tem uma linha por parte e aparece como um prato só; a primeira linha é a principal. */
export type Grupo = { chave: string; data: string; tipo: string; marmita: string | null; linhas: Refeicao[] }

export function agrupar(l: Refeicao[]): Grupo[] {
  const g = new Map<string, Grupo>()
  for (const r of [...l].sort((a, b) => (a.hora_extra ?? '').localeCompare(b.hora_extra ?? '') || (a.criado_em ?? '').localeCompare(b.criado_em ?? ''))) {
    const chave = r.marmita_id ? `${r.data}|${r.tipo}|${r.marmita_id}` : r.id, x = g.get(chave)
    if (x) x.linhas.push(r); else g.set(chave, { chave, data: r.data, tipo: r.tipo, marmita: r.marmita_id ?? null, linhas: [r] })
  }
  return [...g.values()]
}

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
/** O que passou conta como comido sozinho; "não comi" desfaz. agora = minuto do dia. */
export function comido(g: Grupo, hoje: string, agora: number, horarios: Record<string, string> = HORARIOS) {
  const r = g.linhas[0]
  if (r.nao_comi) return false
  if (r.comeu || g.data < hoje) return true
  const h = r.hora_extra ?? horarios[g.tipo]
  return g.data === hoje && Boolean(h) && min(h) <= agora
}
export const restam = (m: Marmita, grupos: Grupo[], foi: (g: Grupo) => boolean) => Math.max(0, m.n + m.ajuste - grupos.filter(g => g.marmita === m.id && foi(g)).length)
export const parteMarmita = (itens: Parte[]) => itens.find(x => x.l === 1) ?? itens[0]
/** Linhas em que a marmita entra: a proteína vem primeiro, porque é ela que dá o nome ao prato. */
export const partesEmOrdem = (itens: Parte[]) => { const p = parteMarmita(itens); return p ? [p, ...itens.filter(x => x !== p)] : [] }

/** Próximos espaços livres, dia a dia, na ordem dos tipos pedidos. */
export function livres(de: string, n: number, ocupado: (data: string, tipo: string) => boolean, tipos = ['almoco', 'jantar'], limite = 28) {
  const out: { data: string; tipo: string }[] = []
  for (let k = 0; k < limite && out.length < n; k++) for (const tipo of tipos) { const data = maisDias(de, k); if (out.length < n && !ocupado(data, tipo)) out.push({ data, tipo }) }
  return out
}

// ---------- Compras ----------
type R = { id: string; nome: string; porcoes: number; ingredientes: Ing[] }
export type Pedido = { nome: string; fator: number; ingredientes: Ing[] }
/** Quanto cozinhar de cada receita: prato comum entra inteiro (a cada N porções, mais uma vez); marmita, uma porção por marmita. */
export function pedidos(grupos: Grupo[], receitas: R[], marmitas: Marmita[], foi: (g: Grupo) => boolean): { pedidos: Pedido[]; soltos: string[] } {
  const comum = new Map<string, number>(), marm = new Map<string, number>(), soltos = new Set<string>(), vistas = new Set<string>()
  const prontas = new Set(grupos.filter(g => g.marmita && foi(g)).map(g => g.marmita!)) // já cozida: não compra de novo
  for (const g of grupos) {
    if (foi(g) || g.linhas[0].espaco !== 'receita') continue
    if (g.marmita) {
      const m = marmitas.find(x => x.id === g.marmita)
      if (!m || prontas.has(m.id) || vistas.has(m.id)) continue
      vistas.add(m.id)
      for (const p of m.itens) if (p.r) marm.set(p.r, (marm.get(p.r) ?? 0) + m.n + m.ajuste); else if (p.t) soltos.add(p.t)
    } else { const r = g.linhas[0]; if (r.receita_id) comum.set(r.receita_id, (comum.get(r.receita_id) ?? 0) + 1); else if (r.texto) soltos.add(r.texto) }
  }
  const out: Pedido[] = []
  for (const id of new Set([...comum.keys(), ...marm.keys()])) {
    const r = receitas.find(x => x.id === id); if (!r) continue
    const p = Math.max(1, r.porcoes)
    out.push({ nome: r.nome, fator: Math.ceil((comum.get(id) ?? 0) / p) + (marm.get(id) ?? 0) / p, ingredientes: r.ingredientes })
  }
  return { pedidos: out, soltos: [...soltos] }
}

const MEDIDA: Record<string, [string, number]> = { g: ['g', 1], kg: ['g', 1000], mg: ['g', .001], ml: ['ml', 1], l: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000], un: ['un', 1], unidade: ['un', 1], unidades: ['un', 1] }
export type Compra = { chave: string; nome: string; qtd: string; de: string[] }
/** Junta o mesmo ingrediente de vários pratos e soma: g com kg, ml com litro; medidas que não convertem ficam lado a lado. */
export function somarCompras(l: Pedido[]): Compra[] {
  const m = new Map<string, { nome: string; q: Map<string, number>; de: Set<string> }>()
  for (const p of l) for (const i of p.ingredientes) {
    const chave = normalizar(i.nome).split(' ').map(w => w.replace(/s$/, '')).join(' ').trim()
    if (!chave) continue
    const x = m.get(chave) ?? { nome: i.nome[0].toUpperCase() + i.nome.slice(1), q: new Map<string, number>(), de: new Set<string>() }
    m.set(chave, x); x.de.add(p.nome)
    if (i.q == null) continue
    const [un, k] = MEDIDA[i.un.toLowerCase()] ?? [i.un.toLowerCase(), 1]
    x.q.set(un, (x.q.get(un) ?? 0) + i.q * k * p.fator)
  }
  const bonito = (q: number, un: string) => un === 'g' && q >= 1000 ? fmtQtd(q / 1000, 'kg') : un === 'ml' && q >= 1000 ? fmtQtd(q / 1000, 'l') : un === 'un' ? fmtQtd(Math.ceil(q - .01)) : fmtQtd(un === 'g' || un === 'ml' ? Math.ceil(q) : Math.ceil(q * 4 - .01) / 4, un)
  return [...m].map(([chave, x]) => ({ chave, nome: x.nome, qtd: [...x.q].map(([un, q]) => bonito(q, un)).join(' + '), de: [...x.de] })).sort((a, b) => a.nome.localeCompare(b.nome))
}
