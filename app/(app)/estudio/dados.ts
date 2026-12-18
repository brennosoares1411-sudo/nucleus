// Estúdio: leitura do banco para a mesa e para uma música.
import { supabaseServidor } from '@/lib/supabase/server'
import { modeloDe, type LinhaChecklist, type ProjetoMesa } from '@/lib/estudio'

export type Musica = { id: string; titulo: string; projeto_id: string | null; ordem: number; tom: string | null; bpm: number | null; sem_tempo: boolean
  etapa: number; puladas: number[]; mexida_em: string; criada_em: string }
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

export async function lerMusica(id: string) {
  const supabase = await supabaseServidor()
  const m = await supabase.from('estudio_musicas').select('*').eq('id', id).maybeSingle()
  if (m.error || !m.data) return null
  const musica = { ...(m.data as Musica), bpm: m.data.bpm == null ? null : Number(m.data.bpm) }
  const [c, a, p, irmas, pref] = await Promise.all([
    supabase.from('estudio_checklist').select('id, etapa, texto, feito, do_modelo').eq('musica_id', id).order('criado_em'),
    supabase.from('estudio_anexos').select('id, etapa, nome, url').eq('musica_id', id).order('criado_em'),
    supabase.from('estudio_projetos').select('id, nome, cor, ordem, criado_em'),
    musica.projeto_id ? supabase.from('estudio_musicas').select('id, ordem, titulo').eq('projeto_id', musica.projeto_id) : Promise.resolve({ data: [] }),
    supabase.from('preferencias').select('estudio').maybeSingle(),
  ])
  const projetos = (p.data ?? []) as ProjetoMesa[]
  const faixas = ((irmas.data ?? []) as { id: string; ordem: number; titulo: string }[]).sort((x, y) => x.ordem - y.ordem || x.titulo.localeCompare(y.titulo, 'pt-BR'))
  return {
    musica,
    linhas: (c.data ?? []) as LinhaChecklist[],
    anexos: (a.data ?? []) as Anexo[],
    projetos,
    projeto: projetos.find(x => x.id === musica.projeto_id) ?? null,
    faixa: faixas.findIndex(f => f.id === id) + 1,
    modelo: modeloDe((pref.data?.estudio as { checklist?: unknown } | null)?.checklist),
  }
}
