// LoL: tipos e contas puras (elo, partidas, resumo). A conversa com a Riot fica em lib/riot.ts.
export type Elo = { fila: 'solo' | 'flex'; tier: string; divisao: string; pdl: number; vitorias: number; derrotas: number }
export type Maestria = { campeao: number; nivel: number; pontos: number }
export type Partida = { id: string; quando: number; segundos: number; fila: number; campeao: number; rota: string; venceu: boolean; refeita: boolean; k: number; d: number; a: number; cs: number; visao: number; abatesTime: number }
export type Campeoes = Record<string, { id: string; nome: string }>
export type DadosLol = { nome: string; tag: string; nivel: number; icone: number; elos: Elo[]; maestrias: Maestria[]; partidas: Partida[]; versao: string; campeoes: Campeoes; parcial?: boolean }
export type PontoElo = { dia: string; solo?: number; flex?: number }

const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER']
export const NOME_TIER: Record<string, string> = { IRON: 'Ferro', BRONZE: 'Bronze', SILVER: 'Prata', GOLD: 'Ouro', PLATINUM: 'Platina', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Mestre', GRANDMASTER: 'Grão-Mestre', CHALLENGER: 'Desafiante' }
export const NOME_ROTA: Record<string, string> = { TOP: 'Topo', JUNGLE: 'Selva', MIDDLE: 'Meio', BOTTOM: 'Atirador', UTILITY: 'Suporte' }
const FILAS: Record<number, string> = { 400: 'Normal', 420: 'Solo/Duo', 430: 'Normal', 440: 'Flex', 450: 'ARAM', 480: 'Partida rápida', 490: 'Partida rápida', 700: 'Clash', 720: 'Clash ARAM', 900: 'URF', 1020: 'Um por todos', 1300: 'Nexus Blitz', 1700: 'Arena', 1710: 'Arena', 1900: 'URF', 2400: 'ARAM: Caos' }
export const nomeFila = (n: number) => FILAS[n] ?? (n >= 830 && n <= 890 ? 'Contra bots' : n === 0 ? 'Personalizada' : 'Modo especial')
export const ehRanqueada = (n: number) => n === 420 || n === 440
export const nomeElo = (e: Elo) => `${NOME_TIER[e.tier] ?? e.tier}${TIERS.indexOf(e.tier) >= 7 ? '' : ` ${e.divisao}`}`

/** Elo em pontos corridos, para comparar dias: cada divisão vale 100 PDL; de Mestre para cima só o PDL conta. */
export function pontos(e: Elo) {
  const t = TIERS.indexOf(e.tier)
  if (t < 0) return 0
  return t >= 7 ? 2800 + e.pdl : t * 400 + Math.max(0, ['IV', 'III', 'II', 'I'].indexOf(e.divisao)) * 100 + e.pdl
}

/** "Nome#TAG" limpo, ou null se faltar um pedaço. */
export function lerRiotId(s: string) {
  const m = s.trim().match(/^([^#]{3,16})\s*#\s*([^#\s]{3,5})$/)
  return m ? { nome: m[1].trim(), tag: m[2] } : null
}

type Cru = Record<string, unknown>
const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0
export function lerElos(j: unknown): Elo[] {
  return (Array.isArray(j) ? j as Cru[] : []).flatMap(x => {
    const fila = x.queueType === 'RANKED_SOLO_5x5' ? 'solo' : x.queueType === 'RANKED_FLEX_SR' ? 'flex' : null
    return fila ? [{ fila, tier: String(x.tier ?? ''), divisao: String(x.rank ?? ''), pdl: n(x.leaguePoints), vitorias: n(x.wins), derrotas: n(x.losses) } as Elo] : []
  }).sort((a, b) => a.fila === b.fila ? 0 : a.fila === 'solo' ? -1 : 1)
}

/** Só a parte do jogador; os outros nove não são guardados. */
export function lerPartida(j: unknown, puuid: string): Partida | null {
  const { metadata, info } = (j ?? {}) as { metadata?: Cru; info?: Cru }
  const todos = (Array.isArray(info?.participants) ? info.participants : []) as Cru[]
  const p = todos.find(x => x.puuid === puuid)
  if (!info || !p) return null
  // Partidas antigas (sem gameEndTimestamp) traziam a duração em milissegundos.
  const segundos = info.gameEndTimestamp ? n(info.gameDuration) : Math.round(n(info.gameDuration) / 1000)
  return { id: String(metadata?.matchId ?? ''), quando: n(info.gameStartTimestamp) || n(info.gameCreation), segundos, fila: n(info.queueId), campeao: n(p.championId), rota: String(p.teamPosition ?? ''), venceu: p.win === true, refeita: p.gameEndedInEarlySurrender === true,
    k: n(p.kills), d: n(p.deaths), a: n(p.assists), cs: n(p.totalMinionsKilled) + n(p.neutralMinionsKilled), visao: n(p.visionScore), abatesTime: todos.filter(x => x.teamId === p.teamId).reduce((t, x) => t + n(x.kills), 0) }
}

/** Junta as novas às guardadas, sem repetir, da mais recente para trás. */
export function juntar(novas: Partida[], velhas: Partida[], max = 60) {
  return [...new Map([...velhas, ...novas].map(p => [p.id, p])).values()].sort((a, b) => b.quando - a.quando).slice(0, max)
}

const razao = (k: number, d: number, a: number) => (k + a) / Math.max(1, d)
/** Números de um conjunto de partidas. Refeitas não contam. */
export function resumir(partidas: Partida[]) {
  const ps = partidas.filter(p => !p.refeita), q = ps.length
  const s = (f: (p: Partida) => number) => ps.reduce((t, p) => t + f(p), 0)
  const k = s(p => p.k), d = s(p => p.d), a = s(p => p.a), min = s(p => p.segundos) / 60
  const conta = <K extends string | number>(f: (p: Partida) => K) => { const m = new Map<K, Partida[]>(); for (const p of ps) m.set(f(p), [...(m.get(f(p)) ?? []), p]); return [...m].sort((x, y) => y[1].length - x[1].length) }
  let sequencia = 0
  for (const p of ps) { if (p.venceu !== ps[0].venceu) break; sequencia++ }
  return { jogos: q, vitorias: s(p => p.venceu ? 1 : 0), kda: q ? razao(k, d, a) : 0, k: q ? k / q : 0, d: q ? d / q : 0, a: q ? a / q : 0, csMin: min ? s(p => p.cs) / min : 0, visao: q ? s(p => p.visao) / q : 0, horas: min / 60,
    participacao: s(p => p.abatesTime) ? (k + a) / s(p => p.abatesTime) : 0, sequencia, vencendo: ps[0]?.venceu ?? false,
    campeoes: conta(p => p.campeao).map(([campeao, x]) => ({ campeao, jogos: x.length, vitorias: x.filter(p => p.venceu).length, kda: razao(x.reduce((t, p) => t + p.k, 0), x.reduce((t, p) => t + p.d, 0), x.reduce((t, p) => t + p.a, 0)) })),
    rota: conta(p => p.rota).find(([r]) => NOME_ROTA[r])?.[0] ?? null }
}

/** Um ponto por dia (o último vale), até 400 dias. */
export function anotarElo(h: PontoElo[], dia: string, elos: Elo[]): PontoElo[] {
  if (!elos.length) return h
  return [...h.filter(x => x.dia !== dia), { dia, ...Object.fromEntries(elos.map(e => [e.fila, pontos(e)])) }].sort((a, b) => a.dia.localeCompare(b.dia)).slice(-400)
}
/** Quanto o elo mudou desde o registro mais antigo dos últimos sete dias; null sem com o que comparar. */
export function mudanca7(h: PontoElo[], e: Elo, hoje: string) {
  const desde = new Date(Date.parse(`${hoje}T00:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10)
  const antes = h.find(x => x.dia >= desde && x.dia < hoje && x[e.fila] != null)
  return antes ? pontos(e) - antes[e.fila]! : null
}
