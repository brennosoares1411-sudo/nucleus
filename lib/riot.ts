// API da Riot (LoL). A chave (RIOT_API_KEY) fica só no servidor. Limite da chave pessoal: 20 pedidos por segundo e 100 a cada 2 minutos.
import { juntar, lerElos, lerPartida, type Campeoes, type DadosLol, type Maestria, type Partida } from '@/lib/lol'

export const temRiot = () => Boolean(process.env.RIOT_API_KEY)
class ErroRiot extends Error { constructor(public status: number, m: string) { super(m) } }

async function riot<T>(servidor: string, caminho: string): Promise<T> {
  const r = await fetch(`https://${servidor}.api.riotgames.com${caminho}`, { headers: { 'X-Riot-Token': process.env.RIOT_API_KEY! }, cache: 'no-store', signal: AbortSignal.timeout(12000) })
    .catch(() => { throw new ErroRiot(0, 'A Riot não respondeu. Tente de novo em instantes.') })
  if (r.ok) return r.json() as Promise<T>
  if (r.status === 401 || r.status === 403) throw new ErroRiot(r.status, 'A Riot recusou a chave. A de desenvolvimento vence em 24 horas; troque a RIOT_API_KEY na Vercel.')
  if (r.status === 429) throw new ErroRiot(429, 'A Riot pediu para esperar. Tente de novo em dois minutos.')
  throw new ErroRiot(r.status, `A Riot respondeu com erro ${r.status}.`)
}

const CONTINENTE: Record<string, string> = { br1: 'americas', na1: 'americas', la1: 'americas', la2: 'americas', euw1: 'europe', eun1: 'europe', tr1: 'europe', ru: 'europe', me1: 'europe', kr: 'asia', jp1: 'asia', oc1: 'sea', sg2: 'sea', tw2: 'sea', vn2: 'sea' }

/** Nomes dos campeões e versão das imagens: arquivos públicos da Riot (Data Dragon), sem chave. */
async function campeoes(): Promise<{ versao: string; campeoes: Campeoes }> {
  const pegar = async <T,>(c: string) => { const r = await fetch(`https://ddragon.leagueoflegends.com/${c}`, { next: { revalidate: 43200 }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(`Data Dragon ${r.status}`); return r.json() as Promise<T> }
  const [versao] = await pegar<string[]>('api/versions.json')
  const { data } = await pegar<{ data: Record<string, { id: string; key: string; name: string }> }>(`cdn/${versao}/data/pt_BR/champion.json`)
  return { versao, campeoes: Object.fromEntries(Object.values(data).map(c => [c.key, { id: c.id, nome: c.name }])) }
}

/** Retrato da conta. As partidas já guardadas não são pedidas de novo; se o limite estourar no meio, fica o que chegou. */
export async function retrato(id: { nome: string; tag: string }, antes: Partial<DadosLol>): Promise<DadosLol> {
  if (!temRiot()) throw new Error('Falta a RIOT_API_KEY na Vercel.')
  // O puuid muda conforme a chave usada: sempre vem de novo do Riot ID e não é guardado.
  const conta = await riot<{ puuid: string; gameName?: string; tagLine?: string }>('americas', `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(id.nome)}/${encodeURIComponent(id.tag)}`)
    .catch(e => { throw e instanceof ErroRiot && e.status === 404 ? new Error(`Não achei ${id.nome}#${id.tag}. Confira o Riot ID no cliente do LoL.`) : e })
  const p = conta.puuid
  const regiao = await riot<{ region?: string }>('americas', `/riot/account/v1/region/by-game/lol/by-puuid/${p}`).then(r => r.region?.toLowerCase() ?? 'br1', e => { if (e instanceof ErroRiot && e.status === 404) return 'br1'; throw e })
  const srv = CONTINENTE[regiao] ? regiao : 'br1', cont = CONTINENTE[srv]
  const [inv, elos, maes, ids, dd] = await Promise.all([
    riot<{ profileIconId: number; summonerLevel: number }>(srv, `/lol/summoner/v4/summoners/by-puuid/${p}`)
      .catch(e => { throw e instanceof ErroRiot && e.status === 404 ? new Error('Essa conta da Riot ainda não tem LoL.') : e }),
    riot<unknown>(srv, `/lol/league/v4/entries/by-puuid/${p}`),
    riot<{ championId: number; championLevel: number; championPoints: number }[]>(srv, `/lol/champion-mastery/v4/champion-masteries/by-puuid/${p}/top?count=10`),
    riot<string[]>(cont, `/lol/match/v5/matches/by-puuid/${p}/ids?start=0&count=30`),
    campeoes().catch(() => ({ versao: antes.versao ?? '', campeoes: antes.campeoes ?? {} })),
  ])
  const velhas = antes.partidas ?? [], faltam = ids.filter(x => !velhas.some(v => v.id === x))
  const novas: Partida[] = []
  let parcial = false
  for (let i = 0; i < faltam.length; i += 6) {
    const lote = await Promise.allSettled(faltam.slice(i, i + 6).map(x => riot<unknown>(cont, `/lol/match/v5/matches/${x}`)))
    for (const r of lote) if (r.status === 'fulfilled') { const m = lerPartida(r.value, p); if (m) novas.push(m) } else parcial = true
    if (parcial) break
  }
  const maestrias: Maestria[] = maes.map(m => ({ campeao: m.championId, nivel: m.championLevel, pontos: m.championPoints }))
  return { nome: conta.gameName ?? id.nome, tag: conta.tagLine ?? id.tag, nivel: inv.summonerLevel, icone: inv.profileIconId, elos: lerElos(elos), maestrias, partidas: juntar(novas, velhas), ...dd, parcial }
}
