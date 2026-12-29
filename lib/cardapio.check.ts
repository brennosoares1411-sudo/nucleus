// node lib/cardapio.check.ts
import assert from 'node:assert/strict'
import { agrupar, comido, livres, partesEmOrdem, pedidos, restam, somarCompras, type Marmita, type Refeicao } from './cardapio.ts'

const r = (id: string, data: string, tipo: string, m: Partial<Refeicao> = {}): Refeicao => ({ id, data, tipo, nome_extra: null, hora_extra: null, espaco: 'receita', receita_id: null, texto: null, comeu: false, preparo_id: null, criado_em: id, ...m })
const hoje = '2026-12-29', agora = 11 * 60
const refs = [
  r('1', '2026-12-28', 'almoco', { marmita_id: 'm', receita_id: 'f' }), r('2', '2026-12-28', 'almoco', { marmita_id: 'm', texto: 'Arroz' }),
  r('3', '2026-12-29', 'almoco', { marmita_id: 'm', receita_id: 'f' }), r('4', '2026-12-28', 'jantar', { marmita_id: 'm', receita_id: 'f', nao_comi: true }),
  r('5', '2026-12-30', 'almoco', { receita_id: 's' }), r('6', '2026-12-31', 'jantar', { receita_id: 's' }), r('7', '2026-12-29', 'cafe', { texto: 'Pão' }),
]
const g = agrupar(refs), foi = (x: (typeof g)[number]) => comido(x, hoje, agora)
assert.equal(g.length, 6) // as duas partes da marmita viram um prato
assert.deepEqual(g.filter(foi).map(x => x.linhas[0].id), ['1', '7']) // ontem e o café de hoje; "não comi" não conta
const m: Marmita = { id: 'm', data: '2026-12-27', itens: [{ l: 0, t: 'Arroz' }, { l: 1, r: 'f' }], n: 4, ajuste: 0, vence: '2026-12-31' }
assert.equal(restam(m, g, foi), 3)
assert.equal(restam({ ...m, ajuste: -5 }, g, foi), 0)
assert.deepEqual(partesEmOrdem(m.itens).map(x => x.l), [1, 0])

const ocup = new Set(g.map(x => `${x.data}|${x.tipo}`))
assert.deepEqual(livres(hoje, 3, (d, t) => ocup.has(`${d}|${t}`)), [{ data: '2026-12-29', tipo: 'jantar' }, { data: '2026-12-30', tipo: 'jantar' }, { data: '2026-12-31', tipo: 'almoco' }])

const receitas = [
  { id: 'f', nome: 'Frango', porcoes: 2, ingredientes: [{ nome: 'Peito de frango', q: 500, un: 'g' }, { nome: 'tomates', q: 1, un: 'un' }] },
  { id: 's', nome: 'Sopa', porcoes: 4, ingredientes: [{ nome: 'Tomate', q: 3, un: 'un' }, { nome: 'peito de frango', q: 1, un: 'kg' }, { nome: 'sal', q: null, un: '' }] },
]
// Marmita já começada não volta às compras; a sopa planejada duas vezes cabe em uma receita de 4 porções.
const a = pedidos(g, receitas, [m], foi)
assert.deepEqual(a.pedidos.map(x => [x.nome, x.fator]), [['Sopa', 1]])
// Marmita nova: 4 porções de uma receita de 2 = 2 vezes.
const nova = pedidos(agrupar([r('8', '2026-12-30', 'jantar', { marmita_id: 'm', receita_id: 'f' }), refs[4]]), receitas, [m], foi)
assert.deepEqual(nova.soltos, ['Arroz'])
assert.deepEqual(somarCompras(nova.pedidos).map(x => [x.chave, x.qtd, x.de.length]), [['peito de frango', '2 kg', 2], ['sal', '', 1], ['tomate', '5', 2]])
console.log('cardapio ok')
