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

// ---------- "O que eu faço hoje?" ----------
export type ClimaCartas = { max: number; min: number; chuva: number }
export type Carta<R> = { receita: R; motivo: string; pontos: number }
const QUENTE = /sopa|caldo|ensopad|cozid|risot|forno|gratin|lasanh|feijoad|creme|pure|purê|massa|macarr|nhoque|polenta|chili/
const FRESCO = /salada|grelhad|wrap|sandu[ií]ch|ceviche|poke|tabule|carpaccio|gelad|fria?\b|bowl|tapioca/
const quando = (dias: number) => dias <= 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : `vence em ${dias} dias`

/** Sugestões para hoje (três, ou n): o que vence no estoque, o tempo livre até o próximo compromisso e o clima. Sem IA. */
export function tresCartas<R extends { id: string; nome: string; tempo: number | null; ingredientes: Ing[] }>(
  receitas: R[], estoque: ItemEstoque[], hoje: string, o: { livre?: { min: number; antes: string | null } | null; clima?: ClimaCartas | null; feitas?: Map<string, string>; n?: number } = {},
): Carta<R>[] {
  const frio = o.clima ? o.clima.max < 21 || o.clima.chuva >= 60 : false, calor = o.clima ? o.clima.max >= 28 : false
  const cartas = daPraFazer(receitas, estoque, hoje).map(x => {
    const r = x.receita, nome = normalizar(r.nome), motivos: [number, string][] = []
    let pontos = x.nota
    if (x.usa.length) {
      pontos += .4 // o que está vencendo pesa mais do que tempo e clima
      const e = [...x.usa].sort((a, b) => (a.validade ?? '').localeCompare(b.validade ?? ''))[0]
      motivos.push([3, `usa ${e.nome.toLowerCase()} que ${quando(diasEntre(hoje, e.validade!))}`])
    }
    if (o.livre && r.tempo) {
      if (r.tempo <= o.livre.min) { pontos += .25; motivos.push([2, `pronta em ${r.tempo} min${o.livre.antes ? `, antes de ${o.livre.antes}` : ''}`]) }
      else pontos -= .6
    }
    if (frio && QUENTE.test(nome)) { pontos += .3; motivos.push([1, o.clima!.chuva >= 60 ? 'dia de chuva pede algo quente' : `máxima de ${o.clima!.max}°, combina com algo quente`]) }
    if (calor && FRESCO.test(nome)) { pontos += .3; motivos.push([1, `${o.clima!.max}° lá fora, algo fresco cai bem`]) }
    if (calor && QUENTE.test(nome)) pontos -= .15
    const ultima = o.feitas?.get(r.id)
    if (ultima && diasEntre(ultima, hoje) <= 3) pontos -= .5
    if (!x.falta.length) motivos.push([.5, 'tem tudo em casa'])
    else if (x.falta.length <= 2) motivos.push([.2, `falta só ${x.falta.map(i => i.nome.toLowerCase()).join(' e ')}`])
    motivos.sort((a, b) => b[0] - a[0])
    return { receita: r, motivo: motivos[0]?.[1] ?? `tem ${x.tem} de ${x.total} ingredientes`, pontos }
  }).filter(c => c.pontos > .3).sort((a, b) => b.pontos - a.pontos)
  return cartas.slice(0, o.n ?? 3)
}

// ---------- Resposta da IA ----------
export type ReceitaLida = { nome: string; tempo?: number | null; porcoes?: number | null; dificuldade?: string | null; ingredientes: string[]; passos: string[]; duvidas: string[] }
/** As receitas que o Gemini achou: uma ou várias do mesmo vídeo. Aceita {"receitas": [...]}, a lista solta ou uma receita só; tira vazias e repetidas. */
export function receitasLidas(x: unknown): ReceitaLida[] {
  const o = x as { receitas?: unknown; receita?: unknown } | null
  const lista = Array.isArray(x) ? x : Array.isArray(o?.receitas) ? o.receitas : o && o.receita !== false ? [o] : []
  const textos = (v: unknown) => (Array.isArray(v) ? v : []).filter(Boolean).map(t => String(t).trim()).filter(Boolean)
  const vistas = new Set<string>(), saida: ReceitaLida[] = []
  for (const r of lista as Record<string, unknown>[]) {
    const nome = typeof r?.nome === 'string' ? r.nome.trim() : ''
    const l = { ...r, nome, ingredientes: textos(r?.ingredientes), passos: textos(r?.passos), duvidas: textos(r?.duvidas) } as ReceitaLida
    const chave = JSON.stringify([nome.toLowerCase(), l.ingredientes])
    if (!nome || vistas.has(chave)) continue
    vistas.add(chave); saida.push(l)
  }
  return saida.slice(0, 12)
}

// ---------- Lista de pratos ----------
/** A lista colada (um prato por linha, com ou sem marcador): sem vazios, sem repetidos e sem o que já está no caderno. */
export function pratosDaLista(texto: string, noCaderno: string[] = []): { novos: string[]; jaTem: string[] } {
  const tem = new Set(noCaderno.map(n => normalizar(n).trim())), vistos = new Set<string>(), novos: string[] = [], jaTem: string[] = []
  for (const l of texto.split(/[\n;]+/)) {
    const nome = l.replace(/^\s*(?:[-–•*]+|\d{1,2}[.)](?=\s))\s*/, '').trim().slice(0, 120), chave = normalizar(nome).trim()
    if (!chave || vistos.has(chave)) continue
    vistos.add(chave); (tem.has(chave) ? jaTem : novos).push(nome)
  }
  return { novos, jaTem }
}

const SITES: [RegExp, string][] = [[/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)tudogostoso\.com\.br$/, 'TudoGostoso']]
/** O post ou a página de onde a receita veio, com o nome do site. Só links de verdade: a fonte também pode ser texto livre. */
export function original(fonte: string | null): { url: string; site: string } | null {
  try {
    const u = new URL(fonte?.trim() ?? '')
    return /^https?:$/.test(u.protocol) ? { url: u.href, site: SITES.find(([r]) => r.test(u.hostname))?.[1] ?? u.hostname.replace(/^www\./, '') } : null
  } catch { return null }
}
