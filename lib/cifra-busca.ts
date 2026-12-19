// Sala de teclado · buscar a cifra de verdade (letra + acordes transcritos por pessoas) no Cifra Club, a pedido.
// O endereço sai do título e do artista confirmados; o texto da página passa por converterCifra.
// Puro (sem rede): roda em `node lib/cifra-busca.check.ts`. A busca em si fica na ação do servidor.

/** "Anavitória" → "anavitoria"; "Você & Eu (Ao Vivo)" → "voce-e-eu". */
export function slug(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/&/g, ' e ').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/** Endereços prováveis no Cifra Club (o primeiro artista, sem "feat."; com e sem a parte depois do hífen). */
export function urlsCifraClub(titulo: string, artista: string): string[] {
  const art = artista.split(/\s*(?:,|\bfeat\.?|\bft\.?|\bpart\.?|\be\b|&|\+|\bx\b)\s*/i)[0] || artista
  const tits = [titulo, titulo.split(/\s+[-–]\s+/)[0]]
  const arts = [artista, art]
  const out: string[] = []
  for (const a of arts) for (const t of tits) {
    const u = `https://www.cifraclub.com.br/${slug(a)}/${slug(t)}/`
    if (slug(a) && slug(t) && !out.includes(u)) out.push(u)
  }
  return out.slice(0, 4)
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
const decodificar = (s: string) => s.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) =>
  ENT[e] ?? (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : m))

/** Texto da cifra (acordes em cima da letra) e o tom, tirados do HTML da página. Sem cifra: null. */
export function extrairCifraClub(html: string): { texto: string; tom: string | null } | null {
  const pre = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)
  if (!pre) return null
  const texto = decodificar(pre[1]
    .replace(/<span[^>]*class="[^"]*tablatura[^"]*"[^>]*>[\s\S]*?<\/span>\s*<\/span>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (texto.length < 20) return null
  const tom = html.match(/id="cifra_tom"[\s\S]{0,300}?<a[^>]*>\s*([A-G][#b]?m?)\s*<\/a>/i)?.[1] ?? null
  return { texto: texto.slice(0, 30000), tom }
}

export const buscaCifraClub = (titulo: string, artista: string) => `https://www.cifraclub.com.br/?q=${encodeURIComponent(`${titulo} ${artista}`)}`
