// M82 Mural: contas que rodam no aparelho (paleta, tamanho da imagem) e as regras da cortiça.

export const PAREDE = { w: 2400, h: 1600 } // a cortiça do PC, em px
export const LARG = { min: 80, max: 900 }

export const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const distancia = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Paleta de até `n` cores de uma imagem (RGBA): agrupa em caixas de 16 tons, pega as mais frequentes, sem cores quase iguais. */
export function paleta(px: ArrayLike<number>, n = 5, minDist = 48): string[] {
  const caixas = new Map<number, { c: number; r: number; g: number; b: number }>()
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    const r = px[i], g = px[i + 1], b = px[i + 2]
    const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4)
    const x = caixas.get(k)
    if (x) { x.c++; x.r += r; x.g += g; x.b += b } else caixas.set(k, { c: 1, r, g, b })
  }
  const ordem = [...caixas.values()].sort((a, b) => b.c - a.c).map(x => [x.r / x.c, x.g / x.c, x.b / x.c])
  const out: number[][] = []
  for (const c of ordem) {
    if (out.every(o => distancia(o, c) >= minDist)) out.push(c)
    if (out.length >= n) break
  }
  return [...new Set(out.map(c => hex(c[0], c[1], c[2])))]
}

/** Tamanho para guardar a imagem: o lado maior em até `max` px, sem aumentar. */
export function tamanhoAlvo(w: number, h: number, max = 1600) {
  if (!(w > 0 && h > 0)) return { w: 0, h: 0 }
  const f = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * f), h: Math.round(h * f) }
}

/** Posição e tamanho dentro da parede (o item não some para fora da cortiça). */
export function dentro(d: { x: number; y: number; largura: number; giro?: number }) {
  const largura = Math.round(Math.max(LARG.min, Math.min(LARG.max, d.largura || 240)))
  return {
    x: Math.round(Math.max(0, Math.min(PAREDE.w - 40, d.x || 0)) * 10) / 10,
    y: Math.round(Math.max(0, Math.min(PAREDE.h - 40, d.y || 0)) * 10) / 10,
    largura,
    giro: Math.round(Math.max(-45, Math.min(45, d.giro || 0)) * 10) / 10,
  }
}

/** O que foi colado (Ctrl V ou Atalho) vira qual item? link, cor ou frase. */
export function lerColado(t: string): { tipo: 'link'; url: string } | { tipo: 'cor'; cor: string } | { tipo: 'frase'; texto: string } | null {
  const s = (t ?? '').trim()
  if (!s) return null
  if (/^https?:\/\/\S+$/i.test(s)) return { tipo: 'link', url: s }
  const c = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(s)
  if (c) { const h = c[1].length === 3 ? c[1].split('').map(x => x + x).join('') : c[1]; return { tipo: 'cor', cor: '#' + h.toLowerCase() } }
  return { tipo: 'frase', texto: s.slice(0, 2000) }
}

/** Onde cai um item novo: em cascata a partir do canto, para não empilhar exatamente. */
export const posicaoNova = (k: number) => dentro({ x: 60 + (k % 8) * 36, y: 60 + (k % 8) * 30, largura: 240 })

export const corClara = (h: string) => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 1000 > 150 }

// ---------- o canvas ----------
export const TIPOS_PECA = ['frase', 'texto', 'lista', 'imagem', 'link', 'audio', 'cor', 'secao', 'cartao', 'emoji'] as const
export type TipoPeca = typeof TIPOS_PECA[number]
export type DadosPeca = { itens?: [string, boolean][]; musica?: string; projeto?: string; fita?: string; capa?: string }
export type Peca = { id: string; tipo: TipoPeca; x: number; y: number; l: number; a: number; z: number; texto: string | null; autor: string | null; cor: string | null
  url: string | null; titulo: string | null; imagem: string | null; paleta: string[]; origem: string | null; dados: DadosPeca }
export type Seta = [string, string]
export type Quadro = { pecas: Peca[]; setas: Seta[] }

/** Tamanho com que cada peça nasce. */
export const TAMANHO: Record<TipoPeca, [number, number]> = { frase: [200, 150], texto: [320, 70], lista: [230, 160], imagem: [280, 200], link: [240, 170], audio: [300, 66], cor: [280, 80], secao: [420, 280], cartao: [260, 90], emoji: [90, 90] }
export const CORES_NOTA = ['#ffd23f', '#ff9ac9', '#8fd1ff', '#9fe0b8', '#c9a6ff', '#ffb38a']

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const ehId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const limitar = (v: unknown, min: number, max: number, padrao: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : padrao }
const cortar = (v: unknown, max: number) => typeof v === 'string' && v.trim() ? v.slice(0, max) : null
const corHex = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null
const web = (v: unknown) => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v) && v.length <= 2000 ? v : null

/** Peça vinda do aparelho (ou do banco) → só o que é válido; null se não dá para usar. */
export function pecaValida(v: unknown): Peca | null {
  const p = v as Partial<Peca> | null
  if (!p || !ehId(p.id) || !TIPOS_PECA.includes(p.tipo as TipoPeca)) return null
  const tipo = p.tipo as TipoPeca, [l, a] = TAMANHO[tipo], d = (p.dados && typeof p.dados === 'object' ? p.dados : {}) as DadosPeca
  const dados: DadosPeca = {}
  if (Array.isArray(d.itens)) dados.itens = d.itens.slice(0, 60).filter(Array.isArray).map(x => [String(x[0] ?? '').slice(0, 200), Boolean(x[1])])
  if (ehId(d.musica)) dados.musica = d.musica
  if (ehId(d.projeto)) dados.projeto = d.projeto
  if (ehId(d.fita)) dados.fita = d.fita
  if (web(d.capa)) dados.capa = d.capa
  const url = web(p.url)
  if (tipo === 'link' && !url || tipo === 'imagem' && !cortar(p.imagem, 200)) return null
  return { id: p.id, tipo, x: Math.round(limitar(p.x, -99000, 99000, 0)), y: Math.round(limitar(p.y, -99000, 99000, 0)), l: Math.round(limitar(p.l, 40, 5000, l)), a: Math.round(limitar(p.a, 30, 5000, a)), z: Math.round(limitar(p.z, 0, 1e9, 0)),
    texto: cortar(p.texto, 2000), autor: cortar(p.autor, 120), cor: corHex(p.cor), url, titulo: cortar(p.titulo, 300), imagem: cortar(p.imagem, 200), paleta: (Array.isArray(p.paleta) ? p.paleta : []).map(corHex).filter((c): c is string => c != null).slice(0, 5),
    origem: p.origem === 'livros' || p.origem === 'filmes' || p.origem === 'atalho' ? p.origem : null, dados }
}

/** Peças que chegaram de fora do canvas (Atalho, Livros, Filmes, versão antiga) entram em colunas, embaixo do que já existe. */
export function acomodar(postas: Peca[], novas: Peca[]): Peca[] {
  const topo = postas.length ? Math.max(...postas.map(p => p.y + p.a)) + 60 : 40, esq = postas.length ? Math.min(...postas.map(p => p.x)) : 40
  const n = Math.max(2, Math.min(5, Math.ceil(Math.sqrt(novas.length)))), alturas = Array(n).fill(topo) as number[]
  return novas.map(p => { const c = alturas.indexOf(Math.min(...alturas)), y = alturas[c], l = Math.min(280, p.l); alturas[c] = y + p.a + 24; return { ...p, x: esq + c * 304, y, l } })
}

/** O que está inteiro dentro de uma seção anda junto com ela. */
export const dentroDe = (s: Peca, ps: Peca[]) => ps.filter(q => q.id !== s.id && q.x >= s.x && q.y >= s.y && q.x + q.l <= s.x + s.l + 4 && q.y + q.a <= s.y + s.a + 4)

/** A linha de uma peça à outra, de borda a borda. */
export function linhaDaSeta(a: Peca, b: Peca) {
  const ang = Math.atan2(b.y + b.a / 2 - a.y - a.a / 2, b.x + b.l / 2 - a.x - a.l / 2)
  const borda = (p: Peca, s: number) => { const t = Math.min(p.l / 2 / Math.abs(Math.cos(ang) || 1e-6), p.a / 2 / Math.abs(Math.sin(ang) || 1e-6)) + 7; return [p.x + p.l / 2 + Math.cos(ang) * t * s, p.y + p.a / 2 + Math.sin(ang) * t * s] }
  const [x1, y1] = borda(a, 1), [x2, y2] = borda(b, -1)
  return { x1, y1, x2, y2, graus: ang * 180 / Math.PI }
}

export type Diferenca = { mudar: Peca[]; apagar: string[]; ligar: Seta[]; desligar: Seta[] }
/** O que falta gravar para o banco (antes) ficar igual à tela (depois). */
export function diferenca(antes: Quadro, depois: Quadro): Diferenca {
  const a = new Map(antes.pecas.map(p => [p.id, p])), d = new Set(depois.pecas.map(p => p.id)), k = (s: Seta) => s.join('>')
  const sa = new Set(antes.setas.map(k)), sd = new Set(depois.setas.map(k))
  return {
    mudar: depois.pecas.filter(p => { const x = a.get(p.id); return x !== p && JSON.stringify(x) !== JSON.stringify(p) }), apagar: antes.pecas.filter(p => !d.has(p.id)).map(p => p.id),
    ligar: depois.setas.filter(s => !sa.has(k(s)) && d.has(s[0]) && d.has(s[1])), desligar: antes.setas.filter(s => !sd.has(k(s)) && d.has(s[0]) && d.has(s[1])),
  }
}
export const vazia = (d: Diferenca) => !d.mudar.length && !d.apagar.length && !d.ligar.length && !d.desligar.length
