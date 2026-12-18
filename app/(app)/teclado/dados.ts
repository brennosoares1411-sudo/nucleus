// Sala de teclado: leitura do banco (lista do caderno e uma música).
import { supabaseServidor } from '@/lib/supabase/server'
import { duracoesValidas, lerCifra, melodiaValida, progressoValido, type Nota, type Progresso } from '@/lib/teclado'

export type ItemLista = { id: string; titulo: string; artista: string | null; tom: string | null; estado: number; acordes: number; melodia: boolean; mexida_em: string }
export type MusicaTeclado = { id: string; titulo: string; artista: string | null; tom: string | null; bpm: number; compasso: number; letra: string; duracoes: number[]; melodia: Nota[]; estado: number; progresso: Progresso }

const FALTA = /teclado_|does not exist|schema cache/

export async function lerLista() {
  const supabase = await supabaseServidor()
  const r = await supabase.from('teclado_musicas').select('id, titulo, artista, tom, estado, letra, melodia, mexida_em').order('mexida_em', { ascending: false }).limit(500)
  if (r.error) return { pronto: !FALTA.test(r.error.message), erro: r.error.message, musicas: [] as ItemLista[] }
  return {
    pronto: true, erro: null,
    musicas: (r.data ?? []).map(m => ({ id: m.id, titulo: m.titulo, artista: m.artista, tom: m.tom, estado: m.estado, mexida_em: m.mexida_em,
      acordes: lerCifra(m.letra).acordes.length, melodia: Array.isArray(m.melodia) && m.melodia.length > 0 })) as ItemLista[],
  }
}

export async function lerMusicaTeclado(id: string): Promise<MusicaTeclado | null> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('teclado_musicas').select('*').eq('id', id).maybeSingle()
  if (r.error || !r.data) return null
  const m = r.data
  const n = lerCifra(m.letra).acordes.length
  return { id: m.id, titulo: m.titulo, artista: m.artista, tom: m.tom, compasso: m.compasso, letra: m.letra, estado: m.estado,
    bpm: Number(m.bpm) || 90, duracoes: duracoesValidas(m.duracoes, n, m.compasso), melodia: melodiaValida(m.melodia), progresso: progressoValido(m.progresso) }
}
