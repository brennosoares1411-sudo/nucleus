// Banca, sem banco e sem tela: ler feeds RSS 2.0 e Atom de notícias, achar o feed de um site, montar a primeira página de cada assunto.
// Sem imports com alias: o teste roda com `node lib/banca.check.ts`.
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
/** Tira CDATA, entidades e tags de um trecho de XML. */
export function desescapar(s: string) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

export type Noticia = { guid: string; titulo: string; link: string; resumo: string | null; imagem: string | null; publicado_em: string | null }
export type Lido = { titulo: string; noticias: Noticia[] }

const bloco = (xml: string, nome: string) => xml.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`, 'i'))?.[1] ?? null
const tag = (xml: string, nome: string) => { const b = bloco(xml, nome); return b == null ? null : desescapar(b) || null }
const attr = (xml: string, nome: string, a: string) => { const m = xml.match(new RegExp(`<${nome}\\s[^>]*?\\b${a}\\s*=\\s*["']([^"']+)["']`, 'i')); return m ? desescapar(m[1]) : null }
const absoluto = (u: string | null, base?: string) => { if (!u) return null; try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : null } catch { return null } }
const data = (s: string | null) => { if (!s) return null; const d = new Date(s); return Number.isNaN(d.getTime()) ? null : d.toISOString() }

/** Primeira imagem do item: media:content/thumbnail, enclosure de imagem ou o primeiro <img> do texto. */
function imagemDe(it: string, base?: string) {
  const media = attr(it, 'media:content', 'url') ?? attr(it, 'media:thumbnail', 'url')
  if (media) return absoluto(media, base)
  const enc = it.match(/<enclosure\s[^>]*>/i)?.[0]
  if (enc && /type\s*=\s*["']image\//i.test(enc)) return absoluto(attr(enc, 'enclosure', 'url'), base)
  const html = (bloco(it, 'content:encoded') ?? bloco(it, 'description') ?? bloco(it, 'content') ?? bloco(it, 'summary') ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  return absoluto(html.match(/<img\s[^>]*?src\s*=\s*["']([^"']+)["']/i)?.[1] ?? null, base)
}
export const resumir = (s: string | null, max = 240) => { if (!s) return null; const t = s.trim(); return !t ? null : t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…` }

/** Lê RSS 2.0, RSS 1.0 (RDF) ou Atom. */
export function lerNoticias(xml: string, base?: string, max = 60): Lido {
  const atom = /<feed[\s>]/i.test(xml.slice(0, 2000)) && !/<rss[\s>]/i.test(xml.slice(0, 2000))
  const sep = atom ? 'entry' : 'item'
  const canal = xml.split(new RegExp(`<${sep}[\\s>]`, 'i'))[0]
  const itens = [...xml.matchAll(new RegExp(`<${sep}[\\s>][\\s\\S]*?</${sep}>`, 'gi'))].map(m => m[0])
  const noticias: Noticia[] = []
  for (const it of itens) {
    const link = atom ? absoluto(attr(it.replace(/<link\s[^>]*rel=["'](?!alternate)[^"']+["'][^>]*>/gi, ''), 'link', 'href'), base) : absoluto(tag(it, 'link') ?? (tag(it, 'guid')?.match(/^https?:\/\//) ? tag(it, 'guid') : null), base)
    const titulo = tag(it, 'title')
    if (!link || !titulo) continue
    noticias.push({
      guid: (tag(it, atom ? 'id' : 'guid') ?? link).slice(0, 600), titulo: titulo.slice(0, 400), link: link.slice(0, 1200),
      resumo: resumir(tag(it, 'description') ?? tag(it, 'summary') ?? tag(it, 'content')), imagem: imagemDe(it, base)?.slice(0, 1000) ?? null,
      publicado_em: data(tag(it, 'pubDate') ?? tag(it, 'published') ?? tag(it, 'updated') ?? tag(it, 'dc:date')),
    })
    if (noticias.length >= max) break
  }
  return { titulo: (tag(canal, 'title') ?? '').slice(0, 120), noticias }
}
export const ehFeed = (texto: string) => /<(rss|feed|rdf:RDF)[\s>]/i.test(texto.slice(0, 4000))

/** Endereços de feed anunciados numa página HTML (<link rel="alternate" type="application/rss+xml">). */
export function feedsDaPagina(html: string, base: string) {
  const achados: string[] = []
  for (const m of html.matchAll(/<link\s[^>]*>/gi)) {
    const l = m[0]
    if (!/rel\s*=\s*["'][^"']*alternate/i.test(l) || !/type\s*=\s*["']application\/(rss|atom)\+xml/i.test(l)) continue
    const u = absoluto(attr(l, 'link', 'href'), base)
    if (u && !achados.includes(u) && !/comments/i.test(u)) achados.push(u)
  }
  return achados
}
/** Onde costuma morar o feed quando a página não anuncia. */
export const caminhosComuns = (site: string) => ['/feed', '/rss', '/feed/', '/rss.xml', '/feed.xml', '/index.xml', '/atom.xml'].map(c => absoluto(c, site)!).filter(Boolean)
export const googleNoticias = (termo: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(termo.trim())}&hl=pt-BR&gl=BR&ceid=BR:pt-419`
/** Google Notícias põe " - Veículo" no fim do título. */
export const semVeiculo = (t: string) => t.replace(/\s+-\s+[^-]{2,60}$/, '')
export const nomeDoSite = (u: string) => { try { return new URL(u).hostname.replace(/^(www|m|rss|feeds?)\./, '') } catch { return u } }

/** Mesma notícia em duas fontes: compara o título sem acento, pontuação e veículo. */
export const chaveTitulo = (t: string) => semVeiculo(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
export function semRepetidas<T extends { titulo: string }>(itens: T[]) {
  const vistos = new Set<string>()
  return itens.filter(i => { const k = chaveTitulo(i.titulo); if (vistos.has(k)) return false; vistos.add(k); return true })
}

/** Primeira página: manchete (a mais nova com imagem entre as não lidas), destaques e o resto. */
export function primeiraPagina<T extends { titulo: string; imagem: string | null; lido: boolean; publicado_em: string }>(itens: T[]) {
  const novas = semRepetidas([...itens].sort((a, b) => b.publicado_em.localeCompare(a.publicado_em))).filter(i => !i.lido)
  const recentes = novas.slice(0, 12)
  const manchete = recentes.find(i => i.imagem) ?? recentes[0] ?? null
  const resto = novas.filter(i => i !== manchete)
  return { manchete, destaques: resto.slice(0, 3), demais: resto.slice(3) }
}

/** "agora", "há 12 min", "há 3 h", "ontem", "12 dez". */
export function haQuanto(iso: string, agora = Date.now()) {
  const m = Math.floor((agora - new Date(iso).getTime()) / 60000)
  if (m < 2) return 'agora'
  if (m < 60) return `há ${m} min`
  if (m < 24 * 60) return `há ${Math.floor(m / 60)} h`
  if (m < 48 * 60) return 'ontem'
  const d = new Date(iso)
  return `${d.getUTCDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getUTCMonth()]}`
}
