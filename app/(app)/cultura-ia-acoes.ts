'use server'
// IA na Cultura: sugestões (filmes/séries, livros, jogos), resumo sem spoiler e playlist por humor.
// Só vão ao Gemini títulos e notas de coisas já vistas/lidas — nada de diário, anotações ou pessoas.
import { geminiJSON } from '@/lib/gemini'
import { ok, texto, usuario, type Resultado } from '@/lib/mundo-banco'

export type Sugestao = { titulo: string; sub: string; motivo: string }
type Bruto = { itens?: { titulo?: string; sub?: string; motivo?: string }[] }
const limpar = (r: Bruto, conhecidos: string[]): Sugestao[] => {
  const ja = new Set(conhecidos.map(x => x.toLowerCase()))
  return (r.itens ?? []).map(i => ({ titulo: texto(i.titulo, 120) ?? '', sub: texto(i.sub, 80) ?? '', motivo: texto(i.motivo, 220) ?? '' }))
    .filter(i => i.titulo && !ja.has(i.titulo.toLowerCase())).slice(0, 6)
}
const lista = (xs: { nome: string; nota: number | null }[]) => xs.map(x => `${x.nome}${x.nota ? ` (${x.nota}/5)` : ''}`).join('; ') || 'nada ainda'

/** IA31: o que ver a seguir, a partir do que você já viu e do pedido. */
export async function sugerirTitulos(pedido: string): Promise<Resultado<{ itens: Sugestao[] }>> {
  try {
    const { supabase } = await usuario()
    const t = ok<{ titulo: string; tipo: string; estado: string; nota: number | null }[]>(await supabase.from('titulos').select('titulo, tipo, estado, nota').limit(400)) ?? []
    const vistos = t.filter(x => x.estado === 'vi').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).slice(0, 25).map(x => ({ nome: x.titulo, nota: x.nota }))
    const r = await geminiJSON<Bruto>([{ text: `Sugira 5 filmes ou séries para assistir. Pedido: "${texto(pedido, 200) ?? 'surpreenda-me'}". Já assistidos (com nota): ${lista(vistos)}. Não repita nada da lista de já cadastrados. Responda em português do Brasil, só JSON {"itens":[{"titulo":"","sub":"ano · filme ou série","motivo":"uma frase ligando ao gosto"}]}.` }], 25000)
    return { itens: limpar(r, t.map(x => x.titulo)) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA32: próximo livro. */
export async function sugerirLivros(pedido: string): Promise<Resultado<{ itens: Sugestao[] }>> {
  try {
    const { supabase } = await usuario()
    const l = ok<{ titulo: string; autor: string; estado: string; nota: number | null }[]>(await supabase.from('livros').select('titulo, autor, estado, nota').limit(400)) ?? []
    const lidos = l.filter(x => x.estado === 'lido').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).slice(0, 25).map(x => ({ nome: `${x.titulo} — ${x.autor}`, nota: x.nota }))
    const r = await geminiJSON<Bruto>([{ text: `Sugira 5 livros para ler a seguir. Pedido: "${texto(pedido, 200) ?? 'surpreenda-me'}". Já lidos (com nota): ${lista(lidos)}. Não repita livros já cadastrados. Português do Brasil, só JSON {"itens":[{"titulo":"","sub":"autor","motivo":"uma frase ligando ao gosto"}]}.` }], 25000)
    return { itens: limpar(r, l.map(x => x.titulo)) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA35: jogos parecidos com os que você zerou/gostou. */
export async function sugerirJogos(pedido: string): Promise<Resultado<{ itens: Sugestao[] }>> {
  try {
    const { supabase } = await usuario()
    const j = ok<{ titulo: string; estado: string; nota: number | null; generos: string[] }[]>(await supabase.from('jogos').select('titulo, estado, nota, generos').limit(400)) ?? []
    const bons = j.filter(x => x.estado === 'zerei' || (x.nota ?? 0) >= 4).sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).slice(0, 20).map(x => ({ nome: `${x.titulo}${x.generos?.length ? ` [${x.generos.slice(0, 2).join(', ')}]` : ''}`, nota: x.nota }))
    const r = await geminiJSON<Bruto>([{ text: `Sugira 5 jogos parecidos com os que a pessoa gostou. Pedido: "${texto(pedido, 200) ?? 'jogos parecidos'}". Gostou de: ${lista(bons)}. Não repita os já cadastrados. Português do Brasil, só JSON {"itens":[{"titulo":"","sub":"ano · plataforma principal","motivo":"uma frase"}]}.` }], 25000)
    return { itens: limpar(r, j.map(x => x.titulo)) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA33: resumo do que já aconteceu, sem passar do ponto em que você parou. */
export async function resumoSemSpoiler(titulo: string, ate: string): Promise<Resultado<{ resumo: string }>> {
  try {
    await usuario()
    const t = texto(titulo, 120), p = texto(ate, 60)
    if (!t) throw new Error('Qual título?')
    const r = await geminiJSON<{ resumo?: string }>([{ text: `Lembre a pessoa do que aconteceu em "${t}" ATÉ ${p ?? 'o começo'} (inclusive), em até 6 frases, em português do Brasil. É proibido mencionar qualquer coisa que aconteça depois desse ponto. Se não tiver certeza do que acontece até ali, diga isso em vez de inventar. Só JSON {"resumo":""}.` }], 25000)
    const resumo = r.resumo?.trim()
    if (!resumo) throw new Error('A IA não respondeu. Tente de novo.')
    return { resumo: resumo.slice(0, 1200) }
  } catch (e) { return { erro: (e as Error).message } }
}

export type Playlist = { nome: string; cores: [string, string]; faixas: { titulo: string; artista: string }[] }
const cor = (c: unknown, padrao: string) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : padrao

/** IA34 + IA49: playlist para o humor de agora e a "capa" (nome e duas cores) que o app desenha. */
export async function playlistPorHumor(humor: string): Promise<Resultado<{ playlist: Playlist }>> {
  try {
    const { supabase } = await usuario()
    const h = texto(humor, 120)
    if (!h) throw new Error('Descreva o humor ou a ocasião.')
    const a = ok<{ artista: string; nota: number | null }[]>(await supabase.from('albuns').select('artista, nota').gte('nota', 4).limit(60)) ?? []
    const artistas = [...new Set(a.map(x => x.artista).filter(Boolean))].slice(0, 20)
    const r = await geminiJSON<{ nome?: string; cores?: string[]; faixas?: { titulo?: string; artista?: string }[] }>([{ text: `Monte uma playlist de 10 músicas para: "${h}". Artistas que a pessoa gosta (use como referência de gosto, misture com novidades): ${artistas.join(', ') || 'sem dados'}. Dê um nome curto e duas cores hexadecimais (#rrggbb) que combinem com o clima, para a capa. Só JSON {"nome":"","cores":["#","#"],"faixas":[{"titulo":"","artista":""}]}.` }], 25000)
    const faixas = (r.faixas ?? []).map(f => ({ titulo: texto(f.titulo, 100) ?? '', artista: texto(f.artista, 100) ?? '' })).filter(f => f.titulo).slice(0, 12)
    if (!faixas.length) throw new Error('A IA não montou a playlist. Tente de novo.')
    return { playlist: { nome: texto(r.nome, 60) ?? 'Playlist', cores: [cor(r.cores?.[0], '#ff6d4d'), cor(r.cores?.[1], '#4a6fd4')], faixas } }
  } catch (e) { return { erro: (e as Error).message } }
}
