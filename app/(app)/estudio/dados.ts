// Estúdio: leitura do banco para a mesa e para uma música.
import { supabaseServidor } from '@/lib/supabase/server'
import type { BlocoBase, FotoLetra, ProjetoMesa } from '@/lib/estudio'

export type Musica = { id: string; titulo: string; projeto_id: string | null; ordem: number; tom: string | null; bpm: number | null; sem_tempo: boolean
  etapa: number; puladas: number[]; mexida_em: string; criada_em: string }
export type Bloco = BlocoBase & { tom: string | null; elisoes: Record<string, number[]> }
export type Versao = { id: string; nome: string | null; foto: FotoLetra; criada_em: string }
export type MinhaRima = { id: string; palavra: string; perfeita: string; toante: string }
export type Anexo = { id: string; etapa: number | null; nome: string; url: string }

const FALTA = /estudio_|does not exist|schema cache/

export async function lerMesa() {
  const supabase = await supabaseServidor()
  const [p, m] = await Promise.all([
    supabase.from('estudio_projetos').select('id, nome, cor, ordem, criado_em'),
    supabase.from('estudio_musicas').select('*'),
  ])
  const erro = p.error ?? m.error
  if (erro) return { pronto: !FALTA.test(erro.message), erro: erro.message, projetos: [] as ProjetoMesa[], musicas: [] as Musica[] }
  return { pronto: true, erro: null, projetos: (p.data ?? []) as ProjetoMesa[], musicas: ((m.data ?? []) as Musica[]).map(x => ({ ...x, bpm: x.bpm == null ? null : Number(x.bpm) })) }
}

/** Fitas soltas (sem música), as mais novas: a gaveta da mesa. */
export type FitaSolta = { id: string; titulo: string | null; tipo: string; duracao: number | null; criada_em: string }
export async function lerSoltas(): Promise<FitaSolta[]> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('estudio_fitas').select('id, titulo, tipo, duracao, criada_em').is('musica_id', null).order('criada_em', { ascending: false }).limit(40)
  return r.error ? [] : (r.data ?? []) as FitaSolta[]
}

export async function lerMusica(id: string) {
  const supabase = await supabaseServidor()
  const m = await supabase.from('estudio_musicas').select('*').eq('id', id).maybeSingle()
  if (m.error || !m.data) return null
  const musica = { ...(m.data as Musica), bpm: m.data.bpm == null ? null : Number(m.data.bpm) }
  const [a, p, irmas, bl, vs, ra, mr, fi] = await Promise.all([
    supabase.from('estudio_anexos').select('id, etapa, nome, url').eq('musica_id', id).order('criado_em'),
    supabase.from('estudio_projetos').select('id, nome, cor, ordem, criado_em'),
    musica.projeto_id ? supabase.from('estudio_musicas').select('id, ordem, titulo').eq('projeto_id', musica.projeto_id) : Promise.resolve({ data: [] }),
    supabase.from('estudio_blocos').select('id, ordem, tipo, nome, compassos, batidas, energia, repete_de, tom, bpm, letra, elisoes').eq('musica_id', id).order('ordem'),
    supabase.from('estudio_versoes').select('id, nome, foto, criada_em').eq('musica_id', id).order('criada_em', { ascending: false }).limit(300),
    supabase.from('estudio_rascunho').select('texto').eq('musica_id', id).maybeSingle(),
    supabase.from('estudio_minhas_rimas').select('id, palavra, perfeita, toante').order('palavra').limit(5000),
    supabase.from('estudio_fitas').select('id', { count: 'exact', head: true }).eq('musica_id', id),
  ])
  const [au, rf] = await Promise.all([
    supabase.from('estudio_fitas').select('id, titulo, papel, grade, duracao, picos, drive_id, criada_em').eq('musica_id', id).not('papel', 'is', null).order('criada_em'),
    supabase.from('estudio_referencias').select('id, bloco_id, fonte, externo, titulo, artista, capa, tempo, etiqueta, nota').eq('musica_id', id).order('criada_em'),
  ])
  const projetos = (p.data ?? []) as ProjetoMesa[]
  const faixas = ((irmas.data ?? []) as { id: string; ordem: number; titulo: string }[]).sort((x, y) => x.ordem - y.ordem || x.titulo.localeCompare(y.titulo, 'pt-BR'))
  return {
    musica,
    anexos: (a.data ?? []) as Anexo[],
    projetos,
    projeto: projetos.find(x => x.id === musica.projeto_id) ?? null,
    faixa: faixas.findIndex(f => f.id === id) + 1,
    letraPronta: !bl.error,
    blocos: ((bl.data ?? []) as Bloco[]).map(b => ({ ...b, bpm: b.bpm == null ? null : Number(b.bpm) })),
    versoes: (vs.data ?? []) as Versao[],
    rascunho: (ra.data?.texto as string | undefined) ?? '',
    rimasProntas: !mr.error,
    minhasRimas: (mr.data ?? []) as MinhaRima[],
    fitas: fi.error ? null : fi.count ?? 0,
    audios: au.error ? null : ((au.data ?? []) as AudioMusica[]).map(x => ({ ...x, grade: Number(x.grade) || 0, duracao: x.duracao == null ? null : Number(x.duracao) })),
    referencias: rf.error ? null : ((rf.data ?? []) as Referencia[]).map(x => ({ ...x, tempo: Number(x.tempo) || 0 })),
  }
}

export type AudioMusica = { id: string; titulo: string; papel: string; grade: number; duracao: number | null; picos: number[]; drive_id: string | null; criada_em: string }
export type Referencia = { id: string; bloco_id: string | null; fonte: 'spotify' | 'youtube'; externo: string; titulo: string | null; artista: string | null; capa: string | null; tempo: number; etiqueta: string | null; nota: string | null }
export type Fita = { id: string; tipo: 'audio' | 'texto'; titulo: string; texto: string | null; origem: 'nucleus' | 'importada' | 'whats'
  duracao: number | null; mime: string | null; tamanho: number | null; picos: number[]; drive_id: string | null; musica_id: string | null; criada_em: string
  // S7 (migração 0042); sem ela, ficam vazios
  tom: string | null; tom_alt: string | null; tom_ok: boolean; bpm: number | null; bpm_alt: number | null; bpm_ok: boolean; sem_tempo: boolean
  aparar_ini: number | null; aparar_fim: number | null; marcadores: { t: number; nome?: string }[]; analisada: boolean }
export const SEM_EXTRA = { tom: null, tom_alt: null, tom_ok: false, bpm: null, bpm_alt: null, bpm_ok: false, sem_tempo: false, aparar_ini: null, aparar_fim: null, marcadores: [], analisada: false }
const BASE_FITA = 'id, tipo, titulo, texto, origem, duracao, mime, tamanho, picos, drive_id, musica_id, criada_em'
const EXTRA_FITA = ', tom, tom_alt, tom_ok, bpm, bpm_alt, bpm_ok, sem_tempo, aparar_ini, aparar_fim, marcadores, analisada'
const num = (v: unknown) => v == null ? null : Number(v)

export async function lerFitas() {
  const supabase = await supabaseServidor()
  // Os áudios da música (S8, com papel) ficam na música, não na parede de fitas.
  const ler = (campos: string) => { const q = supabase.from('estudio_fitas').select(campos); return (campos.includes('tom_ok') ? q.is('papel', null) : q).order('criada_em', { ascending: false }).limit(1000) }
  let extraPronto = true
  let [f, m, p] = await Promise.all([
    ler(BASE_FITA + EXTRA_FITA),
    supabase.from('estudio_musicas').select('id, titulo, projeto_id, etapa'),
    supabase.from('estudio_projetos').select('id, nome, cor'),
  ])
  if (f.error && !/estudio_fitas" does not exist|relation .*estudio_fitas/.test(f.error.message)) { extraPronto = false; f = await ler(BASE_FITA) }
  const erro = f.error ?? m.error
  const fitas = ((f.data ?? []) as unknown as Fita[]).map(x => ({
    ...SEM_EXTRA, ...x, duracao: num(x.duracao), tamanho: num(x.tamanho), bpm: num(x.bpm), bpm_alt: num(x.bpm_alt),
    aparar_ini: num(x.aparar_ini), aparar_fim: num(x.aparar_fim), marcadores: Array.isArray(x.marcadores) ? x.marcadores : [],
  }))
  return {
    pronto: !erro, extraPronto, erro: erro?.message ?? null, fitas,
    musicas: (m.data ?? []) as { id: string; titulo: string; projeto_id: string | null; etapa: number }[],
    projetos: (p.data ?? []) as { id: string; nome: string; cor: string }[],
  }
}
