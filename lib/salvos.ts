// Salvos do Instagram: lê o saved_collections.json de "Exportar suas informações". Puro (testa em node).
import { codigoDoPost } from './instagram.ts'

export type Post = { url: string; codigo: string; legenda: string }
export type Colecao = { nome: string; posts: Post[] }

/** A Meta grava cada byte do UTF-8 como um caractere ("Ã¡" no lugar de "á"). Texto que já veio certo fica igual. */
export function consertar(s: string): string {
  if (![...s].every(c => c.charCodeAt(0) < 256)) return s
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))) } catch { return s }
}

type No = { label?: unknown; title?: unknown; value?: unknown; href?: unknown; dict?: unknown; label_values?: unknown }
const lista = (x: unknown): No[] => Array.isArray(x) ? x.filter(n => n && typeof n === 'object') : []
const txt = (x: unknown) => typeof x === 'string' ? consertar(x) : ''

function post(campos: No[]): Post | null {
  const link = campos.map(c => txt(c.href) || txt(c.value)).find(v => /^https:\/\/(www\.)?instagram\.com\//.test(v))
  if (!link) return null
  const caminho = new URL(link).pathname, codigo = codigoDoPost(caminho)
  if (!codigo) return null
  // o rótulo muda com o idioma da conta; a legenda vem na segunda posição e pode se repetir em post com várias mídias
  const rotulo = campos.find((c, i) => i > 0 && c.label != null && !c.dict)?.label
  const legenda = campos.filter(c => c.label === rotulo && !c.href).map(c => txt(c.value)).sort((a, b) => b.length - a.length)[0] ?? ''
  return { url: `https://www.instagram.com${caminho}`, codigo, legenda: legenda.trim().slice(0, 6000) }
}

/** As coleções com posts, a de receitas primeiro. */
export function lerSalvos(dados: unknown): Colecao[] {
  const saida = lista(dados).map((c): Colecao => {
    const v = lista(c.label_values), vistos = new Set<string>()
    const posts = v.flatMap(x => lista(x.dict)).map(x => post(lista(x.dict))).filter((p): p is Post => p != null && !vistos.has(p.codigo) && Boolean(vistos.add(p.codigo)))
    return { nome: txt(v.find(x => x.label != null && typeof x.value === 'string')?.value) || 'Sem nome', posts }
  }).filter(c => c.posts.length)
  const r = (c: Colecao) => /receit|comida|cozinh/i.test(c.nome) ? 0 : 1
  return saida.sort((a, b) => r(a) - r(b) || a.nome.localeCompare(b.nome))
}
