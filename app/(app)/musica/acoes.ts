'use server'
// Música: Spotify (principal) e YouTube Music (pouco usado). Álbuns para ouvir, com nota; músicas avulsas; abrir no serviço. Sem podcasts.
import { hojeSP } from '@/lib/linguagem'
import { supabaseAdmin } from '@/lib/supabase/server'
import { albunsSalvos, buscarMusica, buscarSp, podeTocar, renovarSpotify, temPlaylists, temSpotify, type AlbumSp, type FaixaSp } from '@/lib/spotify'
import type { ItemSp } from '@/lib/spotify-itens'
import { ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const ESTADOS = ['ouvir', 'ouvindo', 'ouvi']
const nota = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5 ? Math.round(n) : null

export async function procurarMusica(q: string) {
  return tentar<{ albuns: AlbumSp[]; faixas: FaixaSp[] }>(async () => {
    await usuario()
    if (!temSpotify()) throw new Error('Falta ligar o Spotify no servidor (SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET). Cadastre à mão enquanto isso.')
    return q.trim().length < 2 ? { albuns: [], faixas: [] } : buscarMusica(q.trim().slice(0, 80))
  })
}

export async function buscarNoSpotify(q: string, tipos: ItemSp['tipo'][], offset: number) {
  // Sem tentar(): uma busca não muda dados, então não deve revalidar o layout a cada página.
  type R = Awaited<ReturnType<typeof buscarSp>>
  try {
    await usuario()
    if (!temSpotify()) throw new Error('A busca do Spotify ainda não está ligada no servidor.')
    const validos = tipos.filter(t => ['album', 'track', 'artist', 'playlist'].includes(t))
    if (q.trim().length < 2 || !validos.length) return { albuns: [], faixas: [], artistas: [], playlists: [], mais: false } as R
    return await buscarSp(q.trim().slice(0, 100), validos, Math.max(0, Math.min(990, Math.floor(offset) || 0)))
  } catch (e) { return { erro: (e as Error).message } as Partial<R> & { erro?: string } }
}

export async function adicionarAlbum(a: { spotify_id: string | null; titulo: string; artista: string; ano: number | null; capa: string | null; link: string | null; servico: 'spotify' | 'ytmusic'; estado: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const titulo = texto(a.titulo, 200)
    if (!titulo) throw new Error('Escreva o nome do álbum.')
    if (a.spotify_id) { const { data: ja } = await supabase.from('albuns').select('id').eq('spotify_id', a.spotify_id).maybeSingle(); if (ja) throw new Error('Esse álbum já está na lista.') }
    ok(await supabase.from('albuns').insert({ spotify_id: a.spotify_id, titulo, artista: texto(a.artista, 200) ?? '', ano: a.ano, capa: a.capa, link: texto(a.link, 500), servico: a.servico === 'ytmusic' ? 'ytmusic' : 'spotify', estado: ESTADOS.includes(a.estado) ? a.estado : 'ouvir', ouvido_em: a.estado === 'ouvi' || a.estado === 'ouvindo' ? hojeSP().data : null }))
  })
}
export async function adicionarFaixa(f: { spotify_id: string | null; titulo: string; artista: string; capa: string | null; link: string | null; servico: 'spotify' | 'ytmusic' }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const titulo = texto(f.titulo, 200)
    if (!titulo) throw new Error('Escreva o nome da música.')
    if (f.spotify_id) { const { data: ja } = await supabase.from('faixas').select('id').eq('spotify_id', f.spotify_id).maybeSingle(); if (ja) throw new Error('Essa música já está na lista.') }
    ok(await supabase.from('faixas').insert({ spotify_id: f.spotify_id, titulo, artista: texto(f.artista, 200) ?? '', capa: f.capa, link: texto(f.link, 500), servico: f.servico === 'ytmusic' ? 'ytmusic' : 'spotify' }))
  })
}
export async function alterarAlbum(id: string, m: { estado?: string; nota?: number | null; indicou_id?: string | null; indicado_para?: string[] }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (m.estado !== undefined) { if (!ESTADOS.includes(m.estado)) throw new Error('Estado desconhecido.'); linha.estado = m.estado; if (m.estado !== 'ouvir') linha.ouvido_em = hojeSP().data }
    if (m.nota !== undefined) linha.nota = nota(m.nota)
    if (m.indicou_id !== undefined) linha.indicou_id = uuidOuNull(m.indicou_id)
    if (m.indicado_para !== undefined) linha.indicado_para = m.indicado_para.filter(x => uuidOuNull(x))
    ok(await supabase.from('albuns').update(linha).eq('id', id))
  })
}
export async function apagarMusica(tabela: 'albuns' | 'faixas', id: string) {
  return tentar(async () => {
    if (tabela !== 'albuns' && tabela !== 'faixas') throw new Error('Não dá para apagar isso.')
    const { supabase } = await usuario()
    ok(await supabase.from(tabela).delete().eq('id', id))
  })
}

/** Álbuns salvos na sua biblioteca do Spotify que ainda não estão no app. */
export async function lerBiblioteca() {
  return tentar<{ albuns: AlbumSp[] }>(async () => {
    const { supabase, userId } = await usuario()
    const { data: integ } = await supabaseAdmin().from('integracoes').select('spotify_refresh_token').eq('user_id', userId).maybeSingle()
    if (!integ?.spotify_refresh_token) throw new Error('Conecte o Spotify primeiro.')
    const [salvos, { data: ja }] = await Promise.all([albunsSalvos(integ.spotify_refresh_token), supabase.from('albuns').select('spotify_id').not('spotify_id', 'is', null)])
    const tenho = new Set((ja ?? []).map(a => a.spotify_id))
    return { albuns: salvos.filter(a => !tenho.has(a.spotify_id)) }
  })
}
export async function importarBiblioteca(albuns: AlbumSp[], estado: string) {
  return tentar<{ novos: number }>(async () => {
    const { supabase } = await usuario()
    const linhas = albuns.slice(0, 300).map(a => ({ spotify_id: a.spotify_id, titulo: a.titulo.slice(0, 200), artista: a.artista.slice(0, 200), ano: a.ano, capa: a.capa, link: a.link, servico: 'spotify', estado: ESTADOS.includes(estado) ? estado : 'ouvi' }))
    const r = ok<{ id: string }[]>(await supabase.from('albuns').upsert(linhas, { onConflict: 'user_id,spotify_id', ignoreDuplicates: true }).select('id'))
    return { novos: r.length }
  })
}

/**
 * Acesso curto (1 h) para o player do Spotify no navegador (Web Playback SDK). Não revalida a página (é chamado a cada hora).
 * Se a conexão antiga não tem permissão de tocar, pede para conectar de novo.
 */
export async function tokenDoPlayer(): Promise<{ erro?: string; reconectar?: boolean; acesso?: string; expira?: number; playlists?: boolean }> {
  try {
    const { userId } = await usuario()
    const admin = supabaseAdmin()
    const { data: integ } = await admin.from('integracoes').select('spotify_refresh_token').eq('user_id', userId).maybeSingle()
    if (!integ?.spotify_refresh_token) return { erro: 'Conecte o Spotify para tocar aqui.', reconectar: true }
    const j = await renovarSpotify(integ.spotify_refresh_token)
    if (j.refresh_token && j.refresh_token !== integ.spotify_refresh_token) await admin.from('integracoes').update({ spotify_refresh_token: j.refresh_token }).eq('user_id', userId)
    if (!podeTocar(j.scope)) return { erro: 'A conexão com o Spotify é antiga (só lia a biblioteca). Conecte de novo para tocar aqui.', reconectar: true }
    return { acesso: j.access_token, expira: Date.now() + ((j.expires_in ?? 3600) - 120) * 1000, playlists: temPlaylists(j.scope) }
  } catch (e) { return { erro: (e as Error).message, reconectar: (e as { codigo?: string }).codigo === 'invalid_grant' } }
}
