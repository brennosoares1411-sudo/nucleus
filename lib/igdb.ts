// IGDB (jogos), pela conta de desenvolvedor da Twitch. Segredos só no servidor: TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET.
// Acesso do app (client credentials, ~60 dias), guardado na memória do servidor. Limite do IGDB: 4 pedidos por segundo.
import { consultaBusca, lerJogos, type JogoIgdb } from '@/lib/jogos'

export const temIgdb = () => Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET)
let acesso: { t: string; ate: number } | null = null

async function token(novo = false) {
  if (!temIgdb()) throw new Error('Faltam TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET no servidor. Veja TESTES.md, Fase 17.')
  if (!novo && acesso && acesso.ate > Date.now()) return acesso.t
  const r = await fetch(`https://id.twitch.tv/oauth2/token?${new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID!, client_secret: process.env.TWITCH_CLIENT_SECRET!, grant_type: 'client_credentials' })}`, { method: 'POST', cache: 'no-store' })
  const j = await r.json().catch(() => ({})) as { access_token?: string; expires_in?: number; message?: string }
  if (!r.ok || !j.access_token) throw new Error(`A Twitch recusou as chaves (${j.message ?? r.status}). Confira TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET.`)
  acesso = { t: j.access_token, ate: Date.now() + ((j.expires_in ?? 3600) - 300) * 1000 }
  return acesso.t
}

async function igdb(caminho: string, corpo: string, tentou = false): Promise<unknown> {
  const r = await fetch(`https://api.igdb.com/v4/${caminho}`, { method: 'POST', headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID!, Authorization: `Bearer ${await token(tentou)}`, Accept: 'application/json', 'Content-Type': 'text/plain' }, body: corpo, cache: 'no-store' })
  if (r.status === 401 && !tentou) return igdb(caminho, corpo, true) // acesso venceu: pede outro uma vez
  if (r.status === 429) throw new Error('O IGDB pediu para esperar um pouco; tente de novo em instantes.')
  if (!r.ok) throw new Error(`IGDB respondeu ${r.status}.`)
  return r.json()
}

export async function buscarJogos(q: string, pagina = 1): Promise<JogoIgdb[]> { return lerJogos(await igdb('games', consultaBusca(q, (pagina - 1) * 20))) }

/** Pedido cru ao IGDB (sugestões). */
export const igdbPost = (caminho: string, corpo: string) => igdb(caminho, corpo)
