// "O que é isso?": resumo da Wikipedia em português, sem IA.
// Busca o artigo mais próximo do termo (opensearch) e lê o resumo (REST summary).

export type Resumo = { titulo: string; texto: string; url: string; imagem: string | null }

export const limparTermo = (t: string) => t.replace(/\s+/g, ' ').replace(/^[\s"“”'‘’.,;:!?()[\]]+|[\s"“”'‘’.,;:!?()[\]]+$/g, '').slice(0, 120)

/** Resposta do opensearch: [termo, [títulos], [descrições], [links]]. */
export function primeiroTitulo(j: unknown): string | null {
  const t = Array.isArray(j) && Array.isArray(j[1]) ? j[1][0] : null
  return typeof t === 'string' && t ? t : null
}

/** Resposta do /page/summary. Página de desambiguação não serve como resumo. */
export function lerResumo(j: unknown): Resumo | null {
  const o = j as { type?: string; title?: string; extract?: string; content_urls?: { desktop?: { page?: string } }; thumbnail?: { source?: string } } | null
  if (!o?.extract || !o.title || o.type === 'disambiguation') return null
  return { titulo: o.title, texto: o.extract.trim(), url: o.content_urls?.desktop?.page ?? `https://pt.wikipedia.org/wiki/${encodeURIComponent(o.title.replace(/ /g, '_'))}`, imagem: o.thumbnail?.source ?? null }
}

const BASE = 'https://pt.wikipedia.org'
const CAB = { 'Api-User-Agent': 'Nucleus/1.0 (app pessoal)' }

export async function resumoWikipedia(termo: string): Promise<Resumo | null> {
  const q = limparTermo(termo)
  if (!q) return null
  const busca = await fetch(`${BASE}/w/api.php?action=opensearch&format=json&limit=1&namespace=0&search=${encodeURIComponent(q)}`, { headers: CAB, signal: AbortSignal.timeout(8000) })
  const titulo = busca.ok ? primeiroTitulo(await busca.json()) : null
  if (!titulo) return null
  const r = await fetch(`${BASE}/api/rest_v1/page/summary/${encodeURIComponent(titulo.replace(/ /g, '_'))}`, { headers: CAB, signal: AbortSignal.timeout(8000) })
  return r.ok ? lerResumo(await r.json()) : null
}
