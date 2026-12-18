'use server'
// Estúdio · S6: fitas. O áudio vai do aparelho ao Drive (rota /api/estudio/envio); aqui só os metadados.
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { acharFita, lixeiraDoDrive, renomearNoDrive } from '@/lib/drive'
import { acessoGoogle } from '@/lib/estudio-drive'
import { MAX_BYTES, MAX_SEGUNDOS, mimeLimpo, nomeNoDrive, N_PICOS } from '@/lib/estudio-audio'

const FALTA = 'Falta rodar a migração 0041_estudio_fitas.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudio_fitas|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const idCerto = (v: unknown) => { const id = uuidOuNull(v); if (!id) throw new Error('Fita não encontrada.'); return id }

export type NovaFita = { id: string; titulo: string; mime: string; tamanho: number; duracao: number; picos: number[]; origem: 'nucleus' | 'importada' | 'whats'; musica_id: string | null; criada_em: string }

/** A linha da fita de áudio, antes do áudio chegar ao Drive. Repetir (a fila tenta de novo) não duplica. */
export async function registrarFita(f: NovaFita) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const tamanho = Math.round(Number(f.tamanho)), duracao = Number(f.duracao)
    if (!(tamanho > 0 && tamanho <= MAX_BYTES)) throw new Error('Áudio grande demais (máx. 200 MB).')
    const linha = {
      id: idCerto(f.id), tipo: 'audio', titulo: texto(f.titulo, 120) ?? 'Ideia', mime: mimeLimpo(String(f.mime ?? '')), tamanho,
      duracao: isFinite(duracao) ? Math.min(Math.max(0, duracao), MAX_SEGUNDOS * 4) : null,
      picos: (Array.isArray(f.picos) ? f.picos : []).slice(0, N_PICOS).map(v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)))),
      origem: ['nucleus', 'importada', 'whats'].includes(f.origem) ? f.origem : 'nucleus',
      musica_id: uuidOuNull(f.musica_id),
      criada_em: !isNaN(Date.parse(f.criada_em)) ? new Date(f.criada_em).toISOString() : new Date().toISOString(),
    }
    certo(await supabase.from('estudio_fitas').upsert(linha, { onConflict: 'id', ignoreDuplicates: true }))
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
    const f = certo<{ titulo: string; musica_id: string | null }>(await supabase.from('estudio_fitas').select('titulo, musica_id').eq('id', fid).single())
    if (f.musica_id) return { musica: f.musica_id }
    const m = certo<{ id: string }>(await supabase.from('estudio_musicas').insert({ titulo: f.titulo }).select('id').single())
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
