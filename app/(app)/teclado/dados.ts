// Sala de teclado: leitura do banco (lista do caderno e uma música).
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import type { Dia, MusicaSug } from '@/lib/teclado-pratica'
import type { Gravacao } from '@/lib/teclado-gravacao'
import { duracoesValidas, lerCifra, melodiaValida, progressoValido, type Nota, type Progresso } from '@/lib/teclado'

export type ItemLista = MusicaSug & { artista: string | null; tom: string | null; acordes: number; melodia: boolean }
export type MusicaTeclado = { id: string; titulo: string; artista: string | null; tom: string | null; bpm: number; compasso: number; letra: string; duracoes: number[]; melodia: Nota[]; estado: number; progresso: Progresso; hojeSeg: number | null; gravacoes: Gravacao[] | null
  original: string | null; originalIni: number; conferido: boolean; tutorial: string | null }

const FALTA = /teclado_|does not exist|schema cache/

export async function lerLista() {
  const supabase = await supabaseServidor()
  const [r, dias, gr] = await Promise.all([
    supabase.from('teclado_musicas').select('*').order('mexida_em', { ascending: false }).limit(500),
    lerDias(supabase),
    supabase.from('teclado_gravacoes').select('musica_id').eq('mes', hojeSP().data.slice(0, 7) + '-01'),
  ])
  const gravadas = gr.error ? null : (gr.data ?? []).map(g => g.musica_id as string)
  if (r.error) return { pronto: !FALTA.test(r.error.message), erro: r.error.message, musicas: [] as ItemLista[], dias, gravadas }
  return {
    pronto: true, erro: null, dias, gravadas,
    musicas: (r.data ?? []).map(m => ({ id: m.id, titulo: m.titulo, artista: m.artista, tom: m.tom, estado: m.estado, mexida_em: m.mexida_em,
      ...(c => ({ acordes: c.acordes.length, trechos: c.secoes.length ? c.secoes.map(x => x.nome) : ['Inteira'] }))(lerCifra(m.letra)),
      melodia: Array.isArray(m.melodia) && m.melodia.length > 0, progresso: progressoValido(m.progresso) })) as ItemLista[],
  }
}

export async function lerMusicaTeclado(id: string): Promise<MusicaTeclado | null> {
  const supabase = await supabaseServidor()
  const [r, hoje, gr] = await Promise.all([
    supabase.from('teclado_musicas').select('*').eq('id', id).maybeSingle(),
    supabase.from('teclado_dias').select('segundos').eq('dia', hojeSP().data).maybeSingle(),
    supabase.from('teclado_gravacoes').select('id, fita_id, mes, duracao, nota, criada_em').eq('musica_id', id).order('criada_em'),
  ])
  if (r.error || !r.data) return null
  const m = r.data
  const n = lerCifra(m.letra).acordes.length
  return { id: m.id, titulo: m.titulo, artista: m.artista, tom: m.tom, compasso: m.compasso, letra: m.letra, estado: m.estado,
    bpm: Number(m.bpm) || 90, duracoes: duracoesValidas(m.duracoes, n, m.compasso), melodia: melodiaValida(m.melodia), progresso: progressoValido(m.progresso),
    hojeSeg: hoje.error ? null : Number(hoje.data?.segundos) || 0,
    original: typeof m.original === 'string' ? m.original : null, originalIni: Number(m.original_ini) || 0, conferido: m.conferido !== false, tutorial: typeof m.tutorial === 'string' ? m.tutorial : null,
    gravacoes: gr.error ? null : (gr.data ?? []).map(g => ({ ...g, duracao: g.duracao == null ? null : Number(g.duracao) })) as Gravacao[] }
}

type Banco = Awaited<ReturnType<typeof supabaseServidor>>
/** Prática dos últimos 40 dias (null se a migração 0049 ainda não rodou). */
async function lerDias(supabase: Banco): Promise<Dia[] | null> {
  const desde = new Date(Date.now() - 40 * 86400000).toISOString().slice(0, 10)
  const r = await supabase.from('teclado_dias').select('dia, segundos').gte('dia', desde).order('dia')
  return r.error ? null : (r.data ?? []).map(d => ({ dia: d.dia, segundos: Number(d.segundos) || 0 }))
}
