import assert from 'node:assert/strict'
import { caminhoDoUsuario, caminhoPdf, CORES, dentro, ehCor, emOrdemDeLeitura, juntar, paginaValida, rectsValidos } from './estudos-grifos.ts'

// cores
assert.deepEqual([...CORES], ['amarelo', 'verde', 'azul', 'rosa'])
assert.ok(ehCor('verde'))
assert.ok(!ehCor('roxo'))
assert.ok(!ehCor(undefined))

// juntar: dois pedaços da mesma linha viram um; outra linha fica separada
const j = juntar([[0.1, 0.2, 0.1, 0.02], [0.2, 0.2005, 0.15, 0.02], [0.1, 0.3, 0.2, 0.02]])
assert.equal(j.length, 2)
assert.equal(j[0][0], 0.1)
assert.ok(Math.abs(j[0][2] - 0.25) < 1e-9)
// pedaços distantes na mesma linha não se juntam
assert.equal(juntar([[0.1, 0.2, 0.05, 0.02], [0.5, 0.2, 0.05, 0.02]]).length, 2)
// não altera a entrada
const ent = [[0.1, 0.2, 0.1, 0.02], [0.2, 0.2, 0.1, 0.02]]
juntar(ent)
assert.deepEqual(ent[0], [0.1, 0.2, 0.1, 0.02])

// dentro
assert.ok(dentro({ rects: [[0.1, 0.1, 0.2, 0.1]] }, 0.15, 0.15))
assert.ok(!dentro({ rects: [[0.1, 0.1, 0.2, 0.1]] }, 0.5, 0.15))

// rects: fração da página, corta o que passa da borda, joga fora lixo e vazio
assert.deepEqual(rectsValidos([[0.5, 0.5, 0.8, 0.1]]), [[0.5, 0.5, 0.5, 0.1]])
assert.deepEqual(rectsValidos([[-0.2, 0.1, 0.3, 0.1]]), [[0, 0.1, 0.3, 0.1]])
assert.equal(rectsValidos([[0.1, 0.1, 0, 0.1]]), null)
assert.equal(rectsValidos([['a', 1, 1, 1], [1, 2, 3]]), null)
assert.equal(rectsValidos('x'), null)
assert.equal(rectsValidos(Array.from({ length: 300 }, () => [0.1, 0.1, 0.1, 0.1]))!.length, 200)
assert.deepEqual(rectsValidos([[0.123456789, 0.1, 0.1, 0.1]])![0][0], 0.1235)

// página
assert.equal(paginaValida(3, 10), 3)
assert.equal(paginaValida(11, 10), null)
assert.equal(paginaValida(0), null)
assert.equal(paginaValida(2.5), null)
assert.equal(paginaValida(7), 7)

// ordem de leitura
const o = emOrdemDeLeitura([{ id: 'c', pagina: 2, rects: [[0, 0.1, 1, 1]] }, { id: 'b', pagina: 1, rects: [[0, 0.5, 1, 1]] }, { id: 'a', pagina: 1, rects: [[0, 0.2, 1, 1]] }])
assert.deepEqual(o.map(x => x.id), ['a', 'b', 'c'])

// caminho do PDF: só na pasta do próprio usuário
const u = '11111111-2222-3333-4444-555555555555', id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
assert.equal(caminhoPdf(u, id), `${u}/${id}.pdf`)
assert.ok(caminhoDoUsuario(caminhoPdf(u, id), u))
assert.ok(!caminhoDoUsuario(caminhoPdf('99999999-2222-3333-4444-555555555555', id), u))
assert.ok(!caminhoDoUsuario(`${u}/../x.pdf`, u))
assert.ok(!caminhoDoUsuario(`${u}/${id}.exe`, u))

console.log('estudos-grifos: ok')
