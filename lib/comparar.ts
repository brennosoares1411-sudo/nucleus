// Comparar preços pelo nome em buscadores de preço (Zoom e Buscapé), lidos pelo servidor. Melhor esforço:
// se um bloquear, o outro segue. Vai só o nome do item, nada mais.
import { abrirLink } from '@/lib/preco'
import { normal, numeroPreco } from '@/lib/mundo'

export type Oferta = { nome: string; preco: number; loja: string | null; link: string; fonte: string; imagem: string | null }
export type Comparacao = { ofertas: Oferta[]; falhas: string[] }

const FONTES: { nome: string; url: (q: string) => string }[] = [
  { nome: 'Zoom', url: q => `https://www.zoom.com.br/search?q=${encodeURIComponent(q)}` },
  { nome: 'Buscapé', url: q => `https://www.buscape.com.br/search?q=${encodeURIComponent(q)}` },
]
const str = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim() : null
const nomeLoja = (v: unknown) => str(v) ?? (v && typeof v === 'object' ? str((v as Record<string, unknown>).name) ?? str((v as Record<string, unknown>).nome) : null)

/** Anda por qualquer JSON (JSON-LD ou __NEXT_DATA__) atrás de objetos com nome, preço e link. */
export function acharOfertas(json: unknown, base: string, fonte: string): Oferta[] {
  const achadas: Oferta[] = []
  const vistos = new WeakSet<object>()
  const andar = (o: unknown, prof: number) => {
    if (!o || typeof o !== 'object' || prof > 14 || vistos.has(o as object) || achadas.length > 60) return
    vistos.add(o as object)
    if (Array.isArray(o)) { o.forEach(x => andar(x, prof + 1)); return }
    const x = o as Record<string, unknown>
    const nome = str(x.name) ?? str(x.title) ?? str(x.productName)
    const ofertas = x.offers as Record<string, unknown> | undefined
    const preco = numeroPreco(x.price ?? x.lowPrice ?? x.minPrice ?? x.bestPrice ?? x.priceMin ?? ofertas?.lowPrice ?? ofertas?.price ?? null)
    const link = str(x.url) ?? str(x.link) ?? str(x.href) ?? str(ofertas?.url)
    if (nome && nome.length > 4 && preco && link) {
      try { achadas.push({ nome: nome.slice(0, 160), preco, link: new URL(link, base).href, fonte, imagem: str(Array.isArray(x.image) ? x.image[0] : x.image) ?? str(x.thumbnail),
        loja: nomeLoja(x.merchant) ?? nomeLoja(x.store) ?? nomeLoja(x.seller) ?? nomeLoja(x.storeName) ?? nomeLoja(ofertas?.seller) }) } catch { /* link inválido */ }
    }
    for (const v of Object.values(x)) andar(v, prof + 1)
  }
  andar(json, 0)
  return achadas
}

export function lerBusca(html: string, base: string, fonte: string): Oferta[] {
  const blocos: unknown[] = []
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { blocos.push(JSON.parse(m[1])) } catch { /* ignora */ } }
  const next = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1]
  if (next) try { blocos.push(JSON.parse(next)) } catch { /* ignora */ }
  return blocos.flatMap(b => acharOfertas(b, base, fonte))
}

/** Parecido o bastante: o código do modelo (palavra com número) tem de aparecer, e metade das outras palavras também. */
export function parecido(pedido: string, achado: string) {
  const ps = normal(pedido).split(/[^a-z0-9]+/).filter(w => w.length >= 3)
  const a = normal(achado), junto = a.replace(/[^a-z0-9]/g, '')
  const modelos = ps.filter(w => /\d/.test(w)), resto = ps.filter(w => !/\d/.test(w))
  if (!modelos.every(m => junto.includes(m))) return false
  return !resto.length || resto.filter(w => a.includes(w)).length / resto.length >= .5
}

export async function compararNome(nome: string): Promise<Comparacao> {
  const falhas: string[] = []
  const listas = await Promise.all(FONTES.map(async f => {
    try {
      const { r, url } = await abrirLink(f.url(nome))
      if (!r.ok) { falhas.push(`${f.nome} recusou (${r.status})`); return [] }
      const achadas = lerBusca((await r.text()).slice(0, 4_000_000), url.href, f.nome)
      if (!achadas.length) falhas.push(`${f.nome} não mostrou ofertas legíveis`)
      return achadas
    } catch { falhas.push(`${f.nome} não respondeu`); return [] }
  }))
  const vistos = new Set<string>()
  const ofertas = listas.flat().filter(o => parecido(nome, o.nome)).filter(o => { const k = `${o.link}|${o.preco}`; if (vistos.has(k)) return false; vistos.add(k); return true })
    .sort((a, b) => a.preco - b.preco).slice(0, 12)
  return { ofertas, falhas }
}
