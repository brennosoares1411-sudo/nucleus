// Rodar: node lib/casa.check.ts
import assert from 'node:assert'
import { corredorSugerido, frescor, interpretarItens, juntarPratos, lugarSugerido, passoQtd, validadeSugerida } from './casa.ts'
import { baixa, casar, converter, daPraFazer, diasDoLote, escalar, fmtQtd, lerIngrediente, timerDoTexto, type ItemEstoque } from './receitas.ts'

// Botões − e + da quantidade na lista do mercado.
assert.equal(passoQtd('', 1), '2')
assert.equal(passoQtd('2 L', 1), '3 L')
assert.equal(passoQtd('1,5 kg', 1), '2,5 kg')
assert.equal(passoQtd('500 g', -1), '400 g')
assert.equal(passoQtd('1', -1), null) // não zera: para isso existe a lixeira
assert.equal(passoQtd('a gosto', 1), null)
assert.equal(passoQtd('500 g + 2 un', 1), null)

// Frescor: prazo conta da última vez feita.
const hoje = '2026-12-09'
assert.deepEqual(frescor(7, '2026-12-09', hoje), { estado: 'emdia', resta: 7, vence: '2026-12-16', cheio: 1, texto: 'em 7 dias' })
assert.equal(frescor(7, '2026-12-03', hoje).estado, 'quase') // falta 1 dia (20% de 7 ≈ 1)
assert.equal(frescor(7, '2026-12-03', hoje).texto, 'vence amanhã')
assert.equal(frescor(7, '2026-12-02', hoje).texto, 'vence hoje')
assert.equal(frescor(7, '2026-11-30', hoje).estado, 'atrasada')
assert.equal(frescor(7, '2026-11-30', hoje).texto, 'atrasada 2 dias')
assert.equal(frescor(30, '2026-11-12', hoje).estado, 'quase') // faltam 3 ≤ 6
assert.equal(frescor(30, '2026-11-20', hoje).estado, 'emdia') // faltam 11 > 6
assert.equal(frescor(30, '2026-11-01', hoje).estado, 'atrasada')
assert.equal(frescor(14, null, hoje).estado, 'atrasada') // nunca feita
// "Feita hoje" recomeça o prazo a partir de hoje.
assert.equal(frescor(14, hoje, hoje).vence, '2026-12-23')

// Mercado: texto em itens, corredor pelo nome e memória.
assert.deepEqual(interpretarItens('2 leite, banana, 500g carne moída'), [
  { nome: 'Leite', quantidade: '2' }, { nome: 'Banana', quantidade: null }, { nome: 'Carne moída', quantidade: '500 g' }])
assert.deepEqual(interpretarItens('sabão em pó e detergente').map(i => i.nome), ['Sabão em pó', 'Detergente'])
assert.equal(corredorSugerido('Leite'), 'Frios e laticínios')
assert.equal(corredorSugerido('Cebolinha'), 'Hortifrúti')
assert.equal(corredorSugerido('Saco de lixo'), 'Limpeza')
assert.equal(corredorSugerido('Arroz'), 'Mercearia')
assert.equal(corredorSugerido('Arroz', { arroz: 'Congelados' }), 'Congelados') // o que o usuário corrigiu vence

// Validade sugerida (o usuário confirma).
assert.equal(validadeSugerida('Peito de frango', 'geladeira', hoje), '2026-12-11')
assert.equal(validadeSugerida('Peito de frango', 'congelador', hoje), '2027-04-08')
assert.equal(validadeSugerida('Leite', 'geladeira', hoje), '2026-12-16')
assert.equal(validadeSugerida('Detergente', 'armario', hoje), null)
assert.equal(validadeSugerida('Strogonoff', 'geladeira', hoje, true), '2026-12-12') // lote: 3 dias
assert.equal(validadeSugerida('Arroz', 'armario', hoje), '2027-06-07')
assert.equal(lugarSugerido('Iogurte natural'), 'geladeira')
assert.equal(lugarSugerido('Macarrão'), 'armario')

// Ingredientes em texto e porções recalculadas.
assert.deepEqual(lerIngrediente('2 xíc. de farinha de trigo'), { q: 2, un: 'xíc.', nome: 'farinha de trigo' })
assert.deepEqual(lerIngrediente('600 g de peito de frango'), { q: 600, un: 'g', nome: 'peito de frango' })
assert.deepEqual(lerIngrediente('1/2 cebola'), { q: .5, un: 'un', nome: 'cebola' })
assert.deepEqual(lerIngrediente('1 ½ xícara de leite'), { q: 1.5, un: 'xícara', nome: 'leite' })
assert.deepEqual(lerIngrediente('Sal a gosto'), { q: null, un: '', nome: 'Sal a gosto' })
assert.equal(fmtQtd(escalar({ nome: 'frango', q: 600, un: 'g' }, 6 / 4).q, 'g'), '900 g')
assert.equal(fmtQtd(escalar({ nome: 'ovo', q: 3, un: 'un' }, 1 / 4).q, 'un'), '0,75 un')
assert.equal(fmtQtd(escalar({ nome: 'sal', q: null, un: '' }, 2).q), '')

// Baixa do estoque ao cozinhar.
assert.equal(converter(1.5, 'kg', 'g'), 1500)
assert.equal(converter(200, 'ml', 'l'), .2)
assert.equal(converter(2, 'dentes', 'cabeça'), null)
const est: ItemEstoque[] = [
  { id: 'f', nome: 'Frango', quantidade: 1, unidade: 'kg', validade: '2026-12-10', estado: 'ok' },
  { id: 'c', nome: 'Cebola', quantidade: 3, unidade: 'un', validade: null, estado: 'ok' },
  { id: 'a', nome: 'Alho', quantidade: 1, unidade: 'cabeça', validade: null, estado: 'ok' },
  { id: 'z', nome: 'Azeite', quantidade: 0, unidade: 'ml', validade: null, estado: 'acabou' },
  { id: 'cr', nome: 'Creme de leite', quantidade: 1, unidade: 'cx', validade: '2026-12-30', estado: 'ok' },
]
assert.equal(casar('Peito de frango', est)?.id, 'f')
assert.equal(casar('Leite', est), undefined) // "Leite" não é "Creme de leite"
assert.equal(casar('Cebolas', est)?.id, 'c') // plural
assert.equal(casar('Sal', [{ nome: 'Salsinha' }]), undefined)
assert.equal(casar('Frango', [{ nome: 'Frango congelado' }])?.nome, 'Frango congelado')
const b = baixa([{ nome: 'Peito de frango', q: 600, un: 'g' }, { nome: 'Cebola', q: 1, un: 'un' }, { nome: 'Alho', q: 2, un: 'dentes' }, { nome: 'Azeite', q: 2, un: 'col. sopa' }, { nome: 'Creme de leite', q: 1, un: 'cx' }], 1, est)
assert.deepEqual(b.map(x => [x.item?.id, x.fica, x.marcado]), [['f', .4, true], ['c', 2, true], ['a', null, false], [undefined, null, false], ['cr', 0, true]])
const b2 = baixa([{ nome: 'Peito de frango', q: 600, un: 'g' }], 2, est) // dobrou a receita: usa 1,2 kg de 1 kg
assert.equal(b2[0].fica, 0)

// O que dá para fazer (sem IA): mais ingredientes em casa primeiro; empate desfeito por quem usa o que vence.
const recs = [
  { id: 'r1', ingredientes: [{ nome: 'Ovos', q: 2, un: 'un' }, { nome: 'Queijo', q: 50, un: 'g' }] },
  { id: 'r2', ingredientes: [{ nome: 'Frango', q: 500, un: 'g' }, { nome: 'Cebola', q: 1, un: 'un' }] },
  { id: 'r3', ingredientes: [{ nome: 'Cebola', q: 1, un: 'un' }, { nome: 'Alho', q: 2, un: 'dentes' }] },
]
const d = daPraFazer(recs, est, hoje)
assert.deepEqual(d.map(x => x.receita.id), ['r2', 'r3', 'r1']) // r2 e r3 têm tudo; r2 usa o frango que vence amanhã
assert.equal(d[0].usa[0].id, 'f')
assert.equal(d[2].tem, 0)

// Lote: 4 porções, comi 1, as 3 sobras vão para os próximos almoços livres.
const ocupados = new Set(['2026-12-11|almoco'])
assert.deepEqual(diasDoLote('2026-12-09', 3, 'almoco', ocupados), ['2026-12-10', '2026-12-12', '2026-12-13'])
assert.deepEqual(diasDoLote('2026-12-09', 2, 'jantar', ocupados), ['2026-12-10', '2026-12-11'])

// Timer citado no passo.
assert.equal(timerDoTexto('Asse por 40 minutos a 180 °C'), 40)
assert.equal(timerDoTexto('Cozinhe por 1 hora'), 60)
assert.equal(timerDoTexto('Pressão por 1h30'), 90)
assert.equal(timerDoTexto('Doure de 5 a 7 min'), 5)
assert.equal(timerDoTexto('Misture bem'), null)

console.log('casa.check: tudo certo')

// Adaptar: proporção a partir de um ingrediente.
{
  const { fatorPorIngrediente, fmtPorcoes } = await import('./receitas.ts')
  assert.equal(fatorPorIngrediente({ nome: 'frango', q: 500, un: 'g' }, 300, 'g'), .6)
  assert.equal(fatorPorIngrediente({ nome: 'frango', q: 500, un: 'g' }, 1, 'kg'), 2)
  assert.equal(fatorPorIngrediente({ nome: 'ovos', q: 3, un: 'un' }, 2, ''), 2 / 3)
  assert.equal(fatorPorIngrediente({ nome: 'leite', q: 1, un: 'xícara' }, 300, 'g'), null)
  assert.equal(fatorPorIngrediente({ nome: 'sal a gosto', q: null, un: '' }, 1, ''), null)
  assert.equal(fmtPorcoes(2.5), '2,5'); assert.equal(fmtPorcoes(3), '3')

  // "O que eu faço hoje?": vencendo sobe e vira o motivo; o que não cabe no tempo livre desce.
  const { tresCartas } = await import('./receitas.ts')
  const est = (nome: string, validade: string | null = null) => ({ id: nome, nome, quantidade: 1, unidade: 'un', validade, estado: 'ok' })
  const rs = [
    { id: 'a', nome: 'Frango assado', tempo: 90, ingredientes: [{ nome: 'frango', q: 1, un: 'un' }, { nome: 'batata', q: 2, un: 'un' }] },
    { id: 'b', nome: 'Omelete', tempo: 10, ingredientes: [{ nome: 'ovos', q: 2, un: 'un' }] },
    { id: 'c', nome: 'Sopa de legumes', tempo: 30, ingredientes: [{ nome: 'cenoura', q: 1, un: 'un' }, { nome: 'batata', q: 1, un: 'un' }] },
    { id: 'd', nome: 'Bolo', tempo: 50, ingredientes: [{ nome: 'farinha', q: 1, un: 'un' }] },
  ]
  const e = [est('frango', '2026-12-18'), est('batata'), est('ovos'), est('cenoura')]
  const c1 = tresCartas(rs, e, '2026-12-17')
  assert.equal(c1[0].receita.id, 'a'); assert.equal(c1[0].motivo, 'usa frango que vence amanhã')
  assert.ok(!c1.some(c => c.receita.id === 'd'))
  const c2 = tresCartas(rs, e, '2026-12-17', { livre: { min: 40, antes: 'Reunião' }, clima: { max: 17, min: 12, chuva: 80 } })
  assert.notEqual(c2[0].receita.id, 'a')
  assert.ok(c2.find(c => c.receita.id === 'b')!.motivo.includes('antes de Reunião'))
  assert.ok(c2.length <= 3)
}

// Vários pratos na mesma refeição viram um grupo; extras e outros dias não se misturam.
assert.deepEqual(juntarPratos([{ id: 1, data: 'a', tipo: 'almoco' }, { id: 2, data: 'a', tipo: 'extra' }, { id: 3, data: 'a', tipo: 'almoco' }, { id: 4, data: 'b', tipo: 'almoco' }, { id: 5, data: 'a', tipo: 'extra' }]).map(l => l.map(x => x.id)), [[1, 3], [2], [4], [5]])
