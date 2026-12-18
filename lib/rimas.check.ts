// node lib/rimas.check.ts
import assert from 'node:assert/strict'
import { arquivoDaToante, esquema, parecePortugues, rimamPerfeito, rimamToante, terminacao } from './rimas.ts'

const par = (a: string, b: string) => assert.ok(rimamPerfeito(a, b), `${a}/${b}: ${JSON.stringify([terminacao(a), terminacao(b)])}`)
const nao = (a: string, b: string) => assert.ok(!rimamPerfeito(a, b), `${a}/${b} não deveria rimar: ${JSON.stringify([terminacao(a), terminacao(b)])}`)
par('canção', 'estação'); par('coração', 'mão'); par('dia', 'poesia'); par('avenida', 'saída'); par('amor', 'flor')
par('papel', 'céu'); par('você', 'porquê'); par('também', 'ninguém'); par('casa', 'asa'); par('lugar', 'mar')
par('cidade', 'saudade'); par('noite', 'açoite'); par('canto', 'tanto'); par('paz', 'faz'); par('quando', 'cantando')
par('beijo', 'desejo'); par('peixe', 'deixe')
nao('canção', 'canto'); nao('amor', 'amar'); nao('avenida', 'vida' + 's')
assert.equal(terminacao('canção')!.perfeita, 'a~o')
assert.equal(terminacao('avenida')!.perfeita, 'ida')
assert.equal(terminacao('verde')!.perfeita, 'erdi')
assert.equal(terminacao('')!, null)
// toantes: mesmas vogais, consoantes diferentes
assert.ok(rimamToante('avenida', 'rima')); assert.ok(rimamToante('amor', 'sol')); assert.ok(rimamToante('canto', 'campo'))
assert.ok(!rimamToante('vida', 'mundo'))
assert.equal(arquivoDaToante('a~'), 'aN')
// esquema
const e = esquema(['A cidade apaga a luz devagar', 'E eu fico aqui tentando lembrar', '', 'O que a gente disse antes de ir', 'Volta pra casa que é tarde demais', 'Fica comigo e não vai'])
assert.deepEqual(e.map(x => x?.letra ?? null), ['A', 'A', null, 'B', 'C', 'C'])
assert.equal(e[0]!.tipo, 'perfeita'); assert.equal(e[3]!.tipo, null); assert.equal(e[4]!.tipo, 'toante')
assert.deepEqual(esquema(['vida', 'mundo', 'saída', 'fundo']).map(x => x!.letra).join(''), 'ABAB')
assert.deepEqual(esquema(['[Am]vida', 'rima']).map(x => x!.tipo), ['toante', 'toante'])
// lista do dicionário
for (const p of ['canção', 'avenida', 'saudade', 'amor', 'hífen', 'chorar']) assert.ok(parecePortugues(p), p)
for (const p of ['aabb', 'facebook', 'aanbod', 'agytur', 'a-z', 'x', 'strength', 'michael', 'steven', 'green']) assert.ok(!parecePortugues(p), p)
console.log('rimas: ok')
