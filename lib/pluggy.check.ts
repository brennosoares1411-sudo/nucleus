import assert from 'node:assert/strict'
import { bancoDe, contaDoPluggy, estadoDoItem, itemValido, linhasDoPluggy } from './pluggy.ts'

assert.equal(itemValido('3c3b6b0a-9d3e-4a1b-8f1e-1234567890ab'), true)
assert.equal(itemValido('abc'), false)
assert.equal(bancoDe('Nubank'), 'nubank')
assert.equal(bancoDe('Conta', 'Banco Bradesco'), 'bradesco')
assert.equal(bancoDe('Itaú'), 'outro')

const cartao = contaDoPluggy({ id: 'a', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Nubank Ultravioleta', balance: 900, creditData: { balanceCloseDate: '2026-12-07', balanceDueDate: '2026-12-14', creditLimit: 5000 } }, 'MeuPluggy', '2026-12-15')
assert.equal(cartao.tipo, 'cartao'); assert.equal(cartao.fecha, 7); assert.equal(cartao.vence, 14); assert.equal(cartao.limite, 5000)
assert.equal('saldo' in cartao, false)
const cc = contaDoPluggy({ id: 'b', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'Conta', marketingName: 'Bradesco', balance: 123.456 }, 'MeuPluggy', '2026-12-15')
assert.deepEqual([cc.tipo, cc.banco, (cc as { saldo: number }).saldo, (cc as { saldo_em: string }).saldo_em], ['corrente', 'bradesco', 123.46, '2026-12-15'])

const ls = linhasDoPluggy([
  { id: '1', date: '2026-12-10T12:00:00.000Z', description: 'Padaria', amount: 12.5, type: 'DEBIT', status: 'POSTED' },
  { id: '2', date: '2026-12-11T12:00:00.000Z', description: 'Pix recebido', amount: 100, type: 'CREDIT' },
  { id: '3', date: '2026-12-12T12:00:00.000Z', description: 'Pendente', amount: 5, type: 'DEBIT', status: 'PENDING' },
  { id: '4', date: '2026-12-12T12:00:00.000Z', description: 'Loja X 2/3', amount: 50, type: 'DEBIT', creditCardMetadata: { installmentNumber: 2, totalInstallments: 3, purchaseDate: '2026-10-20T00:00:00.000Z' } },
])
assert.equal(ls.length, 4)
assert.deepEqual(ls[0], { data: '2026-12-10', descricao: 'Padaria', valor: -12.5, externo_id: 'pluggy:1' })
assert.equal(ls[1].valor, 100)
assert.deepEqual(ls[2], { data: '2026-12-12', descricao: 'Pendente', valor: -5, externo_id: 'pend:3' }) // compra de hoje, ainda não lançada
assert.equal(ls[3].descricao, 'Loja X - Parcela 2/3'); assert.equal(ls[3].data, '2026-10-20'); assert.equal(ls[3].parcela, 2)
assert.match(ls[3].externo_id, /^parc:.*:5000:2\/3$/)

assert.equal(estadoDoItem('UPDATED'), 'ok')
assert.equal(estadoDoItem('LOGIN_ERROR'), 'renovar')
assert.equal(estadoDoItem('OUTDATED', 'USER_AUTHORIZATION_EXPIRED'), 'renovar')
console.log('pluggy ok')

// Dicas de categoria
{
  const { dicaDoPluggy, categoriaPorNome } = await import('./pluggy.ts')
  const base = { id: 'x', date: '2026-12-10', amount: -10, type: 'DEBIT' as const }
  assert.deepEqual(dicaDoPluggy({ ...base, description: 'PIX ENVIADO', paymentData: { payer: { documentNumber: { value: '123.456.789-00' } }, receiver: { documentNumber: { value: '12345678900' } } } }), ['Entre contas'])
  assert.deepEqual(dicaDoPluggy({ ...base, description: 'Pagamento de fatura' }), ['Pagamento de fatura'])
  assert.deepEqual(dicaDoPluggy({ ...base, description: 'Aplicação RDB' }), ['Caixinha'])
  assert.deepEqual(dicaDoPluggy({ ...base, description: 'IFD*ALGO', category: 'Food delivery' }), ['Delivery', 'Comer fora'])
  assert.deepEqual(dicaDoPluggy({ ...base, description: 'Recebido', type: 'CREDIT', operationType: 'FOLHA_PAGAMENTO' }), ['Salário'])
  assert.equal(dicaDoPluggy({ ...base, description: 'PIX ENVIADO Fulano', category: 'Transfer - PIX' }), null)
  assert.equal(categoriaPorNome(['Delivery', 'Comer fora'], [{ id: '1', nome: 'Comer fora' }]), '1')
  assert.equal(categoriaPorNome(['Salario'], [{ id: '2', nome: 'Salário' }]), '2')
}
