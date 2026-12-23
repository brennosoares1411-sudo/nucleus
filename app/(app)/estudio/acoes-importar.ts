'use server'
// Estúdio · importar do WhatsApp: cria a música (com a data da mensagem) e põe a letra e as notas. Os áudios vão pela fila de sempre.
// Repetir não duplica: a música tem id escolhido no aparelho, e letra ou nota igual à que já está lá não entra de novo.
import { lerTexto, tipoPeloNome } from '@/lib/letra-texto'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }

export async function importarMusica(d: { id: string; nova: boolean; titulo: string; criada_em: string; letra: string; notas: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const id = uuidOuNull(d.id), em = new Date(d.criada_em)
    if (!id || isNaN(+em)) throw new Error('Música inválida.')
    if (d.nova) certo(await supabase.from('estudio_musicas').upsert({ id, titulo: texto(d.titulo, 120) ?? 'Sem nome', criada_em: em.toISOString(), mexida_em: em.toISOString() }, { onConflict: 'id', ignoreDuplicates: true }))
    else certo(await supabase.from('estudio_musicas').select('id').eq('id', id).single())

    const secoes = lerTexto(String(d.letra ?? '')).flatMap(s => Array.from({ length: Math.max(1, Math.ceil(s.letra.length / 20000)) }, (_, i) => ({ nome: s.nome, letra: s.letra.slice(i * 20000, (i + 1) * 20000) }))).filter(s => s.letra.trim())
    if (secoes.length) {
      const tem = certo<{ letra: string; ordem: number }[]>(await supabase.from('estudio_blocos').select('letra, ordem').eq('musica_id', id))
      const ja = new Set(tem.map(b => b.letra)), base = tem.reduce((m, b) => Math.max(m, b.ordem + 1), 0), novas = secoes.filter(s => !ja.has(s.letra))
      if (novas.length) certo(await supabase.from('estudio_blocos').insert(novas.map((s, i) => ({ musica_id: id, nome: s.nome, tipo: tipoPeloNome(s.nome), letra: s.letra, ordem: base + i }))))
    }
    const notas = String(d.notas ?? '').trim()
    if (notas) {
      const antes = certo<{ texto: string } | null>(await supabase.from('estudio_rascunho').select('texto').eq('musica_id', id).maybeSingle())?.texto.trim() ?? ''
      if (!antes.includes(notas)) {
        const tudo = [antes, notas].filter(Boolean).join('\n\n')
        if (tudo.length > 50000) throw new Error('As notas desta música passam do tamanho máximo. Separe em duas.')
        certo(await supabase.from('estudio_rascunho').upsert({ musica_id: id, texto: tudo, mexido_em: new Date().toISOString() }))
      }
    }
  })
}
