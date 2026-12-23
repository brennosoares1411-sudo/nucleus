import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lerTestes, pedacos } from './testes.ts'

const f = lerTestes(readFileSync(new URL('../TESTES.md', import.meta.url), 'utf8'))
assert.equal(f[0].fase, 0)
assert.ok(f[0].passos.length >= 10, 'preparação lida')
assert.deepEqual(f.map(x => x.fase).slice(1), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37])
assert.ok(f.every(x => x.passos.length > 0), 'toda fase tem passos')
const f7 = f.find(x => x.fase === 7)!
assert.equal(f7.passos[0].n, 1); assert.equal(f7.passos[0].grupo, 'Antes de testar')
assert.equal(f7.passos.find(p => p.n === 7)!.grupo, 'Leva (a): Filmes e séries')
assert.equal(f.find(x => x.fase === 8)!.passos.length >= 7, true)
const p = pedacos('Veja **isto** em themoviedb.org e https://a.com/x, use `HEVY_API_KEY`.')
assert.deepEqual(p.map(x => x.t), ['txt', 'neg', 'txt', 'link', 'txt', 'link', 'txt', 'cod', 'txt'])
assert.equal(p[3].href, 'https://themoviedb.org'); assert.equal(p[5].href, 'https://a.com/x')
console.log('testes.check ok', f.map(x => `${x.fase}:${x.passos.length}`).join(' '))
