// Livros por título ou ISBN. Open Library primeiro (sem chave; capa por ISBN), Google Books como reserva (com GOOGLE_BOOKS_KEY, se existir).
import { limparIsbn } from '@/lib/cultura'

export const POR_PAGINA = 20
export type LivroAchado = { isbn: string | null; titulo: string; autor: string; paginas: number | null; capa: string | null }
const capaOL = (isbn: string | null, capaId?: number | null) => capaId ? `https://covers.openlibrary.org/b/id/${capaId}-M.jpg` : isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : null

async function json<T>(url: string): Promise<T | null> {
  try { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() as T : null } catch { return null }
}

async function openLibrary(q: string, isbn: string | null, pagina = 1): Promise<LivroAchado[]> {
  const url = isbn ? `https://openlibrary.org/search.json?isbn=${isbn}&limit=5` : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=${POR_PAGINA}&page=${pagina}&fields=title,author_name,number_of_pages_median,isbn,cover_i`
  const j = await json<{ docs?: { title: string; author_name?: string[]; number_of_pages_median?: number; isbn?: string[]; cover_i?: number }[] }>(isbn ? url + '&fields=title,author_name,number_of_pages_median,isbn,cover_i' : url)
  return (j?.docs ?? []).map(d => ({ isbn: isbn ?? d.isbn?.find(i => i.length === 13) ?? d.isbn?.[0] ?? null, titulo: d.title, autor: (d.author_name ?? []).slice(0, 2).join(', '), paginas: d.number_of_pages_median ?? null, capa: capaOL(null, d.cover_i) ?? capaOL(isbn ?? d.isbn?.[0] ?? null) }))
}
async function googleBooks(q: string, isbn: string | null, pagina = 1): Promise<LivroAchado[]> {
  const chave = process.env.GOOGLE_BOOKS_KEY ? `&key=${process.env.GOOGLE_BOOKS_KEY}` : ''
  const j = await json<{ items?: { volumeInfo: { title: string; authors?: string[]; pageCount?: number; imageLinks?: { thumbnail?: string }; industryIdentifiers?: { type: string; identifier: string }[] } }[] }>(
    `https://www.googleapis.com/books/v1/volumes?q=${isbn ? `isbn:${isbn}` : encodeURIComponent(q)}&maxResults=${POR_PAGINA}&startIndex=${(pagina - 1) * POR_PAGINA}${chave}`)
  return (j?.items ?? []).map(i => ({ isbn: i.volumeInfo.industryIdentifiers?.find(x => x.type === 'ISBN_13')?.identifier ?? isbn, titulo: i.volumeInfo.title, autor: (i.volumeInfo.authors ?? []).slice(0, 2).join(', '),
    paginas: i.volumeInfo.pageCount || null, capa: i.volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') ?? null }))
}

/** Título ou ISBN. Junta as duas fontes: o que a Open Library não traz (páginas, capa) vem do Google Books. */
export async function buscarLivros(q: string, pagina = 1): Promise<LivroAchado[]> {
  const isbn = limparIsbn(q)
  if (isbn && pagina > 1) return []
  const [ol, gb] = await Promise.all([openLibrary(q, isbn, pagina), googleBooks(q, isbn, pagina)])
  const saida = ol.length ? ol : gb
  if (ol.length) for (const l of saida) { const g = gb.find(x => x.isbn && x.isbn === l.isbn) ?? gb.find(x => x.titulo.toLowerCase() === l.titulo.toLowerCase()); l.paginas ??= g?.paginas ?? null; l.capa ??= g?.capa ?? null }
  return saida
}
