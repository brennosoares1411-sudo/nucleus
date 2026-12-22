// Estúdio: leitura do banco para o início e para uma música.
import { supabaseServidor } from '@/lib/supabase/server'
import { estrelasCertas, statusDe, type BlocoBase, type FotoLetra, type StatusMusica } from '@/lib/estudio'
import { corDe } from '@/lib/cor-musica'
import { semAcordes } from '@/lib/letra-acordes'

export type Musica = { id: string; titulo: string; projeto_id: string | null; ordem: number; tom: string | null; bpm: number | null; sem_tempo: boolean
  cor: string | null; mexida_em: string; criada_em: string; status: StatusMusica; estrelas: number }
export type Projeto = { id: string; nome: string; cor: string; tipo: string | null; conceito: string }
export type Bloco = BlocoBase & { tom: string | null; elisoes: Record<string, number[]> }
export type Versao = { id: string; nome: string | null; foto: FotoLetra; criada_em: string }
export type MinhaRima = { id: string; palavra: string; perfeita: string; toante: string }
export type Anexo = { id: string; nome: string; url: string }

const FALTA = /estudio_|does not exist|schema cache/
const num = (v: unknown) => v == null ? null : Number(v)

/** Uma linha do início: música, ou gravação/ideia solta (que vira música ao abrir). */
export type Linha = { id: string; solta: boolean; titulo: string; cor: string; projeto_id: string | null; ordem: number; letra: string; em: string; status: StatusMusica; estrelas: number; tom: string | null; bpm: number | null
  audio: { id: string; titulo: string; duracao: number | null; drive_id: string | null } | null }

const fitasCurtas = async (supabase: Awaited<ReturnType<typeof supabaseServidor>>) => {
  const ler = (c: string) => supabase.from('estudio_fitas').select(c).order('criada_em', { ascending: false }).limit(1000)
  const campos = 'id, tipo, titulo, texto, duracao, drive_id, musica_id, criada_em'
  const r = await ler(campos + ', papel')
  return r.error ? ler(campos) : r // sem a migração 0042 não há papel
}

export async function lerInicio() {
  const supabase = await supabaseServidor()
  const [p, m, b, f] = await Promise.all([
    supabase.from('estudio_projetos').select('*').order('ordem'),
    supabase.from('estudio_musicas').select('*').order('mexida_em', { ascending: false }).limit(1000),
    supabase.from('estudio_blocos').select('musica_id, letra').neq('letra', '').order('ordem').limit(5000),
    fitasCurtas(supabase),
  ])
  const erro = p.error ?? m.error
  const vazio = { projetos: [] as Projeto[], linhas: [] as Linha[] }
  if (erro) return { pronto: !FALTA.test(erro.message), ...vazio }
  const letras = new Map<string, string[]>()
  for (const x of b.data ?? []) letras.set(x.musica_id, [...letras.get(x.musica_id) ?? [], semAcordes(x.letra as string)])
  const fitas = ((f.data ?? []) as unknown as Fita[]).filter(x => (x.papel as string | null) !== 'teclado') // as do Teclado (gravação do mês) não são ideias
  const doAudio = (x: Fita | undefined) => x ? { id: x.id, titulo: x.titulo, duracao: num(x.duracao), drive_id: x.drive_id } : null
  const linhas: Linha[] = [
    ...((m.data ?? []) as Musica[]).map(x => { const letra = (letras.get(x.id) ?? []).join('\n')
      return { id: x.id, solta: false, titulo: x.titulo, cor: corDe(x), projeto_id: x.projeto_id, ordem: x.ordem, letra, em: x.mexida_em, status: statusDe(x), estrelas: estrelasCertas(x.estrelas), tom: x.tom, bpm: x.sem_tempo ? null : num(x.bpm), audio: doAudio(fitas.find(y => y.musica_id === x.id && y.tipo === 'audio')) } }),
    ...fitas.filter(x => !x.musica_id).map(x => ({ id: x.id, solta: true, titulo: x.titulo, cor: corDe(x), projeto_id: null, ordem: 0, letra: x.texto ?? '', em: x.criada_em, status: 'ideia' as const, estrelas: 0, tom: null, bpm: null, audio: x.tipo === 'audio' ? doAudio(x) : null })),
  ].sort((x, y) => y.em.localeCompare(x.em))
  return { pronto: true, projetos: (p.data ?? []).map((x): Projeto => ({ id: x.id, nome: x.nome, cor: x.cor, tipo: x.tipo ?? null, conceito: x.conceito ?? '' })), linhas }
}

/** Para onde vão os endereços antigos de uma fita: a música dela, ou o início com a fita aberta. */
export async function musicaDaFita(id: string): Promise<string | null> {
  const supabase = await supabaseServidor()
  return (await supabase.from('estudio_fitas').select('musica_id').eq('id', id).maybeSingle()).data?.musica_id ?? null
}

export async function lerMusica(id: string) {
  const supabase = await supabaseServidor()
  const m = await supabase.from('estudio_musicas').select('*').eq('id', id).maybeSingle()
  if (m.error || !m.data) return null
  const [a, p, bl, vs, ra, mr, fi, rf, irmas, pa] = await Promise.all([
    supabase.from('estudio_anexos').select('id, nome, url').eq('musica_id', id).order('criado_em'),
    supabase.from('estudio_projetos').select('id, nome').order('ordem'),
    supabase.from('estudio_blocos').select('id, ordem, tipo, nome, compassos, batidas, energia, repete_de, tom, bpm, letra, elisoes').eq('musica_id', id).order('ordem'),
    supabase.from('estudio_versoes').select('id, nome, foto, criada_em').eq('musica_id', id).order('criada_em', { ascending: false }).limit(300),
    supabase.from('estudio_rascunho').select('texto').eq('musica_id', id).maybeSingle(),
    supabase.from('estudio_minhas_rimas').select('id, palavra, perfeita, toante').order('palavra').limit(5000),
    supabase.from('estudio_fitas').select('*').eq('musica_id', id).order('criada_em', { ascending: false }),
    supabase.from('estudio_referencias').select('id, bloco_id, fonte, externo, titulo, artista, capa, tempo, etiqueta, nota').eq('musica_id', id).order('criada_em'),
    supabase.from('estudio_musicas').select('id, titulo').neq('id', id).order('mexida_em', { ascending: false }).limit(1000),
    supabase.from('mural_paredes').select('id, mural_itens(count)').eq('musica_id', id),
  ])
  const fitas = ((fi.data ?? []) as Fita[]).map(x => ({ ...SEM_EXTRA, ...x, papel: x.papel ?? null, grade: Number(x.grade) || 0, picos: x.picos ?? [], duracao: num(x.duracao), tamanho: num(x.tamanho), bpm: num(x.bpm), bpm_alt: num(x.bpm_alt),
    aparar_ini: num(x.aparar_ini), aparar_fim: num(x.aparar_fim), marcadores: Array.isArray(x.marcadores) ? x.marcadores : [] }))
  return {
    musica: { ...(m.data as Musica), bpm: num(m.data.bpm), cor: corDe(m.data as Musica), status: statusDe(m.data), estrelas: estrelasCertas(m.data.estrelas) },
    anexos: (a.data ?? []) as Anexo[],
    projetos: (p.data ?? []) as { id: string; nome: string }[],
    blocos: ((bl.data ?? []) as Bloco[]).map(b => ({ ...b, bpm: num(b.bpm) })),
    versoes: (vs.data ?? []) as Versao[],
    rascunho: (ra.data?.texto as string | undefined) ?? '',
    minhasRimas: (mr.data ?? []) as MinhaRima[],
    audios: fitas.filter(x => x.tipo === 'audio'),
    escritas: fitas.filter(x => x.tipo === 'texto'),
    referencias: ((rf.data ?? []) as Referencia[]).map(x => ({ ...x, tempo: Number(x.tempo) || 0 })),
    outras: (irmas.data ?? []) as { id: string; titulo: string }[],
    noMural: ((pa.data ?? []) as unknown as { mural_itens: { count: number }[] }[]).reduce((n, x) => n + (x.mural_itens?.[0]?.count ?? 0), 0),
  }
}
export type DadosMusica = NonNullable<Awaited<ReturnType<typeof lerMusica>>>

export type Referencia = { id: string; bloco_id: string | null; fonte: 'spotify' | 'youtube'; externo: string; titulo: string | null; artista: string | null; capa: string | null; tempo: number; etiqueta: string | null; nota: string | null }
export type Fita = { id: string; tipo: 'audio' | 'texto'; titulo: string; texto: string | null; origem: 'nucleus' | 'importada' | 'whats'
  duracao: number | null; mime: string | null; tamanho: number | null; picos: number[]; drive_id: string | null; musica_id: string | null; criada_em: string; papel: string | null; grade: number
  // S7 (migração 0042); sem ela, ficam vazios
  tom: string | null; tom_alt: string | null; tom_ok: boolean; bpm: number | null; bpm_alt: number | null; bpm_ok: boolean; sem_tempo: boolean
  aparar_ini: number | null; aparar_fim: number | null; marcadores: { t: number; nome?: string }[]; analisada: boolean }
const SEM_EXTRA = { tom: null, tom_alt: null, tom_ok: false, bpm: null, bpm_alt: null, bpm_ok: false, sem_tempo: false, aparar_ini: null, aparar_fim: null, marcadores: [], analisada: false }
