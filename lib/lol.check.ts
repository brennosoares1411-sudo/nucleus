// node lib/lol.check.ts
import assert from 'node:assert/strict'
import { anotarElo, juntar, lerElos, lerPartida, lerRiotId, mudanca7, nomeElo, pontos, resumir, type Partida } from './lol.ts'

assert.deepEqual(lerRiotId(' Faker BR # BR1 '), { nome: 'Faker BR', tag: 'BR1' })
for (const x of ['Faker', '#BR1', 'Nome#', 'a#b#c', 'Nome#LONGA1']) assert.equal(lerRiotId(x), null)

const elos = lerElos([{ queueType: 'RANKED_FLEX_SR', tier: 'MASTER', rank: 'I', leaguePoints: 30, wins: 1, losses: 2 }, { queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 45, wins: 10, losses: 8 }, { queueType: 'CHERRY' }])
assert.deepEqual(elos.map(e => e.fila), ['solo', 'flex'])
assert.equal(nomeElo(elos[0]), 'Ouro II'); assert.equal(nomeElo(elos[1]), 'Mestre')
assert.equal(pontos(elos[0]), 1445); assert.equal(pontos(elos[1]), 2830)
assert.equal(pontos({ ...elos[0], tier: 'DIAMOND', divisao: 'I', pdl: 100 }), 2800)
assert.deepEqual(lerElos({ status: 1 }), [])

const cru = { metadata: { matchId: 'BR1_1' }, info: { gameStartTimestamp: 5000, gameEndTimestamp: 9000, gameDuration: 1800, queueId: 420, participants: [
  { puuid: 'eu', teamId: 100, championId: 103, teamPosition: 'MIDDLE', win: true, kills: 5, deaths: 0, assists: 5, totalMinionsKilled: 170, neutralMinionsKilled: 10, visionScore: 20 },
  { puuid: 'x', teamId: 100, kills: 10 }, { puuid: 'y', teamId: 200, kills: 99 }] } }
const p = lerPartida(cru, 'eu')!
assert.equal(p.abatesTime, 15); assert.equal(p.cs, 180); assert.equal(p.segundos, 1800)
assert.equal(lerPartida(cru, 'outro'), null); assert.equal(lerPartida(null, 'eu'), null)

const o = (id: string, quando: number, m: Partial<Partida> = {}): Partida => ({ ...p, id, quando, ...m })
const r = resumir([o('3', 3), o('2', 2, { refeita: true, venceu: false }), o('1', 1, { venceu: false, campeao: 1, k: 0, d: 5, a: 0 })])
assert.equal(r.jogos, 2); assert.equal(r.vitorias, 1); assert.equal(r.sequencia, 1); assert.equal(r.csMin, 6); assert.equal(r.kda, 2); assert.equal(r.rota, 'MIDDLE')
assert.equal(resumir([]).kda, 0)
assert.deepEqual(juntar([o('b', 2), o('c', 3)], [o('b', 2), o('a', 1)], 2).map(x => x.id), ['c', 'b'])

const h = anotarElo(anotarElo([], '2026-12-20', [{ ...elos[0], pdl: 5 }]), '2026-12-23', elos)
assert.equal(h.length, 2); assert.equal(anotarElo(h, '2026-12-23', elos).length, 2)
assert.equal(mudanca7(h, elos[0], '2026-12-23'), 40); assert.equal(mudanca7(h, elos[0], '2027-01-20'), null)
console.log('lol: ok')
