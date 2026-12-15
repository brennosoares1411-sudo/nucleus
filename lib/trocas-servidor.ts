// Trocas de música no servidor: título e artista pelo oEmbed do YouTube (sem chave) e o token do link secreto.
import { randomBytes } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'
import { lerTituloArtista } from '@/lib/youtube'

export const novoToken = () => randomBytes(18).toString('base64url')

export async function infoDoVideo(id: string): Promise<{ titulo: string; artista: string }> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw new Error()
    const d = await r.json() as { title?: string; author_name?: string }
    return lerTituloArtista(d.title ?? 'Música', d.author_name ?? '')
  } catch { return { titulo: 'Música do YouTube', artista: '' } }
}

/** Dono do link: a pessoa e quem a convidou. Link trocado ou inválido = null. */
export async function amigoDoToken(token: string) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null
  const { data } = await supabaseAdmin().from('musica_amigos').select('id, user_id, nome').eq('token', token).maybeSingle()
  return data as { id: string; user_id: string; nome: string } | null
}

/** Primeiro nome de quem convidou (conta Google), para a página dela. */
export async function nomeDoDono(userId: string) {
  const { data } = await supabaseAdmin().auth.admin.getUserById(userId)
  const m = data.user?.user_metadata as { full_name?: string; name?: string } | undefined
  return (m?.full_name ?? m?.name ?? data.user?.email ?? '').trim().split(/\s+/)[0] || 'seu amigo'
}
