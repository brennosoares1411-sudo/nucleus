// node lib/jogos.check.ts
import assert from 'node:assert/strict'
import { canal, consultaBusca, imgIgdb, lerJogos } from './jogos.ts'

const j = lerJogos([
  { id: 1942, name: 'The Witcher 3: Wild Hunt', first_release_date: 1431993600, cover: { image_id: 'co1wyy' }, artworks: [{ image_id: 'ar5x' }], screenshots: [{ image_id: 'sc9' }],
    genres: [{ name: 'RPG' }, { name: 'Adventure' }], platforms: [{ abbreviation: 'PC' }, { abbreviation: 'PS4' }], summary: 'Geralt...',
    involved_companies: [{ developer: false, company: { name: 'Bandai' } }, { developer: true, company: { name: 'CD Projekt RED' } }] },
  { id: 2, name: 'Sem nada' }, { name: 'sem id' }, { id: 3, name: '  ' },
])
assert.equal(j.length, 2)
assert.deepEqual([j[0].ano, j[0].capa, j[0].fundo, j[0].estudio, j[0].generos], [2015, 'co1wyy', 'ar5x', 'CD Projekt RED', ['RPG', 'Adventure']])
assert.deepEqual([j[1].ano, j[1].capa, j[1].fundo, j[1].generos, j[1].estudio], [null, null, null, [], null])
assert.equal(lerJogos([{ id: 5, name: 'X', screenshots: [{ image_id: 'sc1' }] }])[0].fundo, 'sc1')
assert.deepEqual(lerJogos({ erro: 1 }), [])

assert.ok(consultaBusca('zelda "x" \\').startsWith('search "zelda  x"'))
assert.equal(imgIgdb('co1wyy'), 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg')
assert.equal(imgIgdb('../x'), null); assert.equal(imgIgdb(null), null)

assert.equal(canal(0, -1, 5), 4); assert.equal(canal(4, 1, 5), 0); assert.equal(canal(2, 7, 5), 4); assert.equal(canal(0, 1, 0), 0)
console.log('jogos.check ok')
