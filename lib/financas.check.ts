// Rodar: node lib/financas.check.ts
import assert from 'node:assert'
import {
  salarioPrevisto, mesFinanceiro, limitesDoMes, vencimentoDaCompra, periodoDaFatura, parcelar, lerParcela, idParcela,
  chaveRegra, generica, categorizar, categoriaAuto, podeIrAoGemini, interpretarGasto, somarMeses,
  resumoDoMes, contraMedia, previsaoSaldo, seloOrcamento, saldoAtual, quitarAntes, simular, parcelaPrice, dataQueConta, diaNoMes, recorrenciaDe, vrDoDia,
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
assert.equal(categorizar('CARTAO VISA ELECTRON', [{ trecho: 'CARTAO VISA ELECTRON', categoria_id: 'x' }]), null) // genérica não categoriza
assert.equal(generica('CARTAO VISA ELECTRON'), true)
assert.equal(generica('PIX ENVIADO'), true)
assert.equal(generica('COMPRA NO DEBITO 1234'), true)
assert.equal(generica('PIX ENVIADO MARIA SILVA'), false)
assert.equal(generica('PAGAMENTO RECEBIDO'), false)
assert.equal(generica('PADARIA BELA'), false)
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
// "Quanto posso gastar" (mês de 05/12 a 06/01, hoje 16/12)
const contasR = [{ id: 'brad', tipo: 'corrente' }, { id: 'nu', tipo: 'cartao' }, { id: 'vr', tipo: 'vr' }, { id: 'cx', tipo: 'poupanca' }]
const catsR = [
  { id: 'sal', nome: 'Salário', pai_id: null, grupo: 'entrada' }, { id: 'merc', nome: 'Mercado', pai_id: null, grupo: 'despesa', orcamento: 800 },
  { id: 'feira', nome: 'Feira', pai_id: 'merc', grupo: 'despesa' }, { id: 'mor', nome: 'Moradia', pai_id: null, grupo: 'despesa' },
  { id: 'comp', nome: 'Compras', pai_id: null, grupo: 'despesa' }, { id: 'cxa', nome: 'Caixinha', pai_id: null, grupo: 'movimento' },
  { id: 'fat', nome: 'Pagamento de fatura', pai_id: null, grupo: 'movimento' }, { id: 'reemb', nome: 'Reembolso', pai_id: null, grupo: 'entrada' },
]
const recs = [
  { id: 'r1', nome: 'Salário', tipo: 'renda' as const, valor: 5000, dia: 5, trecho: 'SALARIO', categoria_id: 'sal', ativa: true },
  { id: 'r2', nome: 'Aluguel', tipo: 'fixa' as const, valor: 1500, dia: 10, trecho: 'ALUGUEL', categoria_id: 'mor', ativa: true },
  { id: 'r3', nome: 'Netflix', tipo: 'assinatura' as const, valor: 40, dia: 20, trecho: 'NETFLIX', categoria_id: null, ativa: true },
]
const tx = (conta_id: string, valor: number, descricao: string, categoria_id: string | null, extra = {}) =>
  ({ conta_id, data: '2026-12-10', descricao, valor, categoria_id, fatura: null, parcela: null, parcelas: null, ...extra })
const txsR = [
  tx('brad', 5200, 'TED SALARIO ACME', 'sal'), tx('brad', -1500, 'ALUGUEL DEZ', 'mor'), tx('brad', -300, 'Supermercado', 'merc'),
  tx('nu', -100, 'Feira livre', 'feira'), tx('nu', -400, 'Notebook - Parcela 1/10', 'comp', { parcela: 1, parcelas: 10 }),
  tx('brad', -500, 'Aplicação caixinha', 'cxa'), tx('cx', 500, 'Aplicação caixinha', 'cxa'), tx('brad', -2000, 'Pagamento fatura', 'fat'),
  tx('vr', -32, 'Almoço', 'merc'), tx('brad', 71, 'Pix recebido', null), tx('nu', 20, 'Estorno', 'merc'),
]
const r = resumoDoMes({ txs: txsR, contas: contasR, cats: catsR, recs, hoje: '2026-12-16', inicio: '2026-12-05', fim: '2027-01-06' })
assert.equal(r.renda, 5200) // salário recebido (maior que o previsto); pix sem categoria espera a revisão
assert.equal(r.fixas, 1540) // aluguel pago + Netflix ainda prevista
assert.equal(r.parcelas, 400)
assert.equal(r.guardado, 500)
assert.equal(r.variavel, 380) // 300 + 100 − 20 de estorno; VR e pagamento de fatura fora
assert.equal(r.livre, 5200 - 1540 - 400 - 500 - 380)
assert.equal(Math.round(Object.values(r.variavelPorDia).reduce((s, v) => s + v, 0) * 100), Math.round(r.variavel * 100)) // gasto por dia do Início soma o variável
assert.equal(r.diasRestantes, 22) // 16/12 a 06/01
assert.equal(Math.round(r.porDia * 100) / 100, Math.round((2380 / 22) * 100) / 100)
assert.equal(r.porCat.merc, 380) // Feira soma em Mercado
assert.equal(r.porCat.comp, 400)
assert.deepEqual(r.fixasPendentes.map(x => x.nome), ['Netflix'])
const semSalario = resumoDoMes({ txs: [], contas: contasR, cats: catsR, recs, hoje: '2026-12-05', inicio: '2026-12-05', fim: '2027-01-06' })
assert.equal(semSalario.renda, 5000) // ainda não caiu: vale o previsto
assert.equal(semSalario.livre, 5000 - 1540)
assert.equal(dataQueConta({ data: '2026-12-16', fatura: '2027-01-14' }, 'cartao'), '2027-01-14')
assert.equal(dataQueConta({ data: '2026-12-16', fatura: null }, 'corrente'), '2026-12-16')
assert.equal(recorrenciaDe({ descricao: 'Luz', valor: -130, categoria_id: 'mor' }, [{ ...recs[1], trecho: null, valor: 120 }])?.id, 'r2') // ±15%
assert.equal(recorrenciaDe({ descricao: 'Luz', valor: -200, categoria_id: 'mor' }, [{ ...recs[1], trecho: null, valor: 120 }]), null)
assert.equal(seloOrcamento(300, 800, .3), 'tranquilo')
assert.equal(seloOrcamento(500, 800, .3), 'atencao') // à frente do ritmo
assert.equal(seloOrcamento(650, 800, .9), 'atencao') // 80%
assert.equal(seloOrcamento(900, 800, .9), 'passou')
assert.equal(saldoAtual(1000, '2026-12-10', [{ data: '2026-12-10', valor: -50 }, { data: '2026-12-11', valor: -30 }]), 970)
assert.equal(diaNoMes('2027-02', 31), '2027-02-28')
assert.deepEqual(quitarAntes(1000, 100, 0), { parcelas: 10, economia: 0 })
assert.equal(quitarAntes(1000, 100, 2).parcelas, 12) // com 2% a.m. levam 12 parcelas
assert.equal(quitarAntes(1000, 10, 2).parcelas, Infinity) // parcela não cobre os juros

// Simulador
assert.equal(Math.round(parcelaPrice(1000, 10, 0)), 100)
assert.equal(Math.round(parcelaPrice(1000, 12, 2) * 100) / 100, 94.56)
const base = { renda: 5000, fixas: 1500, variavel: 2500, parcelasExistentes: [400, 400, 0], saldoInicial: 1000, colchao: 500, limite: 6000 }
const s0 = simular({ ...base, blocos: [] })
assert.equal(s0.linhas[0].sobra, 600)
assert.equal(s0.linhas[2].sobra, 1000)
assert.equal(s0.veredito.tipo, 'cabe')
const s1 = simular({ ...base, blocos: [{ tipo: 'compra', nome: 'Notebook', valor: 4800, parcelas: 10, juros: 0, entrada: 0, mes: 0 }] })
assert.equal(s1.linhas[0].sobra, 120)
assert.equal(s1.linhas[0].fatura, 880)
assert.equal(s1.veredito.tipo, 'cabe') // saldo nunca abaixo de 500
const s2 = simular({ ...base, blocos: [{ tipo: 'compra', nome: 'TV', valor: 3000, parcelas: 1, juros: 0, entrada: 0, mes: 1 }] })
assert.deepEqual(s2.veredito, { tipo: 'nao', mes: 1 }) // 1000+600 + (600−3000) < 0
const s3 = simular({ ...base, blocos: [{ tipo: 'compra', nome: 'TV', valor: 1500, parcelas: 1, juros: 0, entrada: 0, mes: 0 }] })
assert.deepEqual(s3.veredito, { tipo: 'aperta', mes: 0 }) // 1000 + 600 − 1500 = 100 < colchão
const s4 = simular({ ...base, blocos: [{ tipo: 'salario', valor: 6000, mes: 2 }, { tipo: 'cancelar', nome: 'Aluguel', valor: 1500, mes: 2 }, { tipo: 'renda_extra', nome: '13º', valor: 2000, mes: 0 }] })
assert.equal(s4.linhas[0].entra, 7000)
assert.equal(s4.linhas[2].sobra, 6000 - 2500)
const s5 = simular({ ...base, blocos: [{ tipo: 'compra', nome: 'Moto', valor: 10000, parcelas: 10, juros: 0, entrada: 2000, mes: 0 }] })
assert.equal(s5.linhas[0].sai, 1500 + 2500 + 400 + 2000) // entrada no mês 0, parcelas a partir do 1
assert.equal(s5.linhas[1].fatura, 400 + 800)
assert.equal(s5.livreLimite![0], 6000 - (400 + 400 + 800 * 10))
// VR do dia: saldo ÷ dias até a recarga (hoje conta).
assert.deepEqual(vrDoDia(150, '2026-12-17'), { porDia: 10, dias: 15, recarga: '2027-01-01' })
assert.deepEqual(vrDoDia(360, '2027-01-01'), { porDia: 360 / 31, dias: 31, recarga: '2027-02-01' }) // no dia da recarga, vale até a próxima
assert.equal(vrDoDia(-5, '2026-12-17').porDia, 0)
assert.equal(vrDoDia(100, '2026-02-10', 31).recarga, '2026-02-28')
console.log('financas ok')

// Transferência entre contas próprias: mesmo valor, sinal trocado, outra conta, até 2 dias
{
  const { paresEntreContas } = await import('./financas.ts')
  const p = paresEntreContas([
    { id: 'a', conta_id: 'brad', data: '2026-12-10', valor: -300 },
    { id: 'b', conta_id: 'nu', data: '2026-12-10', valor: 300 },
    { id: 'c', conta_id: 'nu', data: '2026-12-20', valor: 300 },   // longe demais
    { id: 'd', conta_id: 'brad', data: '2026-12-11', valor: 50 },  // mesma conta de nada
    { id: 'e', conta_id: 'brad', data: '2026-12-12', valor: -50 },
  ])
  assert.deepEqual(p, [['a', 'b']])
}

// Mês contra a média de 3 meses
assert.equal(contraMedia(100, [100]), null) // pouco histórico
assert.deepEqual(contraMedia(150, [100, 100, 100]), { media: 100, pct: .5 })
assert.equal(contraMedia(80, [100, 120, 80, 100])!.media, 100) // só os 3 últimos: 120, 80, 100
assert.equal(contraMedia(50, [0, 0, 0]) !== null && contraMedia(50, [0, 0, 0])!.pct, null) // categoria nova
assert.equal(contraMedia(0, [0, 0, 0]), null)

// Previsão: 1000 em conta, 100/dia de gasto, aluguel de 300 no dia 3
const pv = previsaoSaldo({ saldo: 1000, hoje: '2026-12-01', fim: '2026-12-05', pagamentos: [{ data: '2026-12-03', valor: 300, nome: 'Aluguel' }], ritmo: 100 })
assert.deepEqual(pv.pontos.map(x => x.saldo), [1000, 900, 500, 400, 300])
assert.equal(pv.zera, null)
assert.equal(previsaoSaldo({ saldo: 250, hoje: '2026-12-01', fim: '2026-12-05', pagamentos: [], ritmo: 100 }).zera, '2026-12-04') // 250, 150, 50, -50

// Nome limpo (sem IA) e nome por regra.
import { nomeLimpo, nomePorRegra, nomeDe } from './financas.ts'
assert.equal(nomeLimpo('IFD*IFOOD.COM AGENCIA DE'), 'iFood')
assert.equal(nomeLimpo('UBER *TRIP HELP.UBER.COM'), 'Uber')
assert.equal(nomeLimpo('PAG*JosiasDaSilvaPadar'), 'Josias da Silva Padar')
assert.equal(nomeLimpo('PIX TRANSF JOAO S 15/12'), 'Pix · Joao S')
assert.equal(nomeLimpo('BAR ESQUINA LTDA'), 'Bar Esquina')
assert.equal(nomeLimpo('Loja X - Parcela 2/3'), 'Loja X')
assert.equal(nomePorRegra('PAG*JOSIASDASILVAPADAR', [{ trecho: 'JOSIASDASILVAPADAR', nome: 'Padaria do Josias' }, { trecho: 'JOSIAS', nome: null }]), 'Padaria do Josias')
assert.equal(nomeDe({ nome: 'Padaria', descricao: 'X' }), 'Padaria')
assert.equal(nomeDe({ nome: null, descricao: 'SPOTIFY P1B9' }), 'Spotify')
console.log('nomes ok')

// Regras fixas: Metrô e Pix do Brenno
import { regraFixa } from './financas.ts'
assert.deepEqual(regraFixa('VISA - - EMV Metrô 149829489 - DOCTO:', -4.4), { nome: 'Metrô', categoria: 'Transporte' })
assert.deepEqual(regraFixa('Visa - - Metro 1t261005-a8zc - Docto:', -5), { nome: 'Metrô', categoria: 'Transporte' })
assert.deepEqual(regraFixa('Padaria Qualquer', -5.4), { nome: 'Metrô', categoria: 'Transporte' })
assert.equal(regraFixa('Padaria Qualquer', -5.41), null)
assert.equal(regraFixa('Metropole Shopping', -30), null)
assert.equal(regraFixa('VISA - - EMV Metrô 1', 5), null) // estorno não
assert.deepEqual(regraFixa('Transferência recebida pelo Pix - BRENNO SOARES - •••.123.456-•• - NU PAGAMENTOS', 500), { nome: null, categoria: 'Entre contas' })
assert.deepEqual(regraFixa('PIX RECEBIDO BRENNO S', 50), { nome: null, categoria: 'Entre contas' })
assert.equal(regraFixa('PIX ENVIADO BRENNO S', -50), null)
assert.equal(regraFixa('PIX RECEBIDO MARIA', 50), null)

// Achar no extrato o que se repete todo mês
import { acharRecorrentes } from './financas.ts'
{
  const cats = [{ id: 'ass', nome: 'Assinaturas', pai_id: null, grupo: 'despesa' }, { id: 'mov', nome: 'Entre contas', pai_id: null, grupo: 'movimento' }]
  const tx = (id: string, data: string, descricao: string, valor: number, extra = {}) => ({ id, conta_id: 'c', data, descricao, valor, categoria_id: null, parcelas: null, ...extra })
  const txs = [
    tx('1', '2026-10-05', 'TRANSFERENCIA RECEBIDA ACME LTDA', 5200), tx('2', '2026-11-05', 'TRANSFERENCIA RECEBIDA ACME LTDA', 5200), tx('3', '2026-12-04', 'TRANSFERENCIA RECEBIDA ACME LTDA', 5350),
    tx('4', '2026-10-12', 'NETFLIX.COM', -55.9), tx('5', '2026-11-12', 'NETFLIX.COM', -55.9),
    tx('6', '2026-11-10', 'ALUGUEL APTO', -1800), tx('7', '2026-12-10', 'ALUGUEL APTO', -1800),
    ...Array.from({ length: 12 }, (_, i) => tx(`u${i}`, `2026-1${i % 3}-${String(i + 1).padStart(2, '0')}`, 'UBER *TRIP', -20 - i)),
    tx('8', '2026-11-01', 'LOJA UNICA', -300),
    tx('9', '2026-10-02', 'PIX RECEBIDO BRENNO', 100, { categoria_id: 'mov' }), tx('10', '2026-11-02', 'PIX RECEBIDO BRENNO', 100, { categoria_id: 'mov' }),
  ]
  const a = acharRecorrentes(txs, cats, [])
  assert.deepEqual(a.map(x => [x.tipo, x.valor, x.dia, x.meses]), [['renda', 5350, 5, 3], ['fixa', 1800, 10, 2], ['assinatura', 55.9, 12, 2]])
  assert.equal(a[0].transacao_id, '3')
  // Já cadastrada: some
  assert.equal(acharRecorrentes(txs, cats, [{ id: 'r', nome: 'Aluguel', tipo: 'fixa', valor: 1800, dia: 10, trecho: 'ALUGUEL APTO', categoria_id: null, ativa: true }]).length, 2)
}

// Parcela que o banco lança sem a marca de parcela
import { mesmaParcela, nomeDaCompra } from './financas.ts'
assert.equal(nomeDaCompra('Redvision 10/10'), 'REDVISION')
assert.equal(nomeDaCompra('Casas Bahia - Parcela 9/10'), 'CASASBAHIA')
assert.equal(nomeDaCompra('Mp *Emimports 3/10'), 'MPEMIMPORTS')
assert.ok(mesmaParcela({ descricao: 'Redvision 10/10', valor: -199.8, fatura: '2026-12-15' }, { descricao: 'Redvision - Parcela 10/10', valor: -199.8, fatura: '2026-12-15' }))
assert.ok(mesmaParcela({ descricao: 'Casas Bahia', valor: -329.9, fatura: '2026-12-15' }, { descricao: 'Casas Bahia - Parcela 9/10', valor: -329.88, fatura: '2026-12-15' }))
assert.ok(!mesmaParcela({ descricao: 'Casas Bahia', valor: -329.9, fatura: '2026-12-15' }, { descricao: 'Casas Bahia - Parcela 9/10', valor: -329.9, fatura: '2027-01-15' }))
assert.ok(!mesmaParcela({ descricao: 'Apple.Com/Bill', valor: -19.9, fatura: '2026-12-15' }, { descricao: 'Casas Bahia - Parcela 9/10', valor: -19.9, fatura: '2026-12-15' }))
