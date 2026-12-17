'use server'
// Estudos (M1), fase E2: notas no minuto do vídeo, palavras, "o que é isso?" (Wikipedia) e o Gemini a pedido.
import { geminiJSON } from '@/lib/gemini'
import { lerTexto, pedidoExplicar, pedidoResumoNotas, pedidoResumoVideo } from '@/lib/estudos-ia'
import { resumoWikipedia, type Resumo } from '@/lib/wikipedia'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0032_estudos_notas.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos_(notas|palavras)|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const segundo = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 86400 * 2 ? Math.floor(n) : null
type Supa = Awaited<ReturnType<typeof usuario>>['supabase']
const aulaDe = async (supabase: Supa, id: string) =>
  certo<{ id: string; curso_id: string; titulo: string }>(await supabase.from('estudos_aulas').select('id, curso_id, titulo').eq('id', id).single())

export async function salvarNota(d: { id?: string; aula_id: string; texto: string; segundo?: number | null; fonte_id?: string | null; da_ia?: boolean }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const t = texto(d.texto, 5000)
    if (!t) throw new Error('Escreva a nota.')
    if (d.id) return void certo(await supabase.from('estudos_notas').update({ texto: t }).eq('id', d.id))
    const a = await aulaDe(supabase, d.aula_id)
    certo(await supabase.from('estudos_notas').insert({ curso_id: a.curso_id, aula_id: a.id, texto: t, segundo: segundo(d.segundo), fonte_id: uuidOuNull(d.fonte_id), da_ia: Boolean(d.da_ia) }))
  })
}
export async function apagarNota(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); certo(await supabase.from('estudos_notas').delete().eq('id', id)) })
}

export async function salvarPalavra(d: { id?: string; aula_id: string; palavra: string; significado: string; frase: string; segundo?: number | null; fonte_id?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const palavra = texto(d.palavra, 200)
    if (!palavra) throw new Error('Escreva a palavra.')
    const linha = { palavra, significado: texto(d.significado, 1000), frase: texto(d.frase, 1000) }
    if (d.id) return void certo(await supabase.from('estudos_palavras').update(linha).eq('id', d.id))
    const a = await aulaDe(supabase, d.aula_id)
    certo(await supabase.from('estudos_palavras').insert({ ...linha, curso_id: a.curso_id, aula_id: a.id, segundo: segundo(d.segundo), fonte_id: uuidOuNull(d.fonte_id) }))
  })
}
export async function apagarPalavra(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); certo(await supabase.from('estudos_palavras').delete().eq('id', id)) })
}

/** Respostas da IA não mexem no banco: voltam como rascunho para você guardar ou descartar. */
async function semRevalidar(f: () => Promise<{ texto: string }>): Promise<{ erro?: string; texto?: string }> {
  try { return await f() } catch (e) { return { erro: (e as Error).message } }
}

/** Gemini resume as minhas notas desta aula. */
export async function iaResumirNotas(aulaId: string) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const a = await aulaDe(supabase, aulaId)
    const notas = certo<{ texto: string; segundo: number | null }[]>(await supabase.from('estudos_notas').select('texto, segundo').eq('aula_id', aulaId).eq('da_ia', false).order('segundo', { nullsFirst: false }))
    return { texto: lerTexto(await geminiJSON([{ text: pedidoResumoNotas(a.titulo, notas.map(n => ({ origem: 'nota', ...n }))) }], 30000, 0.2)) }
  })
}

/** Gemini explica um trecho de nota (ou um termo). */
export async function iaExplicar(aulaId: string, trecho: string) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const a = await aulaDe(supabase, aulaId)
    return { texto: lerTexto(await geminiJSON([{ text: pedidoExplicar(a.titulo, { origem: 'nota', texto: trecho.slice(0, 3000) }) }], 30000, 0.2)) }
  })
}

/** Gemini assiste o vídeo do YouTube (pelo link) e resume. Pode levar até um minuto. */
export async function iaResumirVideo(aulaId: string, fonteId: string) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const a = await aulaDe(supabase, aulaId)
    const f = certo<{ tipo: string; ref: string | null }>(await supabase.from('estudos_fontes').select('tipo, ref').eq('id', fonteId).eq('aula_id', aulaId).single())
    if (f.tipo !== 'youtube' || !f.ref) throw new Error('Só dá para resumir vídeo do YouTube.')
    return { texto: lerTexto(await geminiJSON([{ file_data: { file_uri: `https://www.youtube.com/watch?v=${f.ref}` } }, { text: pedidoResumoVideo(a.titulo) }], 58000, 0.2)) }
  })
}

/** "O que é isso?": resumo da Wikipedia em português (sem IA). */
export async function oQueE(termo: string): Promise<{ erro?: string; resumo?: Resumo | null }> {
  try { await usuario(); return { resumo: await resumoWikipedia(termo) } } catch (e) { return { erro: (e as Error).message } }
}
