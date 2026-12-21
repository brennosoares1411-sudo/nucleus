'use server'
// Estúdio · S6: fitas. O áudio vai do aparelho ao Drive (rota /api/estudio/envio); aqui só os metadados.
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { acharFita, lixeiraDoDrive, renomearNoDrive } from '@/lib/drive'
import { acessoGoogle } from '@/lib/estudio-drive'
import { MAX_BYTES, MAX_SEGUNDOS, mimeLimpo, nomeNoDrive, N_PICOS } from '@/lib/estudio-audio'
import { tomValido } from '@/lib/estudio'
import { papelValido } from '@/lib/estudio-ab'
import type { Analise } from '@/lib/fila-audio'

const FALTA = 'Falta rodar a migração 0041_estudio_fitas.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudio_fitas|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const FALTA_EXTRA = 'Falta rodar a migração 0042_estudio_fita_extra.sql no Supabase.'
/** A 0042 ainda não rodou (coluna nova desconhecida)? */
const semExtra = (m: string) => /column|papel|grade|tom_ok|bpm_ok|aparar|marcadores|analisada|schema cache/.test(m)
const certoExtra = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error && semExtra(r.error.message)) throw new Error(FALTA_EXTRA)
  return certo<T>(r)
}
const bpmOuNull = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return v != null && isFinite(n) && n >= 20 && n <= 300 ? n : null }
const segOuNull = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; return v != null && isFinite(n) && n >= 0 && n <= 3600 ? n : null }
/** Só o que a análise do aparelho pode mudar, validado. */
const daAnalise = (a: Analise | null | undefined) => a ? { tom: tomValido(a.tom), tom_alt: tomValido(a.tom_alt), bpm: bpmOuNull(a.bpm), bpm_alt: bpmOuNull(a.bpm_alt), analisada: true } : {}
const picosCertos = (p: unknown) => (Array.isArray(p) ? p : []).slice(0, N_PICOS).map(v => Math.max(0, Math.min(100, Math.round(Number(v) || 0))))

const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Fita não encontrada.'); return id }

export type NovaFita = { id: string; titulo: string; mime: string; tamanho: number; duracao: number; picos: number[]; origem: 'nucleus' | 'importada' | 'whats'; musica_id: string | null; criada_em: string; analise?: Analise | null; papel?: string | null; nova?: boolean }

/** A linha da fita de áudio, antes do áudio chegar ao Drive. Repetir (a fila tenta de novo) não duplica. */
export async function registrarFita(f: NovaFita) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const tamanho = Math.round(Number(f.tamanho)), duracao = Number(f.duracao)
    if (!(tamanho > 0 && tamanho <= MAX_BYTES)) throw new Error('Áudio grande demais (máx. 200 MB).')
    const linha = {
      id: idCerto(f.id), tipo: 'audio', titulo: texto(f.titulo, 120) ?? 'Ideia', mime: mimeLimpo(String(f.mime ?? '')), tamanho,
      duracao: isFinite(duracao) ? Math.min(Math.max(0, duracao), MAX_SEGUNDOS * 4) : null,
      picos: picosCertos(f.picos),
      origem: ['nucleus', 'importada', 'whats'].includes(f.origem) ? f.origem : 'nucleus',
      musica_id: uuidOuNull(f.musica_id),
      criada_em: !isNaN(Date.parse(f.criada_em)) ? new Date(f.criada_em).toISOString() : new Date().toISOString(),
    }
    // Gravou, já é música: a fita com `nova` cria antes a música dela (com o id que o aparelho escolheu).
    if (f.nova && linha.musica_id) {
      certo(await supabase.from('estudio_musicas').upsert({ id: linha.musica_id, titulo: linha.titulo }, { onConflict: 'id', ignoreDuplicates: true }))
    } else if (linha.musica_id) await supabase.from('estudio_musicas').update({ mexida_em: new Date().toISOString() }).eq('id', linha.musica_id)
    const papel = papelValido(f.papel) ?? (f.papel === 'teclado' ? 'teclado' : null) // teclado: gravação do mês (M18), fora da parede de Fitas
    const r = await supabase.from('estudio_fitas').upsert({ ...linha, ...daAnalise(f.analise), ...(papel && { papel }) }, { onConflict: 'id', ignoreDuplicates: true })
    // Sem a 0042 ainda: guarda sem o tom e o BPM (a fita não espera a migração).
    certo(r.error && semExtra(r.error.message) ? await supabase.from('estudio_fitas').upsert(linha, { onConflict: 'id', ignoreDuplicates: true }) : r)
  })
}

/** Análise feita depois (fita importada pelo Atalho ou de antes da S7): duração, onda, tom e BPM. O confirmado não muda. */
export async function salvarAnalise(id: string, d: { analise: Analise; duracao?: number | null; picos?: number[] }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const fid = idCerto(id)
    const atual = certoExtra<{ tom_ok: boolean; bpm_ok: boolean; sem_tempo: boolean }>(await supabase.from('estudio_fitas').select('tom_ok, bpm_ok, sem_tempo').eq('id', fid).single())
    const a = daAnalise(d.analise) as Record<string, unknown>
    if (atual.tom_ok) { delete a.tom; delete a.tom_alt }
    if (atual.bpm_ok || atual.sem_tempo) { delete a.bpm; delete a.bpm_alt }
    const dur = segOuNull(d.duracao), picos = d.picos?.length ? picosCertos(d.picos) : null
    certoExtra(await supabase.from('estudio_fitas').update({ ...a, ...(dur != null && { duracao: dur }), ...(picos && { picos }) }).eq('id', fid))
  })
}

export type AjusteFita = { tom?: string | null; tom_ok?: boolean; bpm?: number | null; bpm_ok?: boolean; sem_tempo?: boolean
  aparar_ini?: number | null; aparar_fim?: number | null; marcadores?: { t: number; nome?: string }[] }

/** Confirmar ou trocar tom e BPM, "sem tempo fixo", aparar e marcadores. Nada disso mexe no áudio original. */
export async function ajustarFita(id: string, d: AjusteFita) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if ('tom' in d) { m.tom = tomValido(d.tom); if (d.tom && !m.tom) throw new Error('Tom não reconhecido.') }
    if ('tom_ok' in d) m.tom_ok = Boolean(d.tom_ok)
    if ('bpm' in d) { m.bpm = bpmOuNull(d.bpm); if (d.bpm != null && m.bpm == null) throw new Error('BPM entre 20 e 300.') }
    if ('bpm_ok' in d) m.bpm_ok = Boolean(d.bpm_ok)
    if ('sem_tempo' in d) { m.sem_tempo = Boolean(d.sem_tempo); if (d.sem_tempo) m.bpm_ok = false }
    if ('aparar_ini' in d) m.aparar_ini = segOuNull(d.aparar_ini) || null
    if ('aparar_fim' in d) m.aparar_fim = segOuNull(d.aparar_fim)
    if (m.aparar_ini != null && m.aparar_fim != null && Number(m.aparar_fim) <= Number(m.aparar_ini)) throw new Error('O fim do corte vem depois do início.')
    if ('marcadores' in d) m.marcadores = (Array.isArray(d.marcadores) ? d.marcadores : []).slice(0, 100)
      .map(x => ({ t: segOuNull(x?.t) ?? 0, nome: texto(x?.nome, 40) ?? undefined })).sort((a, b) => a.t - b.t)
    if (!Object.keys(m).length) return
    certoExtra(await supabase.from('estudio_fitas').update(m).eq('id', idCerto(id)))
  })
}

/** Rascunho da letra cantada (Gemini) vai para o fim do rascunho da música. */
export async function levarAoRascunho(musica: string, txt: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = uuidOuNull(musica), novo = typeof txt === 'string' ? txt.trim().slice(0, 20000) : ''
    if (!mid || !novo) throw new Error('Nada para levar.')
    const r = await supabase.from('estudio_rascunho').select('texto').eq('musica_id', mid).maybeSingle()
    if (r.error) throw new Error('Falta rodar a migração 0039_estudio_letra.sql no Supabase.')
    const antes = (r.data?.texto as string | undefined)?.trim() ?? ''
    const texto2 = (antes ? `${antes}\n\n` : '') + `— letra cantada (rascunho do Gemini) —\n${novo}`
    certo(await supabase.from('estudio_rascunho').upsert({ musica_id: mid, texto: texto2.slice(0, 50000), mexido_em: new Date().toISOString() }))
  })
}

/** O aparelho terminou de enviar: acha o arquivo no Drive e guarda o id. Se ainda não está lá, a fila tenta de novo. */
export async function confirmarFita(id: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const fid = idCerto(id)
    const f = certo<{ drive_id: string | null } | null>(await supabase.from('estudio_fitas').select('drive_id').eq('id', fid).maybeSingle())
    if (!f) throw new Error('A fita foi apagada.')
    if (f.drive_id) return
    const achada = await acharFita(await acessoGoogle(userId), fid)
    if (!achada) throw new Error('O Drive ainda não mostra o arquivo.')
    certo(await supabase.from('estudio_fitas').update({ drive_id: achada.id, tamanho: achada.tamanho || undefined, envio: null }).eq('id', fid))
  })
}

/** Ideia escrita: vira uma fita de texto. */
export async function escreverIdeia(d: { titulo: string; texto: string; musica_id?: string | null }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const corpo = typeof d.texto === 'string' ? d.texto.trim().slice(0, 20000) : ''
    if (!corpo) throw new Error('Escreva a ideia.')
    const titulo = texto(d.titulo, 120) ?? (corpo.split('\n')[0].slice(0, 60) || 'Ideia escrita')
    return { id: certo<{ id: string }>(await supabase.from('estudio_fitas').insert({ tipo: 'texto', titulo, texto: corpo, musica_id: uuidOuNull(d.musica_id) }).select('id').single()).id }
  })
}

export async function editarFita(id: string, d: { titulo: string; texto?: string }) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const fid = idCerto(id), titulo = texto(d.titulo, 120)
    if (!titulo) throw new Error('Dê um título à fita.')
    const f = certo<{ tipo: string; drive_id: string | null; mime: string | null }>(await supabase.from('estudio_fitas').select('tipo, drive_id, mime').eq('id', fid).single())
    const corpo = f.tipo === 'texto' && typeof d.texto === 'string' ? d.texto.trim().slice(0, 20000) : undefined
    if (corpo === '') throw new Error('A ideia ficou vazia.')
    certo(await supabase.from('estudio_fitas').update({ titulo, ...(corpo && { texto: corpo }) }).eq('id', fid))
    if (f.drive_id) await renomearNoDrive(await acessoGoogle(userId).catch(() => ''), f.drive_id, nomeNoDrive(fid, titulo, f.mime ?? 'audio/mp4'))
  })
}

/** "Virar música": cria a música com o título da fita (na etapa Ideia) e liga a fita a ela. */
export async function virarMusica(id: string) {
  return tentar<{ musica: string }>(async () => {
    const { supabase } = await usuario()
    const fid = idCerto(id)
    let f = (await supabase.from('estudio_fitas').select('titulo, tipo, texto, musica_id, tom, tom_ok, bpm, bpm_ok, sem_tempo').eq('id', fid).single()).data as
      { titulo: string; tipo?: string; texto?: string | null; musica_id: string | null; tom?: string | null; tom_ok?: boolean; bpm?: number | null; bpm_ok?: boolean; sem_tempo?: boolean } | null
    f ??= certo<{ titulo: string; tipo: string; texto: string | null; musica_id: string | null }>(await supabase.from('estudio_fitas').select('titulo, tipo, texto, musica_id').eq('id', fid).single())
    if (f.musica_id) return { musica: f.musica_id }
    // A música nasce com o tom e o BPM que você confirmou na fita.
    const m = certo<{ id: string }>(await supabase.from('estudio_musicas').insert({
      titulo: f.titulo, ...(f.tom_ok && f.tom && { tom: f.tom }), ...(f.sem_tempo ? { sem_tempo: true } : f.bpm_ok && f.bpm ? { bpm: Number(f.bpm) } : {}),
    }).select('id').single())
    if (f.tipo === 'texto' && f.texto) certo(await supabase.from('estudio_blocos').insert({ musica_id: m.id, ordem: 0, tipo: 'verso', nome: 'Verso 1', letra: f.texto }))
    certo(await supabase.from('estudio_fitas').update({ musica_id: m.id }).eq('id', fid))
    return { musica: m.id }
  })
}

/** "Juntar a…": liga a fita a uma música que já existe (null solta de novo). */
export async function juntarFita(id: string, musica: string | null) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = uuidOuNull(musica)
    certo(await supabase.from('estudio_fitas').update({ musica_id: mid }).eq('id', idCerto(id)))
    if (mid) certo(await supabase.from('estudio_musicas').update({ mexida_em: new Date().toISOString() }).eq('id', mid))
  })
}

/** Apaga a fita; o áudio vai para a lixeira do Drive (recuperável por 30 dias). */
export async function apagarFita(id: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const fid = idCerto(id)
    const f = certo<{ drive_id: string | null; envio: string | null } | null>(await supabase.from('estudio_fitas').select('drive_id, envio').eq('id', fid).maybeSingle())
    if (f?.drive_id || f?.envio) {
      const acesso = await acessoGoogle(userId)
      // Sem drive_id mas com envio aberto: o arquivo pode ter chegado sem a confirmação.
      const driveId = f.drive_id ?? (await acharFita(acesso, fid).catch(() => null))?.id
      if (driveId) await lixeiraDoDrive(acesso, driveId)
    }
    certo(await supabase.from('estudio_fitas').delete().eq('id', fid))
  })
}

/** S8: o papel do áudio na música (beat, voz guia, bounce, mix, master; null volta a ser ideia) e onde o compasso 1 começa. */
export async function ajustarAudio(id: string, d: { papel?: string | null; grade?: number }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if ('papel' in d) m.papel = papelValido(d.papel)
    if ('grade' in d) m.grade = segOuNull(d.grade) ?? 0
    const r = await supabase.from('estudio_fitas').update(m).eq('id', idCerto(id))
    if (r.error && /papel|grade/.test(r.error.message)) throw new Error('Falta rodar a migração 0043_estudio_audios.sql no Supabase.')
    certo(r)
  })
}
