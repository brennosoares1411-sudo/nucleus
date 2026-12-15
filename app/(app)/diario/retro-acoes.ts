'use server'
// Retrospectiva do ano: números de Cultura, Treino e Lugares (o diário fica só no aparelho) e o texto da IA.
import { geminiJSON } from '@/lib/gemini'
import { ok, tentar, usuario, type Resultado } from '@/lib/mundo-banco'

export type NumerosAno = { filmes: number; series: number; livros: number; treinos: number; lugares: number; melhores: string[] }

export async function numerosDoAno(ano: string): Promise<Resultado<{ n: NumerosAno }>> {
  return tentar(async () => {
    if (!/^\d{4}$/.test(ano)) throw new Error('Ano inválido.')
    const { supabase } = await usuario()
    const de = `${ano}-01-01`, ate = `${ano}-12-31`
    const [titulos, livros, treinos, visitas] = await Promise.all([
      supabase.from('titulos').select('titulo,tipo,nota').eq('estado', 'vi').gte('visto_em', de).lte('visto_em', ate),
      supabase.from('livros').select('titulo,nota').eq('estado', 'lido').gte('terminado_em', de).lte('terminado_em', ate),
      supabase.from('treinos').select('id', { count: 'exact', head: true }).gte('inicio', `${de}T00:00:00-03:00`).lte('inicio', `${ate}T23:59:59-03:00`),
      supabase.from('visitas').select('lugar_id').gte('data', de).lte('data', ate),
    ])
    const t = ok<{ titulo: string; tipo: string; nota: number | null }[]>(titulos) ?? []
    const l = ok<{ titulo: string; nota: number | null }[]>(livros) ?? []
    if (treinos.error) throw new Error(treinos.error.message)
    const v = ok<{ lugar_id: string }[]>(visitas) ?? []
    const melhores = [...t, ...l].filter(x => (x.nota ?? 0) >= 5).map(x => x.titulo).slice(0, 8)
    return { n: { filmes: t.filter(x => x.tipo === 'filme').length, series: t.filter(x => x.tipo === 'serie').length, livros: l.length, treinos: treinos.count ?? 0, lugares: new Set(v.map(x => x.lugar_id)).size, melhores } }
  })
}

/** IA36: texto curto sobre o ano. Recebe só números e títulos de filmes/séries/livros — nunca o diário. */
export async function textoDoAno(ano: string, n: NumerosAno, humores: number[]): Promise<Resultado<{ texto: string }>> {
  return tentar(async () => {
    await usuario()
    const r = await geminiJSON<{ texto?: string }>([{ text: `Escreva, em português do Brasil, um parágrafo curto (até 5 frases), caloroso e sem exageros, resumindo o ano ${ano} de uma pessoa com estes números: ${n.filmes} filmes, ${n.series} séries, ${n.livros} livros, ${n.treinos} treinos, ${n.lugares} lugares visitados. Dias por humor (péssimo..ótimo): ${humores.join(', ')}. Favoritos (nota máxima): ${n.melhores.join('; ') || 'nenhum'}. Use só esses dados, sem inventar fatos. JSON: {"texto":""}` }], 20000)
    const texto = r.texto?.trim()
    if (!texto) throw new Error('A IA não devolveu texto. Tente de novo.')
    return { texto: texto.slice(0, 900) }
  })
}
