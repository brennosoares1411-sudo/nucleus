// node lib/montar.check.ts
import assert from 'node:assert/strict'
import { agrupar, type Marmita, type Refeicao } from './cardapio.ts'
import { deGrupo, deMarmita, deReceita, deTexto, diaInteiro, jaEstao, juntar, semDia } from './montar.ts'

let n = 0
const nova = (m: Partial<Refeicao> & { data: string; tipo: string }): Refeicao => ({ id: `n${n++}`, nome_extra: null, hora_extra: null, espaco: 'receita', receita_id: null, texto: null, comeu: false, preparo_id: null, ...m })
const A = '2026-12-30', B = '2026-12-31'
const refs = [nova({ data: A, tipo: 'almoco', receita_id: 'x' }), nova({ data: A, tipo: 'almoco', texto: 'Arroz' }), nova({ data: A, tipo: 'jantar', marmita_id: 'm', receita_id: 'f' }), nova({ data: A, tipo: 'jantar', marmita_id: 'm', texto: 'Purê' })]
const g = agrupar(refs), m: Marmita = { id: 'm', data: A, itens: [{ l: 0, t: 'Purê' }, { l: 1, r: 'f' }], n: 2, ajuste: 0, vence: B }

// Copiar não tira nada e não repete o que já está lá.
const almoco = g.filter(x => x.tipo === 'almoco').map(deGrupo)
assert.deepEqual(juntar([{ data: B, tipo: 'almoco', coisas: almoco }], g, [m], nova).por.map(l => l.receita_id ?? l.texto), ['x', 'Arroz'])
assert.equal(juntar([{ data: A, tipo: 'almoco', coisas: almoco }], g, [m], nova).por.length, 0)
assert.equal(juntar([{ data: A, tipo: 'almoco', coisas: [deTexto(' arroz '), deReceita('y'), deReceita('y')] }], g, [m], nova).por.length, 1)
assert.equal(jaEstao(A, 'almoco', almoco, g)?.length, 2); assert.equal(jaEstao(A, 'almoco', [...almoco, deReceita('y')], g), null); assert.equal(jaEstao(B, 'almoco', [], g), null)
// Marmita: só uma ainda sem dia; a seguinte entra como prato comum.
assert.equal(semDia(m, g), 1); assert.equal(deMarmita(m).k, deGrupo(g.find(x => x.marmita)!).k)
const r = juntar([{ data: B, tipo: 'almoco', coisas: [deMarmita(m)] }, { data: B, tipo: 'jantar', coisas: [deMarmita(m)] }], g, [m], nova)
assert.deepEqual(r.por.map(l => l.marmita_id), ['m', 'm', null, null]); assert.equal(r.semConta, true); assert.equal(r.por[0].receita_id, 'f')
// Dia inteiro; delivery não se confunde com um prato de mesmo nome.
assert.deepEqual(diaInteiro(A, B, ['cafe', 'almoco', 'jantar'], g).map(x => [x.tipo, x.coisas.length]), [['almoco', 2], ['jantar', 1]])
assert.notEqual(deTexto('Pizza').k, deTexto('Pizza', 'delivery').k); assert.equal(deTexto('Pizza').k, deTexto('pizza', 'sobra').k)
console.log('montar ok')
