// Lógica de Receitas sem banco e sem tela: porções, ingrediente em texto, baixa do estoque, lote, "o que dá para fazer".
// Sem imports com alias: o teste roda com `node lib/casa.check.ts`.
import { diasEntre, maisDias, normalizar } from './casa.ts'

export type Ing = { nome: string; q: number | null; un: string }
export type Passo = { t: string; timer?: number | null }
export type ItemEstoque = { id: string; nome: string; quantidade: number; unidade: string; validade: string | null; estado: string }

// ---------- Quantidades ----------
const FRACOES: Record<string, number> = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 }
function numero(s: string) {
  s = s.trim()
  if (FRACOES[s]) return FRACOES[s]
  const misto = s.match(/^(\d+)\s*([½¼¾⅓⅔])$/); if (misto) return Number(misto[1]) + FRACOES[misto[2]]
  const fr = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (fr) return Number(fr[1]) + Number(fr[2]) / Number(fr[3])
  const f = s.match(/^(\d+)\/(\d+)$/); if (f) return Number(f[1]) / Number(f[2])
  const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : null
}
const UNIDADES = 'kg|g|mg|l|litros?|ml|xícaras?|xic\\.?|xíc\\.?|colher(?:es)? de sopa|colher(?:es)? de chá|col\\.? (?:de )?sopa|col\\.? (?:de )?chá|colher(?:es)?|dentes?|unidades?|un|latas?|caixas?|cx|pitadas?|maços?|fatias?|pacotes?|pct|copos?|xícara'
/** "2 xíc. de farinha" → { q: 2, un: 'xíc.', nome: 'farinha' }; "sal a gosto" → { q: null, un: '', nome: 'sal a gosto' }. */
export function lerIngrediente(linha: string): Ing {
  const s = linha.replace(/^[-•*\s]+/, '').trim()
  const m = s.match(new RegExp(`^(\\d*\\s*[½¼¾⅓⅔]|(?:\\d+\\s+)?\\d+(?:[.,/]\\d+)?)\\s*(${UNIDADES})?\\.?\\s+(?:de\\s+)?(.+)$`, 'i'))
  if (!m) return { nome: s, q: null, un: '' }
  const q = numero(m[1])
  return q == null ? { nome: s, q: null, un: '' } : { q, un: (m[2] ?? 'un').toLowerCase(), nome: m[3].trim() }
}

/** Quantidade bonita: 0,5 · 1,5 · 300 (g e ml sem casas). */
export function fmtQtd(q: number | null, un = '') {
  if (q == null) return ''
  const r = /^(g|ml|mg)$/.test(un) ? Math.round(q) : Math.round(q * 100) / 100
  return `${String(r).replace('.', ',')}${un ? ` ${un}` : ''}`
}
export const escalar = (ing: Ing, fator: number): Ing => ({ ...ing, q: ing.q == null ? null : ing.q * fator })

// Conversão só dentro da mesma família (massa, volume) ou mesma unidade.
const BASE: Record<string, [string, number]> = { g: ['m', 1], kg: ['m', 1000], mg: ['m', .001], ml: ['v', 1], l: ['v', 1000], litro: ['v', 1000], litros: ['v', 1000],
  un: ['u', 1], unidade: ['u', 1], unidades: ['u', 1] }
export function converter(q: number, de: string, para: string): number | null {
  const a = BASE[de.toLowerCase()], b = BASE[para.toLowerCase()]
  if (a && b) return a[0] === b[0] ? q * a[1] / b[1] : null
  return normalizar(de).replace(/s$/, '') === normalizar(para).replace(/s$/, '') ? q : null
}

// ---------- Estoque ----------
/** Item do estoque que corresponde ao ingrediente, por palavra inteira (plural simples ignorado): "Peito de frango" casa "Frango";
 *  "Leite" não casa "Creme de leite"; "sal" não casa "salsinha". O nome mais específico vence.
 *  ponytail: casamento por nome; se errar muito, guardar o id do estoque no ingrediente. */
const palavras = (s: string) => ` ${normalizar(s).replace(/\s*\(lote\)$/, '').split(' ').map(w => w.replace(/s$/, '')).join(' ')} `
export function casar<T extends { nome: string }>(nome: string, estoque: T[]): T | undefined {
  const n = palavras(nome)
  return estoque.filter(e => { const x = palavras(e.nome); return x.length > 3 && (n.includes(x) || x.startsWith(n)) })
    .sort((a, b) => b.nome.length - a.nome.length)[0]
}

export type LinhaBaixa = { ing: Ing; item?: ItemEstoque; fica: number | null; marcado: boolean }
/** "Cozinhei": o que sai do estoque. fica = null quando não dá para converter (o usuário escolhe manter/acabando/acabou). */
export function baixa(ings: Ing[], fator: number, estoque: ItemEstoque[]): LinhaBaixa[] {
  return ings.map(i => {
    const item = casar(i.nome, estoque.filter(e => e.quantidade > 0))
    if (!item) return { ing: escalar(i, fator), fica: null, marcado: false }
    const usa = i.q == null ? null : converter(i.q * fator, i.un, item.unidade)
    const fica = usa == null ? null : Math.max(0, Math.round((item.quantidade - usa) * 100) / 100)
    return { ing: escalar(i, fator), item, fica, marcado: fica != null }
  })
}

/** Receitas ordenadas pelo que dá para fazer com o estoque; quem usa algo vencendo (até 3 dias) sobe. Sem IA. */
export function daPraFazer<R extends { id: string; ingredientes: Ing[] }>(receitas: R[], estoque: ItemEstoque[], hoje: string) {
  const tem = estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')
  const vencendo = new Set(tem.filter(e => e.validade && diasEntre(hoje, e.validade) <= 3).map(e => e.id))
  return receitas.filter(r => r.ingredientes.length).map(r => {
    const casados = r.ingredientes.map(i => casar(i.nome, tem))
    const usa = [...new Set(casados.filter(e => e && vencendo.has(e.id)) as ItemEstoque[])]
    const n = casados.filter(Boolean).length
    return { receita: r, tem: n, total: r.ingredientes.length, falta: r.ingredientes.filter((_, k) => !casados[k]), usa, nota: n / r.ingredientes.length + usa.length * .15 }
  }).sort((a, b) => b.nota - a.nota)
}

// ---------- Lote ----------
/** Sobras de um lote preenchem as próximas refeições livres do tipo escolhido, a partir do dia seguinte. */
export function diasDoLote(inicio: string, sobras: number, tipo: string, ocupados: Set<string>, limite = 21) {
  const out: string[] = []
  for (let k = 1; out.length < sobras && k <= limite; k++) {
    const d = maisDias(inicio, k)
    if (!ocupados.has(`${d}|${tipo}`)) out.push(d)
  }
  return out
}

/** Minutos de timer citados no passo: "10 min", "1 hora", "1h30", "por 40 minutos". */
export function timerDoTexto(t: string): number | null {
  const s = normalizar(t)
  const hm = s.match(/(\d+)\s*h(?:oras?)?\s*(?:e\s*)?(\d+)\s*(?:min)?/); if (hm) return Number(hm[1]) * 60 + Number(hm[2])
  const h = s.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|horas?)/); if (h) return Math.round(Number(h[1].replace(',', '.')) * 60)
  const m = s.match(/(\d+)\s*(?:a\s*\d+\s*)?min/); return m ? Number(m[1]) : null
}

// ---------- Adaptar ----------
/** "Tenho 300 g de frango" numa receita que pede 500 g: fator 0,6 para tudo. null quando a unidade não converte. */
export function fatorPorIngrediente(ing: Ing, tenho: number, un: string): number | null {
  if (!ing.q || !(tenho > 0)) return null
  const q = converter(tenho, un || ing.un, ing.un)
  return q == null ? null : q / ing.q
}
/** Porções com uma casa quando não é inteiro (2,5 porções). */
export const fmtPorcoes = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
