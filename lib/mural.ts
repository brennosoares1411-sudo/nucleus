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
