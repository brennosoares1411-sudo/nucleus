// node lib/teclado-exercicios.check.ts
import assert from 'node:assert/strict'
import { confereEscala, confereInversao, confereLeitura, notaLeitura, perguntaCampo, perguntaEscala, perguntaInversao, respostaInversao } from './teclado-exercicios.ts'

const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length] }
for (let i = 0; i < 50; i++) { const n = notaLeitura('sol', Math.random); assert.ok(n >= 60 && n <= 81 && [0, 2, 4, 5, 7, 9, 11].includes(n % 12)) }
assert.ok(notaLeitura('fa', Math.random) <= 60)
assert.ok(confereLeitura(60, 72)); assert.ok(!confereLeitura(60, 61))

const pc = perguntaCampo(seq(0, 4 / 7 + 0.01, 0.1))
assert.equal(pc.texto, 'Qual é o V de C?'); assert.equal(pc.certo, 'G'); assert.equal(pc.opcoes.length, 7)
const pg = perguntaCampo(seq(0, 5 / 7 + 0.01, 0.9))
assert.equal(pg.certo, 'vi'); assert.match(pg.texto, /Am é qual grau/)

const qi = perguntaInversao(seq(0, 0.9, 0.1, 0.4))  // C maior, 1ª inversão
assert.equal(qi.acorde, 'C'); assert.equal(qi.inv, 1); assert.equal(qi.baixo, 4)
assert.equal(confereInversao(qi, [64, 67]), null)
assert.equal(confereInversao(qi, [64, 67, 72]), true)
assert.equal(confereInversao(qi, [60, 64, 67]), false)
assert.deepEqual(respostaInversao(qi), [64, 67, 72])

const qe = perguntaEscala(seq(0.1, 2 / 12 + 0.01))
assert.equal(qe.nome, 'D maior'); assert.deepEqual(qe.notas.map(n => n % 12), [2, 4, 6, 7, 9, 11, 1, 2])
assert.deepEqual(confereEscala(qe, [62, 64]), { feitas: 2, erro: false, pronta: false })
assert.deepEqual(confereEscala(qe, [62, 65]), { feitas: 1, erro: true, pronta: false })
assert.ok(confereEscala(qe, qe.notas).pronta)
console.log('exercícios ok')
