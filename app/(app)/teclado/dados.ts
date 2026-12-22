// Teclado: leitura do banco (a lista e uma música).
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { corDe } from '@/lib/cor-musica'
import { ultimosDias } from '@/lib/teclado-pratica'
import { duracoesValidas, lerCifra, melodiaValida, progressoValido, type Nota, type Progresso } from '@/lib/teclado'

/** `partes`: nomes das partes sem repetir (refrão que volta é uma parte só). `agora`: a primeira que ainda falta. */
export type ItemLista = { id: string; titulo: string; artista: string | null; cor: string; partes: number; feitas: number; agora: string | null; sei: boolean; semCifra: boolean; conferido: boolean; primeiro: string | null }
export type MusicaTeclado = { id: string; titulo: string; artista: string | null; cor: string; tom: string | null; bpm: number; compasso: number; letra: string; duracoes: number[]; melodia: Nota[]; sei: boolean; progresso: Progresso; hojeSeg: number | null
  original: string | null; originalIni: number; conferido: boolean; tutorial: string | null }

const FALTA = /teclado_|does not exist|schema cache/

export async function lerLista() {
  const supabase = await supabaseServidor()
  const [r, minutos] = await Promise.all([
    supabase.from('teclado_musicas').select('*').order('mexida_em', { ascending: false }).limit(500),
    lerMinutos(supabase),
  ])
  if (r.error) return { pronto: !FALTA.test(r.error.message), minutos: 0, musicas: [] as ItemLista[] }
  return {
    pronto: true, minutos,
    musicas: (r.data ?? []).map((m): ItemLista => {
      const c = lerCifra(m.letra), p = progressoValido(m.progresso)
      const nomes = c.secoes.length ? [...new Set(c.secoes.map(x => x.nome))] : ['Inteira'], falta = nomes.filter(n => !p[n])
      const alvo = c.secoes.find(x => x.nome === falta[0])?.k0 ?? 0
      return { id: m.id, titulo: m.titulo, artista: m.artista, cor: corDe(m), partes: nomes.length, feitas: nomes.length - falta.length, agora: c.secoes.length ? falta[0] ?? null : null, sei: m.estado === 3, semCifra: !c.acordes.length, conferido: m.conferido !== false, primeiro: c.acordes[alvo] ?? null }
    }),
  }
}

export async function lerMusicaTeclado(id: string): Promise<MusicaTeclado | null> {
  const supabase = await supabaseServidor()
  const [r, hoje] = await Promise.all([
    supabase.from('teclado_musicas').select('*').eq('id', id).maybeSingle(),
    supabase.from('teclado_dias').select('segundos').eq('dia', hojeSP().data).maybeSingle(),
  ])
  if (r.error || !r.data) return null
  const m = r.data, n = lerCifra(m.letra).acordes.length
  return { id: m.id, titulo: m.titulo, artista: m.artista, cor: corDe(m), tom: m.tom, compasso: m.compasso, letra: m.letra ?? '', sei: m.estado === 3,
    bpm: Number(m.bpm) || 90, duracoes: duracoesValidas(m.duracoes, n, m.compasso), melodia: melodiaValida(m.melodia), progresso: progressoValido(m.progresso),
    hojeSeg: hoje.error ? null : Number(hoje.data?.segundos) || 0,
    original: typeof m.original === 'string' ? m.original : null, originalIni: Number(m.original_ini) || 0, conferido: m.conferido !== false, tutorial: typeof m.tutorial === 'string' ? m.tutorial : null }
}

/** Minutos dos últimos 7 dias (0 se a migração 0049 ainda não rodou). */
async function lerMinutos(supabase: Awaited<ReturnType<typeof supabaseServidor>>) {
  const hoje = hojeSP().data, desde = new Date(Date.parse(hoje + 'T12:00:00Z') - 6 * 864e5).toISOString().slice(0, 10)
  const r = await supabase.from('teclado_dias').select('dia, segundos').gte('dia', desde).order('dia')
  return Math.round(ultimosDias((r.data ?? []).map(d => ({ dia: d.dia, segundos: Number(d.segundos) || 0 })), hoje).reduce((s, d) => s + d.segundos, 0) / 60)
}
