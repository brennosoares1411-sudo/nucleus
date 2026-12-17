import assert from 'node:assert/strict'
import { artistaPrincipal, desafios, intensidade, jeitoDoCarimbo, nomePais, paisDaCozinha, paisDoMusicBrainz, paisesDoTmdb, paisesQueFaltam, porPais, type Carimbo } from './passaporte.ts'
import { PAISES } from './paises.ts'

assert.equal(paisDaCozinha('Restaurante Japonês Kenzo'), 'JP'); assert.equal(paisDaCozinha('Temaki da Vila'), 'JP')
assert.equal(paisDaCozinha('Cantina Italiana'), 'IT'); assert.equal(paisDaCozinha('comida mexicana tacos'), 'MX')
assert.equal(paisDaCozinha('Esfiha do Habib'), 'LB'); assert.equal(paisDaCozinha('Feijão tropeiro mineiro'), 'BR')
assert.equal(paisDaCozinha('Hamburgueria'), null); assert.equal(paisDaCozinha('Bolo de cenoura'), null)
assert.equal(paisDaCozinha('pho vietnamita'), 'VN'); assert.equal(paisDaCozinha('Alemão'), 'DE')

assert.deepEqual(paisesDoTmdb({ origin_country: ['KR'], production_countries: [{ iso_3166_1: 'US' }] }), ['KR'])
assert.deepEqual(paisesDoTmdb({ production_countries: [{ iso_3166_1: 'FR' }, { iso_3166_1: 'BE' }] }), ['FR'])
assert.deepEqual(paisesDoTmdb({ origin_country: ['US', 'GB', 'CA'] }), ['US', 'GB'])
assert.equal(paisDoMusicBrainz({ artists: [{ score: 100, country: 'BR' }] }), 'BR')
assert.equal(paisDoMusicBrainz({ artists: [{ score: 95, area: { 'iso-3166-1-codes': ['IS'] } }] }), 'IS')
assert.equal(paisDoMusicBrainz({ artists: [{ score: 60, country: 'US' }] }), null); assert.equal(paisDoMusicBrainz({ artists: [{ score: 100, country: 'XW' }] }), null)
assert.equal(artistaPrincipal('Anitta feat. Pedro Sampaio'), 'Anitta'); assert.equal(artistaPrincipal('Caetano Veloso, Gilberto Gil'), 'Caetano Veloso')

const c = (pais: string, origem: Carimbo['origem'], dia: number, ignorado = false): Carimbo => ({ id: `${pais}${origem}${dia}`, pais, origem, ref_id: null, titulo: 'x', auto: true, ignorado, criado_em: `2026-12-${String(dia).padStart(2, '0')}T00:00:00Z` })
const ps = porPais([c('JP', 'filme', 3), c('JP', 'album', 1), c('JP', 'lugar', 2), c('BR', 'album', 5), c('KR', 'serie', 4, true), c('NG', 'livro', 6), c('FR', 'filme', 7)])
assert.deepEqual(ps.map(p => p.iso), ['JP', 'BR', 'NG', 'FR'])
assert.equal(ps[0].total, 3); assert.deepEqual(ps[0].origens, { filme: 1, album: 1, lugar: 1 }); assert.equal(ps[0].nome, 'Japão'); assert.equal(ps[0].continente, 'Ásia')
assert.equal(nomePais('BR'), 'Brasil'); assert.equal(nomePais('ZZ'), 'ZZ')
const d = desafios(ps)
assert.deepEqual(d.find(x => x.id === 'telas-continentes'), { id: 'telas-continentes', nome: 'Um filme ou série de cada continente', feito: 2, meta: 6, falta: 'América do Sul' })
assert.equal(d.find(x => x.id === 'continentes')?.feito, 4); assert.equal(d.find(x => x.id === 'tudo')?.feito, 1); assert.equal(d.find(x => x.id === 'musica-10')?.feito, 2)
assert.deepEqual([0, 1, 2, 3, 9, 10].map(intensidade), [0, 1, 2, 2, 3, 4])
const f = paisesQueFaltam(ps, 3); assert.equal(f.length, 3); assert.ok(!f.includes('JP')); assert.ok(['América do Norte', 'Oceania'].includes(PAISES.find(p => p[0] === f[0])![2]))
assert.deepEqual(jeitoDoCarimbo('BR'), jeitoDoCarimbo('BR')); assert.equal(jeitoDoCarimbo('BR').tinta, '#1f8a4c')
assert.equal(new Set(PAISES.map(p => p[0])).size, PAISES.length)
console.log('passaporte ok')
