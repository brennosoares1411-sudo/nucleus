'use server'
// Estúdio (M2), fase S1: músicas, projetos, etapas (fader), checklist e anexos por link.
import { alternarPulada, bpmValido, CORES_PROJETO, etapaValida, modeloDe, proximaEtapa, puladasValidas, checklistDaEtapa, progresso, tomValido, ETAPAS, type LinhaChecklist } from '@/lib/estudio'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0038_estudio.sql no Supabase.'
const traduzir = (m: string) => /estudio_|does not exist|schema cache/.test(m) ? FALTA : m
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(traduzir(r.error.message)); return r.data as T }
const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Item não encontrado.'); return id }
const etapaCerta = (v: unknown) => { const k = Number(v); if (!Number.isInteger(k) || k < 0 || k >= ETAPAS.length) throw new Error('Etapa inválida.'); return k }
const agora = () => new Date().toISOString()

type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
const lerEstado = async (supabase: Banco, id: string) =>
  certo<{ etapa: number; puladas: number[] }>(await supabase.from('estudio_musicas').select('etapa, puladas').eq('id', id).single())
const mexer = async (supabase: Banco, id: string, mudar: Record<string, unknown> = {}) =>
  certo(await supabase.from('estudio_musicas').update({ ...mudar, mexida_em: agora() }).eq('id', id))

// ---------- músicas ----------
export type DadosMusica = { id?: string; titulo: string; projeto_id: string | null; tom: string; bpm: string; sem_tempo: boolean }

export async function salvarMusica(d: DadosMusica) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 120)
    if (!titulo) throw new Error('Dê um título à música.')
    if (d.tom.trim() && !tomValido(d.tom)) throw new Error('Tom não reconhecido. Use como na cifra: C, Am, F#m, Bb…')
    if (d.bpm.trim() && !d.sem_tempo && !bpmValido(d.bpm)) throw new Error('BPM entre 20 e 300.')
    const projeto_id = uuidOuNull(d.projeto_id)
    const linha = { titulo, tom: tomValido(d.tom), bpm: d.sem_tempo ? null : bpmValido(d.bpm), sem_tempo: Boolean(d.sem_tempo), mexida_em: agora() }
    const id = uuidOuNull(d.id)
    if (id) {
      const antes = certo<{ projeto_id: string | null }>(await supabase.from('estudio_musicas').select('projeto_id').eq('id', id).single())
      const ordem = projeto_id && projeto_id !== antes.projeto_id ? await fimDoProjeto(supabase, projeto_id) : undefined
      certo(await supabase.from('estudio_musicas').update({ ...linha, projeto_id, ...(ordem != null && { ordem }) }).eq('id', id))
      return { id }
    }
    const ordem = projeto_id ? await fimDoProjeto(supabase, projeto_id) : 0
    return { id: certo<{ id: string }>(await supabase.from('estudio_musicas').insert({ ...linha, projeto_id, ordem }).select('id').single()).id }
  })
}
async function fimDoProjeto(supabase: Banco, projeto: string) {
  const r = certo<{ ordem: number }[]>(await supabase.from('estudio_musicas').select('ordem').eq('projeto_id', projeto).order('ordem', { ascending: false }).limit(1))
  return r.length ? r[0].ordem + 1 : 0
}

export async function apagarMusica(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_musicas').delete().eq('id', idCerto(id)))
  })
}

/** Fader solto numa altura: a etapa vai para a mais próxima que não esteja pulada. */
export async function mudarEtapa(id: string, etapa: number) {
  return tentar<{ etapa: number }>(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(id), e = await lerEstado(supabase, mid)
    const nova = etapaValida(etapaCerta(etapa), puladasValidas(e.puladas))
    if (nova !== e.etapa) await mexer(supabase, mid, { etapa: nova })
    return { etapa: nova }
  })
}

export async function pularEtapa(id: string, etapa: number) {
  return tentar<{ etapa: number }>(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(id), e = await lerEstado(supabase, mid)
    const r = alternarPulada(puladasValidas(e.puladas), etapaCerta(etapa), e.etapa)
    await mexer(supabase, mid, r)
    return { etapa: r.etapa }
  })
}

// ---------- projetos ----------
export async function salvarProjeto(d: { id?: string; nome: string; cor: string; musicas: string[] }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(d.nome, 80)
    if (!nome) throw new Error('Dê um nome ao projeto.')
    const cor = CORES_PROJETO.includes(d.cor) ? d.cor : CORES_PROJETO[0]
    let id = uuidOuNull(d.id)
    if (id) certo(await supabase.from('estudio_projetos').update({ nome, cor }).eq('id', id))
    else {
      const ult = certo<{ ordem: number }[]>(await supabase.from('estudio_projetos').select('ordem').order('ordem', { ascending: false }).limit(1))
      id = certo<{ id: string }>(await supabase.from('estudio_projetos').insert({ nome, cor, ordem: ult.length ? ult[0].ordem + 1 : 0 }).select('id').single()).id
    }
    // As músicas escolhidas, na ordem da lista, viram as faixas; as que saíram ficam "Sem projeto".
    const escolhidas = [...new Set((d.musicas ?? []).map(uuidOuNull).filter((x): x is string => Boolean(x)))].slice(0, 100)
    const atuais = certo<{ id: string }[]>(await supabase.from('estudio_musicas').select('id').eq('projeto_id', id))
    const sairam = atuais.map(m => m.id).filter(m => !escolhidas.includes(m))
    if (sairam.length) certo(await supabase.from('estudio_musicas').update({ projeto_id: null, ordem: 0 }).in('id', sairam))
    await Promise.all(escolhidas.map(async (m, ordem) => certo(await supabase.from('estudio_musicas').update({ projeto_id: id, ordem }).eq('id', m))))
    return { id }
  })
}

export async function apagarProjeto(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_projetos').delete().eq('id', idCerto(id)))
  })
}

// ---------- checklist ----------
/** Marca um item. Se fechou tudo da etapa em que a música está, ela sobe para a próxima. */
export async function marcarItem(musica: string, etapa: number, item: string, feito: boolean, doModelo: boolean) {
  return tentar<{ subiu: number | null }>(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica), k = etapaCerta(etapa), t = texto(item, 200)
    if (!t) throw new Error('Item vazio.')
    certo(await supabase.from('estudio_checklist').upsert({ musica_id: mid, etapa: k, texto: t, feito: Boolean(feito), do_modelo: Boolean(doModelo) }, { onConflict: 'musica_id,etapa,texto' }))
    const e = await lerEstado(supabase, mid)
    let subiu: number | null = null
    if (feito && e.etapa === k) {
      const [linhas, pref] = await Promise.all([
        supabase.from('estudio_checklist').select('id, etapa, texto, feito, do_modelo').eq('musica_id', mid).eq('etapa', k),
        supabase.from('preferencias').select('estudio').maybeSingle(),
      ])
      const modelo = modeloDe((pref.data?.estudio as { checklist?: unknown } | null)?.checklist)
      if (progresso(checklistDaEtapa(modelo[k], certo<LinhaChecklist[]>(linhas), k)).completo) {
        const prox = proximaEtapa(k, puladasValidas(e.puladas))
        if (prox !== k) subiu = prox
      }
    }
    await mexer(supabase, mid, subiu != null ? { etapa: subiu } : {})
    return { subiu }
  })
}

export async function novoItem(musica: string, etapa: number, item: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica), t = texto(item, 200)
    if (!t) throw new Error('Escreva o item.')
    const r = await supabase.from('estudio_checklist').insert({ musica_id: mid, etapa: etapaCerta(etapa), texto: t, do_modelo: false })
    if (r.error?.code === '23505') throw new Error('Esse item já está na etapa.')
    certo(r)
    await mexer(supabase, mid)
  })
}

export async function apagarItem(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_checklist').delete().eq('id', idCerto(id)).eq('do_modelo', false))
  })
}

/** A lista-modelo: uma lista por etapa, vale para todas as músicas. */
export async function salvarModelo(listas: string[][]) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const checklist = modeloDe(listas).map(l => l.slice(0, 30))
    const atual = (await supabase.from('preferencias').select('estudio').maybeSingle()).data?.estudio as object | null
    const r = await supabase.from('preferencias').upsert({ user_id: userId, estudio: { ...(atual ?? {}), checklist } })
    certo(r)
  })
}

// ---------- anexos ----------
export async function novoAnexo(musica: string, etapa: number | null, nome: string, url: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = idCerto(musica), u = url.trim()
    if (!/^https?:\/\/\S+$/i.test(u) || u.length > 2000) throw new Error('Cole um link que comece com http:// ou https://.')
    const n = texto(nome, 120) ?? (() => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'Link' } })()
    certo(await supabase.from('estudio_anexos').insert({ musica_id: mid, etapa: etapa == null ? null : etapaCerta(etapa), nome: n, url: u }))
    await mexer(supabase, mid)
  })
}

export async function apagarAnexo(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_anexos').delete().eq('id', idCerto(id)))
  })
}
