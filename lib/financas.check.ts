// Rodar: node lib/financas.check.ts
import assert from 'node:assert'
import {
  salarioPrevisto, mesFinanceiro, limitesDoMes, vencimentoDaCompra, periodoDaFatura, parcelar, lerParcela, idParcela,
  chaveRegra, categorizar, categoriaAuto, podeIrAoGemini, interpretarGasto, somarMeses,
} from './financas.ts'
import { lerOFX, lerCSV, lerArquivo, lerValor, lerData, decodificar } from './importar.ts'

// Salário: 5º dia útil, sábado conta, domingo e feriado nacional não.
assert.equal(salarioPrevisto('2026-12'), '2026-12-05') // ter 1, qua 2, qui 3, sex 4, sáb 5
assert.equal(salarioPrevisto('2026-11'), '2026-11-07') // dom 1 e Finados (seg 2) não contam: 3,4,5,6,7
assert.equal(salarioPrevisto('2027-01'), '2027-01-07') // 1º é feriado: sáb 2, seg 4, 5, 6, 7
assert.equal(salarioPrevisto('2027-03'), '2027-03-05') // Sexta Santa de 2027 é 26/03, não atrapalha
assert.equal(salarioPrevisto('2026-04'), '2026-04-07') // Sexta Santa 3/4 e domingo 5/4 não contam: 1, 2, 4, 6, 7
assert.equal(somarMeses('2026-12', 1), '2027-01')
assert.equal(somarMeses('2027-01', -2), '2026-11')

// Mês financeiro começa no salário; confirmação do usuário vence a previsão.
const conf = { '2026-12': '2026-12-04' } // caiu um dia antes do previsto
assert.equal(mesFinanceiro('2026-12-04', conf), '2026-12')
assert.equal(mesFinanceiro('2026-12-04', {}), '2026-11') // sem confirmar, 4/12 ainda é novembro
assert.equal(mesFinanceiro('2026-12-16', {}), '2026-12')
assert.equal(mesFinanceiro('2027-01-06', {}), '2026-12') // janeiro começa em 7/01
assert.equal(mesFinanceiro('2027-01-07', {}), '2027-01')
assert.deepEqual(limitesDoMes('2026-12', {}), { inicio: '2026-12-05', fim: '2027-01-06' })

// Fatura: Nubank fecha dia 7, vence dia 14. Compra no dia do fechamento já vai para a próxima.
assert.equal(vencimentoDaCompra('2026-12-06', 7, 14), '2026-12-14')
assert.equal(vencimentoDaCompra('2026-12-07', 7, 14), '2027-01-14')
assert.equal(vencimentoDaCompra('2026-12-20', 7, 14), '2027-01-14')
assert.equal(vencimentoDaCompra('2026-12-20', 7, 14, 3), '2027-03-14') // 3ª parcela
assert.equal(vencimentoDaCompra('2026-11-30', 25, 5), '2027-01-05') // fecha 25, vence 5 do mês seguinte
assert.equal(vencimentoDaCompra('2026-11-10', 25, 5), '2026-12-05')
assert.equal(vencimentoDaCompra('2027-01-20', 7, 31), '2027-02-28') // vencimento ajustado ao fim do mês
assert.deepEqual(periodoDaFatura('2027-01-14', 7, 14), { de: '2026-12-07', ate: '2027-01-06' })
assert.deepEqual(periodoDaFatura('2026-12-05', 25, 5), { de: '2026-10-25', ate: '2026-11-24' })

// Parcelas: centavos fecham com o total; diferença na 1ª.
assert.deepEqual(parcelar(100, 3), [33.34, 33.33, 33.33])
assert.deepEqual(parcelar(389.7, 3), [129.9, 129.9, 129.9])
assert.equal(parcelar(4800, 10).reduce((s, x) => s + x, 0), 4800)
assert.deepEqual(lerParcela('AMAZON MKTPLC - Parcela 2/3'), { parcela: 2, de: 3, nome: 'AMAZON MKTPLC' })
assert.deepEqual(lerParcela('Latam Air Parc 01/04'), { parcela: 1, de: 4, nome: 'Latam Air' })
assert.equal(lerParcela('UBER *TRIP'), null)
assert.equal(lerParcela('Loja 5/3'), null)
assert.equal(idParcela('AMAZON MKTPLC', -129.9, 2, 3), idParcela('Amazon Mktplc', 129.9, 2, 3)) // CSV e manual batem

// Regras
assert.equal(chaveRegra('MP *MERCADOLIVRE'), 'MERCADOLIVRE')
assert.equal(chaveRegra('UBER *TRIP'), 'UBER')
assert.equal(chaveRegra('PAO DE ACUCAR 1290'), 'PAO DE ACUCAR')
assert.equal(chaveRegra('Drogasil 2207'), 'DROGASIL')
assert.equal(chaveRegra('PAG*CafeDoPonto'), 'CAFEDOPONTO')
assert.equal(chaveRegra('Café do Ponto'), 'CAFE DO PONTO')
const regras = [{ trecho: 'UBER', categoria_id: 'transporte' }, { trecho: 'UBER EATS', categoria_id: 'comer' }, { trecho: 'PAO DE ACUCAR', categoria_id: 'mercado' }]
assert.equal(categorizar('UBER *TRIP', regras), 'transporte')
assert.equal(categorizar('Uber Eats Pedido', regras), 'comer') // a mais específica vence
assert.equal(categorizar('Pão de Açúcar 1290', regras), 'mercado') // acento não atrapalha
assert.equal(categorizar('Padaria Real', regras), null)
const cats = [{ id: 'merc', nome: 'Mercado', pai_id: null }, { id: 'gas', nome: 'Gás', pai_id: 'mor' }, { id: 'farm', nome: 'Farmácia', pai_id: 'sau' }]
assert.equal(categoriaAuto('Mercado', regras, cats), 'merc')
assert.equal(categoriaAuto('farmacia da esquina', regras, cats), 'farm')
assert.equal(categoriaAuto('Gasolina', regras, cats), null) // "gás" não pega "gasolina"
assert.equal(categoriaAuto('Uber', regras, cats), 'transporte') // regra vem antes
assert.equal(podeIrAoGemini('MP *MERCADOLIVRE'), true)
assert.equal(podeIrAoGemini('PIX ENVIADO JOSE A SILVA'), false)
assert.equal(podeIrAoGemini('TED SALARIO ACME'), false)

// Lançamento em texto
const contas = [
  { id: 'nu-cartao', nome: 'Nubank', banco: 'nubank', tipo: 'cartao' },
  { id: 'nu-conta', nome: 'Conta Nubank', banco: 'nubank', tipo: 'corrente' },
  { id: 'brad', nome: 'Bradesco', banco: 'bradesco', tipo: 'corrente', principal: true },
  { id: 'vr', nome: 'VR', banco: 'vr', tipo: 'vr' },
]
const QUA = new Date('2026-12-16T15:00:00Z') // quarta 16/12, 12h em SP
const g = (t: string) => interpretarGasto(t, contas, QUA)
assert.deepEqual(g('mercado 87,50 nubank ontem'), { descricao: 'Mercado', valor: 87.5, parcelas: 1, entrada: false, data: '2026-12-15', conta_id: 'nu-cartao' })
assert.deepEqual(g('notebook 4.800 10x'), { descricao: 'Notebook', valor: 4800, parcelas: 10, entrada: false, data: '2026-12-16', conta_id: 'nu-cartao' })
assert.equal(g('almoço 32 vr').conta_id, 'vr')
assert.equal(g('almoço 32 vr').descricao, 'Almoço')
assert.deepEqual(g('recebi 71 pix marina'), { descricao: 'Marina', valor: 71, parcelas: 1, entrada: true, data: '2026-12-16', conta_id: 'brad' })
assert.equal(g('recebi 50 nubank').conta_id, 'nu-conta') // entrada no Nubank vai para a conta, não para o cartão
assert.equal(g('padaria 18.50 bradesco').valor, 18.5)
assert.equal(g('farmácia 12 10/12').data, '2026-12-10')
assert.equal(g('presente 25/12').data, '2025-12-25') // data futura sem ano = ano passado
assert.equal(g('uber 23').conta_id, null) // sem conta: o diálogo pede
assert.equal(g('').valor, null)
// Importação
assert.equal(lerValor('1.234,56'), 1234.56)
assert.equal(lerValor('-87,50'), -87.5)
assert.equal(lerValor('1234.56'), 1234.56)
assert.equal(lerData('16/12/2026'), '2026-12-16')
assert.equal(lerData('20261216120000[-3:BRT]'), '2026-12-16')
assert.equal(decodificar(new Uint8Array([0x50, 0xc3, 0xa3, 0x6f])), 'Pão') // UTF-8
assert.equal(decodificar(new Uint8Array([0x50, 0xe3, 0x6f])), 'Pão') // Windows-1252
const sgml = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261215100000[-3:BRT]<TRNAMT>-87.50<FITID>A1<MEMO>PAO DE ACUCAR 1290
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261215<TRNAMT>-10.00<FITID>A2<NAME>CAFE
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261215<TRNAMT>-10.00<FITID>A2<NAME>CAFE
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
const o = lerOFX(sgml)
assert.deepEqual(o.map(x => [x.data, x.valor, x.externo_id, x.descricao]), [
  ['2026-12-15', -87.5, 'ofx:A1', 'PAO DE ACUCAR 1290'], ['2026-12-15', -10, 'ofx:A2', 'CAFE'], ['2026-12-15', -10, 'ofx:A2#2', 'CAFE']])
const xml = '<?xml version="1.0"?><OFX><STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261205</DTPOSTED><TRNAMT>5200.00</TRNAMT><FITID>X9</FITID><MEMO>TED SALARIO</MEMO></STMTTRN></OFX>'
assert.deepEqual(lerArquivo('extrato.ofx', xml).map(x => [x.valor, x.externo_id, x.descricao]), [[5200, 'ofx:X9', 'TED SALARIO']])
const nuCartao = 'date,title,amount\n2026-12-10,Uber *Trip,23.90\n2026-12-01,Amazon - Parcela 2/3,129.90\n2026-12-02,Pagamento recebido,-1500.00\n2026-12-10,Uber *Trip,23.90\n'
const nc = lerCSV(nuCartao)
assert.deepEqual(nc.map(x => x.valor), [-23.9, -129.9, 1500, -23.9])
assert.notEqual(nc[0].externo_id, nc[3].externo_id) // duas corridas iguais no mesmo dia
assert.equal(nc[1].externo_id, idParcela('Amazon', -129.9, 2, 3))
assert.deepEqual([nc[1].parcela, nc[1].parcelas], [2, 3])
assert.deepEqual(lerCSV(nuCartao).map(x => x.externo_id), nc.map(x => x.externo_id)) // reimportar = mesmos ids
const nuConta = '﻿Data,Valor,Identificador,Descrição\n05/12/2026,5200.00,abc-1,"Transferência recebida - ACME, LTDA"\n06/12/2026,-71.00,abc-2,Pix enviado\n'
assert.deepEqual(lerCSV(nuConta).map(x => [x.data, x.valor, x.externo_id, x.descricao]), [
  ['2026-12-05', 5200, 'csv:abc-1', 'Transferência recebida - ACME, LTDA'], ['2026-12-06', -71, 'csv:abc-2', 'Pix enviado']])
assert.equal(lerCSV('Data;Histórico;Valor\n10/12/2026;FARMACIA;-1.234,56\n')[0].valor, -1234.56)
assert.throws(() => lerCSV('a,b\n1,2'))
console.log('financas ok')
