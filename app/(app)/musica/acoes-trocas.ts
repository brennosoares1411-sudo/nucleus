'use server'
// Suas ações nas Trocas de música (com login, RLS). Avisar a pessoa usa o servidor (as inscrições dela não são suas).
import { enviarAvisoAmigo } from '@/lib/avisos'
import { ok, tentar, texto, usuario } from '@/lib/mundo-banco'
import { infoDoVideo, nomeDoDono, novoToken } from '@/lib/trocas-servidor'
import { idNoTexto } from '@/lib/youtube'
import { MAX_COMENTARIO, REACOES, reacaoValida } from '@/lib/trocas'

export async function criarPessoaTroca(nome: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const n = texto(nome, 60)
    if (!n) throw new Error('Escreva o nome da pessoa.')
    ok(await supabase.from('musica_amigos').insert({ nome: n, token: novoToken() }))
  })
}

/** Link novo: o antigo para de funcionar na hora (ela precisa abrir o novo). */
export async function trocarLinkTroca(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('musica_amigos').update({ token: novoToken() }).eq('id', id)) })
}

export async function renomearPessoaTroca(id: string, nome: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const n = texto(nome, 60)
    if (!n) throw new Error('Escreva o nome.')
    ok(await supabase.from('musica_amigos').update({ nome: n }).eq('id', id))
  })
}

export async function apagarPessoaTroca(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('musica_amigos').delete().eq('id', id)) })
}

export async function enviarParaPessoa(amigoId: string, link: string, mensagem: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const id = idNoTexto(String(link ?? '').slice(0, 500))
    if (!id) throw new Error('Cole um link do YouTube Music.')
    const info = await infoDoVideo(id)
    const msg = texto(mensagem, 500)
    ok(await supabase.from('musica_recs').insert({ amigo_id: amigoId, de_mim: true, video_id: id, titulo: info.titulo, artista: info.artista || null, mensagem: msg }))
    const { data: a } = await supabase.from('musica_amigos').select('token').eq('id', amigoId).single()
    if (a) await enviarAvisoAmigo(amigoId, { titulo: `🎵 ${await nomeDoDono(userId)} te mandou uma música`, corpo: `${info.titulo}${info.artista ? ` · ${info.artista}` : ''}${msg ? `\n“${msg}”` : ''}`, url: `/r/${a.token}`, tag: `troca-${id}` })
  })
}

async function recebida(recId: string) {
  const { supabase, userId } = await usuario()
  const rec = ok<{ id: string; amigo_id: string; de_mim: boolean; titulo: string }>(await supabase.from('musica_recs').select('id, amigo_id, de_mim, titulo').eq('id', recId).single())
  return { supabase, userId, rec }
}

export async function reagirTroca(recId: string, reacao: string | null) {
  return tentar(async () => {
    const { supabase, userId, rec } = await recebida(recId)
    if (rec.de_mim) throw new Error('Só dá para reagir ao que recebeu.')
    const r = reacaoValida(reacao)
    ok(await supabase.from('musica_recs').update({ reacao: r, ouvida_em: new Date().toISOString() }).eq('id', rec.id))
    const { data: a } = await supabase.from('musica_amigos').select('token').eq('id', rec.amigo_id).single()
    if (r && a) await enviarAvisoAmigo(rec.amigo_id, { titulo: `🎵 ${await nomeDoDono(userId)} reagiu ${REACOES[r][0]}`, corpo: rec.titulo, url: `/r/${a.token}`, tag: `reacao-${rec.id}` })
  })
}

export async function ouviTroca(recId: string) {
  return tentar(async () => {
    const { supabase, rec } = await recebida(recId)
    if (!rec.de_mim) ok(await supabase.from('musica_recs').update({ ouvida_em: new Date().toISOString() }).eq('id', rec.id).is('ouvida_em', null))
  })
}

export async function apagarTroca(recId: string) {
  return tentar(async () => {
    const { supabase, rec } = await recebida(recId)
    if (!rec.de_mim) throw new Error('Só dá para apagar o que você mandou.')
    ok(await supabase.from('musica_recs').delete().eq('id', rec.id))
  })
}

/** Chat de cada música: você comenta em qualquer uma (mandada ou recebida). */
export async function comentarTroca(recId: string, textoComentario: string) {
  return tentar(async () => {
    const { supabase, userId, rec } = await recebida(recId)
    const t = texto(textoComentario, MAX_COMENTARIO)
    if (!t) throw new Error('Escreva alguma coisa.')
    ok(await supabase.from('musica_rec_comentarios').insert({ amigo_id: rec.amigo_id, rec_id: rec.id, de_mim: true, texto: t }))
    // Comentar é sinal de que você está vendo a conversa: o que ela escreveu antes fica lido.
    ok(await supabase.from('musica_rec_comentarios').update({ lido_em: new Date().toISOString() }).eq('rec_id', rec.id).eq('de_mim', false).is('lido_em', null))
    const { data: a } = await supabase.from('musica_amigos').select('token').eq('id', rec.amigo_id).single()
    if (a) await enviarAvisoAmigo(rec.amigo_id, { titulo: `💬 ${await nomeDoDono(userId)} comentou em ${rec.titulo}`, corpo: t, url: `/r/${a.token}#c-${rec.id}`, tag: `chat-${rec.id}` })
  })
}

/** Abriu a conversa da música: o que ela escreveu ali passa a lido. */
export async function lerComentariosTroca(recId: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('musica_rec_comentarios').update({ lido_em: new Date().toISOString() }).eq('rec_id', recId).eq('de_mim', false).is('lido_em', null))
  })
}

export async function apagarComentarioTroca(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const c = ok<{ de_mim: boolean }>(await supabase.from('musica_rec_comentarios').select('de_mim').eq('id', id).single())
    if (!c.de_mim) throw new Error('Só dá para apagar o que você escreveu.')
    ok(await supabase.from('musica_rec_comentarios').delete().eq('id', id))
  })
}
