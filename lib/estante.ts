// Estante de livros (Fase 9, etapa 6): medidas de cada livro, prateleiras, cor da lombada e capa desenhada.
// Sem imports: roda no aparelho, no servidor e no teste (node lib/estante.check.ts).

export type EstadoLivro = 'quero' | 'lendo' | 'lido' | 'aband'
export const PRATELEIRAS: [EstadoLivro, string][] = [['lendo', 'Lendo'], ['quero', 'Quero ler'], ['lido', 'Lido'], ['aband', 'Abandonei']]

const hash = (s: string) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Medidas em metros: altura varia um pouco pelo título; espessura vem das páginas (sem páginas, 280). */
export function medidas(l: { id: string; titulo: string; paginas: number | null }) {
  const h = hash(l.id + l.titulo)
  const pag = l.paginas && l.paginas > 0 ? l.paginas : 280
  return {
    altura: .19 + (h % 6) * .009,              // 19 a 23,5 cm
    largura: .13 + (h % 4) * .006,             // capa: 13 a 14,8 cm
    espessura: Math.min(.065, Math.max(.012, .006 + pag * .000075)), // 300 págs. ≈ 2,9 cm
  }
}

export type NaEstante<T> = { livro: T; x: number; prateleira: number; altura: number; largura: number; espessura: number }
export type Prateleira = { estado: EstadoLivro; nome: string; total: number; continua: boolean }

/** Arruma os livros em prateleiras de `largura` m: um estado por prateleira (quebra em mais de uma se não couber). Estados vazios não aparecem. */
export function arrumar<T extends { id: string; titulo: string; paginas: number | null; estado: EstadoLivro }>(livros: T[], largura = 1.6, folga = .004) {
  const prateleiras: Prateleira[] = []
  const postos: NaEstante<T>[] = []
  for (const [estado, nome] of PRATELEIRAS) {
    const lista = livros.filter(l => l.estado === estado)
    if (!lista.length) continue
    let x = 0
    prateleiras.push({ estado, nome, total: lista.length, continua: false })
    for (const l of lista) {
      const m = medidas(l)
      if (x > 0 && x + m.espessura > largura) { prateleiras.push({ estado, nome, total: lista.length, continua: true }); x = 0 }
      postos.push({ livro: l, x: x + m.espessura / 2, prateleira: prateleiras.length - 1, ...m })
      x += m.espessura + folga
    }
  }
  return { prateleiras, postos }
}

// ---------- Cor ----------
export type Rgb = [number, number, number]
export const hex = ([r, g, b]: Rgb) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
export const deHex = (h: string): Rgb => { const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
/** Luminância relativa (WCAG). */
export function luminancia([r, g, b]: Rgb) {
  const c = (v: number) => { const s = v / 255; return s <= .03928 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4 }
  return .2126 * c(r) + .7152 * c(g) + .0722 * c(b)
}
/** Texto que se lê sobre a cor: quase-preto ou quase-branco. */
export const textoSobre = (fundo: string) => luminancia(deHex(fundo)) > .32 ? '#151515' : '#f7f4ee'
export const misturar = (a: string, b: string, t: number) => { const x = deHex(a), y = deHex(b); return hex([0, 1, 2].map(i => x[i] + (y[i] - x[i]) * t) as Rgb) }
/** Cor da capa como fundo de texto pequeno: tons médios escurecem até o texto claro passar de 4,5:1. */
export function corDeFundo(cor: string): { cor: string; texto: string } {
  let c = cor
  for (let t = .1; luminancia(deHex(c)) <= .32 && luminancia(deHex(c)) > .15 && t < 1; t += .1) c = misturar(cor, '#000000', t)
  return { cor: c, texto: textoSobre(c) }
}

/**
 * Cor dominante dos pixels RGBA da capa (sem IA): agrupa em caixas de 32 níveis e escolhe a mais frequente,
 * dando peso à saturação (uma capa branca com título vermelho fica vermelha só se o vermelho tiver área).
 * Pixels quase transparentes são ignorados. Devolve também a 2ª cor, para o detalhe da lombada.
 */
export function corDominante(px: ArrayLike<number>): { cor: string; detalhe: string } {
  const caixas = new Map<number, { n: number; peso: number; r: number; g: number; b: number }>()
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    const r = px[i], g = px[i + 1], b = px[i + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    const sat = max ? (max - min) / max : 0
    const k = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5)
    const c = caixas.get(k) ?? { n: 0, peso: 0, r: 0, g: 0, b: 0 }
    c.n++; c.peso += .35 + sat; c.r += r; c.g += g; c.b += b
    caixas.set(k, c)
  }
  const ord = [...caixas.values()].sort((a, b) => b.peso - a.peso)
  if (!ord.length) return { cor: '#6b5b4b', detalhe: '#d9c9a8' }
  const media = (c: typeof ord[number]) => hex([c.r / c.n, c.g / c.n, c.b / c.n])
  const cor = media(ord[0])
  const longe = ord.slice(1).find(c => { const [r, g, b] = deHex(media(c)), [R, G, B] = deHex(cor); return Math.abs(r - R) + Math.abs(g - G) + Math.abs(b - B) > 140 })
  return { cor, detalhe: longe ? media(longe) : textoSobre(cor) }
}

// ---------- Capa desenhada (só quando não há capa real) ----------
export type Desenho = { cor: string; estilo: 'classica' | 'faixa' | 'minimal' }
export const ESTILOS: [Desenho['estilo'], string][] = [['classica', 'Clássica'], ['faixa', 'Faixa'], ['minimal', 'Minimal']]
export const CORES_CAPA = ['#1f3a5f', '#7a1f2b', '#1f4d3a', '#d9b44a', '#e8e1d3', '#2b2b2b', '#c4572e', '#5b3f7a']
/** Desenho salvo, ou um padrão estável pelo título (o mesmo livro sempre nasce com a mesma capa). */
export function desenhoDe(l: { titulo: string; desenho?: unknown }): Desenho {
  const d = l.desenho as Partial<Desenho> | null | undefined
  const h = hash(l.titulo)
  const cor = typeof d?.cor === 'string' && /^#[0-9a-f]{6}$/i.test(d.cor) ? d.cor.toLowerCase() : CORES_CAPA[h % CORES_CAPA.length]
  const estilo = ESTILOS.some(([e]) => e === d?.estilo) ? d!.estilo! : ESTILOS[h % ESTILOS.length][0]
  return { cor, estilo }
}
export function validarDesenho(d: unknown): Desenho | null {
  if (d == null) return null
  const o = d as Partial<Desenho>
  if (typeof o.cor !== 'string' || !/^#[0-9a-f]{6}$/i.test(o.cor)) throw new Error('Cor inválida.')
  if (!ESTILOS.some(([e]) => e === o.estilo)) throw new Error('Estilo inválido.')
  return { cor: o.cor.toLowerCase(), estilo: o.estilo! }
}

/** Quebra o texto em linhas de até `max` caracteres (palavra longa vai inteira). */
export function quebrar(texto: string, max: number, linhas = 4) {
  const saida: string[] = []
  let atual = ''
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    if (atual && (atual + ' ' + p).length > max) { saida.push(atual); atual = p } else atual = atual ? `${atual} ${p}` : p
  }
  if (atual) saida.push(atual)
  if (saida.length > linhas) { saida.length = linhas; saida[linhas - 1] = saida[linhas - 1].replace(/\s*\S*$/, '') + '…' }
  return saida
}

// ---------- Capas de fora (proxy para ler a cor no navegador) ----------
export const HOSTS_CAPA = ['covers.openlibrary.org', 'books.google.com', 'books.googleusercontent.com', 'image.tmdb.org', 'i.scdn.co', 'images.igdb.com', 'cdn-images.dzcdn.net', 'i.ytimg.com']
export function capaPermitida(url: string) {
  try { const u = new URL(url); return u.protocol === 'https:' && HOSTS_CAPA.includes(u.hostname) } catch { return false }
}
/** URL que o navegador pode ler pixel a pixel (mesma origem). Foto própria já é da casa. */
export const capaLegivel = (url: string | null) => !url ? null : url.startsWith('/') ? url : capaPermitida(url) ? `/api/capa?u=${encodeURIComponent(url)}` : null
