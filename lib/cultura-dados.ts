// Tarefas do servidor de Cultura: próximo episódio das séries (TMDB) e os avisos de 9h (episódio novo, vencimento de documento).
import type { SupabaseClient } from '@supabase/supabase-js'
import { episodioHoje } from '@/lib/cultura'
import { avisosDeDocumentos } from '@/lib/documentos'
import { proximoDaSerie, temTmdb } from '@/lib/tmdb'

/** Confere no TMDB o próximo episódio das séries que estou vendo ou quero ver. Até 40 por rodada, as mais antigas conferidas primeiro. */
export async function atualizarEpisodios(admin: SupabaseClient, userId: string) {
  if (!temTmdb()) return 0
  const { data } = await admin.from('titulos').select('id, tmdb_id').eq('user_id', userId).eq('tipo', 'serie').in('estado', ['vendo', 'quero']).not('tmdb_id', 'is', null).limit(40)
  let n = 0
  for (const s of data ?? []) {
    try {
      const p = await proximoDaSerie(s.tmdb_id)
      await admin.from('titulos').update({ proximo_ep: p?.data ?? null, proximo_ep_info: p?.info ?? null }).eq('id', s.id)
      n++
    } catch { /* o TMDB pediu para esperar ou a série sumiu: tenta de novo amanhã */ }
  }
  return n
}

type Pendente = { chave: string; titulo: string; corpo: string; url: string }
/** Avisos das 9h: série com episódio novo hoje e documentos nas faixas de vencimento. Cada tipo é desligável em Agenda › camadas. */
export async function avisosDeCultura(admin: SupabaseClient, userId: string, hoje: string, avisos: Record<string, boolean>): Promise<Pendente[]> {
  const saida: Pendente[] = []
  if (avisos.episodios !== false) {
    const { data } = await admin.from('titulos').select('id, titulo, proximo_ep, proximo_ep_info, streaming, estado').eq('user_id', userId).eq('estado', 'vendo').eq('proximo_ep', hoje)
    for (const t of data ?? []) if (episodioHoje(t.estado, t.proximo_ep, hoje)) saida.push({ chave: `ep:${t.id}:${hoje}`, titulo: `${t.titulo}: episódio novo hoje`, corpo: [t.proximo_ep_info, t.streaming].filter(Boolean).join(' · ') || 'Sai hoje', url: `/filmes?t=${t.id}` })
  }
  if (avisos.documentos !== false) {
    const { data } = await admin.from('documentos').select('id, nome, vence_em, avisos').eq('user_id', userId).not('vence_em', 'is', null)
    for (const a of avisosDeDocumentos(data ?? [], hoje)) saida.push({ chave: a.chave, titulo: a.titulo, corpo: a.corpo, url: `/documentos?d=${a.docId}` })
  }
  return saida
}
