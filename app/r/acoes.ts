'use server'
// Ações da página da pessoa (link secreto, sem login). Tudo confere o token e usa o service role só nas linhas dela.
import { revalidatePath } from 'next/cache'
import { supabaseAdmin } from '@/lib/supabase/server'
import { EMOJI, enviarAviso } from '@/lib/avisos'
import { amigoDoToken, infoDoVideo } from '@/lib/trocas-servidor'
import { idNoTexto } from '@/lib/youtube'
import { MAX_COMENTARIO, REACOES, reacaoValida } from '@/lib/trocas'

type R = { erro?: string }
async function com(token: string, f: (a: { id: string; user_id: string; nome: string }) => Promise<void>): Promise<R> {
  try {
    const a = await amigoDoToken(token)
    if (!a) return { erro: 'Este link não vale mais. Peça um novo.' }
    await f(a)
    return {}
  } catch (e) { return { erro: (e as Error).message } } finally { revalidatePath(`/r/${token}`) }
}

/** Prévia do link colado (capa, título, artista). Pública: só lê o oEmbed do YouTube. */
export async function previaDoLink(texto: string) {
  const id = idNoTexto(String(texto ?? '').slice(0, 500))
  if (!id) return { erro: 'Cole um link do YouTube Music (Compartilhar › Copiar link).' }
  return { id, ...await infoDoVideo(id) }
}

export async function enviarDaPessoa(token: string, link: string, mensagem: string) {
  return com(token, async a => {
    const id = idNoTexto(String(link ?? '').slice(0, 500))
    if (!id) throw new Error('Cole um link do YouTube Music.')
    const admin = supabaseAdmin()
    const { count } = await admin.from('musica_recs').select('id', { count: 'exact', head: true }).eq('amigo_id', a.id).eq('de_mim', false).gte('criado_em', new Date(Date.now() - 3600e3).toISOString())
    if ((count ?? 0) >= 30) throw new Error('Muitas músicas em uma hora. Espera um pouquinho.')
    const info = await infoDoVideo(id)
    const msg = String(mensagem ?? '').trim().slice(0, 500) || null
    const { error } = await admin.from('musica_recs').insert({ user_id: a.user_id, amigo_id: a.id, de_mim: false, video_id: id, titulo: info.titulo, artista: info.artista || null, mensagem: msg })
    if (error) throw new Error('Não consegui guardar. Tente de novo.')
    await enviarAviso(a.user_id, { titulo: `${EMOJI.musica} ${a.nome} te mandou uma música`, corpo: `${info.titulo}${info.artista ? ` · ${info.artista}` : ''}${msg ? `\n“${msg}”` : ''}`, url: '/musica?aba=trocas', tag: `troca-${id}` })
  })
}

async function daPessoa(amigoId: string, recId: string) {
  const { data } = await supabaseAdmin().from('musica_recs').select('id, user_id, de_mim, titulo').eq('id', recId).eq('amigo_id', amigoId).maybeSingle()
  if (!data) throw new Error('Essa música não está mais aqui.')
  return data as { id: string; user_id: string; de_mim: boolean; titulo: string }
}

export async function reagirPessoa(token: string, recId: string, reacao: string | null) {
  return com(token, async a => {
    const rec = await daPessoa(a.id, recId)
    if (!rec.de_mim) throw new Error('Só dá para reagir ao que recebeu.')
    const r = reacaoValida(reacao)
    await supabaseAdmin().from('musica_recs').update({ reacao: r, ouvida_em: new Date().toISOString() }).eq('id', rec.id)
    if (r) await enviarAviso(rec.user_id, { titulo: `${EMOJI.musica} ${a.nome} reagiu ${REACOES[r][0]}`, corpo: rec.titulo, url: '/musica?aba=trocas', tag: `reacao-${rec.id}` })
  })
}

export async function ouviuPessoa(token: string, recId: string) {
  return com(token, async a => {
    const rec = await daPessoa(a.id, recId)
    if (rec.de_mim) await supabaseAdmin().from('musica_recs').update({ ouvida_em: new Date().toISOString() }).eq('id', rec.id).is('ouvida_em', null)
  })
}

export async function apagarDaPessoa(token: string, recId: string) {
  return com(token, async a => {
    const rec = await daPessoa(a.id, recId)
    if (rec.de_mim) throw new Error('Só dá para apagar o que você mandou.')
    await supabaseAdmin().from('musica_recs').delete().eq('id', rec.id)
  })
}

/** Chat de cada música, do lado dela. Comenta em qualquer música da troca dela. */
export async function comentarPessoa(token: string, recId: string, texto: string) {
  return com(token, async a => {
    const rec = await daPessoa(a.id, recId)
    const t = String(texto ?? '').trim().slice(0, MAX_COMENTARIO)
    if (!t) throw new Error('Escreva alguma coisa.')
    const admin = supabaseAdmin()
    const { count } = await admin.from('musica_rec_comentarios').select('id', { count: 'exact', head: true }).eq('amigo_id', a.id).eq('de_mim', false).gte('criado_em', new Date(Date.now() - 3600e3).toISOString())
    if ((count ?? 0) >= 120) throw new Error('Muitos comentários em uma hora. Espera um pouquinho.')
    const { error } = await admin.from('musica_rec_comentarios').insert({ user_id: rec.user_id, amigo_id: a.id, rec_id: rec.id, de_mim: false, texto: t })
    if (error) throw new Error('Não consegui guardar. Tente de novo.')
    await admin.from('musica_rec_comentarios').update({ lido_em: new Date().toISOString() }).eq('rec_id', rec.id).eq('de_mim', true).is('lido_em', null)
    await enviarAviso(rec.user_id, { titulo: `💬 ${a.nome} comentou em ${rec.titulo}`, corpo: t, url: '/musica?aba=trocas', tag: `chat-${rec.id}` })
  })
}

export async function lerComentariosPessoa(token: string, recId: string) {
  return com(token, async a => {
    await supabaseAdmin().from('musica_rec_comentarios').update({ lido_em: new Date().toISOString() }).eq('amigo_id', a.id).eq('rec_id', recId).eq('de_mim', true).is('lido_em', null)
  })
}

export async function apagarComentarioPessoa(token: string, id: string) {
  return com(token, async a => {
    const admin = supabaseAdmin()
    const { data } = await admin.from('musica_rec_comentarios').select('id, de_mim').eq('id', id).eq('amigo_id', a.id).maybeSingle()
    if (!data) throw new Error('Esse comentário não está mais aqui.')
    if (data.de_mim) throw new Error('Só dá para apagar o que você escreveu.')
    await admin.from('musica_rec_comentarios').delete().eq('id', id)
  })
}

export async function inscreverPessoa(token: string, s: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }) {
  return com(token, async a => {
    if (!s?.endpoint || !s.keys?.p256dh || !s.keys.auth || !/^https:\/\//.test(s.endpoint)) throw new Error('Inscrição inválida.')
    const { error } = await supabaseAdmin().from('musica_amigo_push').upsert({ endpoint: s.endpoint, amigo_id: a.id, p256dh: s.keys.p256dh, auth: s.keys.auth })
    if (error) throw new Error('Não consegui ligar as notificações.')
  })
}
