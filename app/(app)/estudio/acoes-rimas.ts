'use server'
// Estúdio (M2), fase S3: a sua lista de rimas e "Rimas com sentido" (Gemini, a pedido, como rascunho).
import { geminiJSON } from '@/lib/gemini'
import { lerRimasIA, pedidoRimas, type RimaIA } from '@/lib/estudio-ia'
import { textoPuro } from '@/lib/chordpro'
import { terminacao } from '@/lib/rimas'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0040_estudio_rimas.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudio_minhas_rimas|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}

/** Guarda uma palavra (ou expressão curta) na sua lista. */
export async function guardarRima(palavra: string) {
  return tentar(async () => {
    const p = texto(palavra, 60)?.toLowerCase()
    const r = p ? terminacao(p.split(/\s+/).pop() ?? '') : null
    if (!p || !r) throw new Error('Escreva uma palavra.')
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_minhas_rimas').upsert({ palavra: p, perfeita: r.perfeita, toante: r.toante }, { onConflict: 'user_id,palavra', ignoreDuplicates: true }))
  })
}

export async function tirarRima(id: string) {
  return tentar(async () => {
    const i = uuidOuNull(id)
    if (!i) throw new Error('Item não encontrado.')
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_minhas_rimas').delete().eq('id', i))
  })
}

/** Pede ao Gemini rimas que façam sentido com a letra desta música. Vai só a palavra, o título e a letra (sem acordes). */
export async function rimasComSentido(musica: string, palavra: string) {
  return tentar<{ rimas: RimaIA[] }>(async () => {
    const m = uuidOuNull(musica), p = texto(palavra, 40)
    if (!m || !p) throw new Error('Escolha uma palavra.')
    const { supabase } = await usuario()
    const [mu, bl] = await Promise.all([
      supabase.from('estudio_musicas').select('titulo').eq('id', m).single(),
      supabase.from('estudio_blocos').select('nome, letra, ordem').eq('musica_id', m).order('ordem'),
    ])
    const letra = (bl.data ?? []).filter(b => b.letra?.trim()).map(b => `${b.nome}\n${textoPuro(b.letra)}`).join('\n\n')
    const pedido = pedidoRimas(p, [{ origem: 'titulo', texto: mu.data?.titulo ?? '' }, { origem: 'letra', texto: letra }])
    return { rimas: lerRimasIA(p, await geminiJSON([{ text: pedido }], 20000, 0.8)) }
  })
}
