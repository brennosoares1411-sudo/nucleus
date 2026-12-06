// Rodar: node lib/guarda-roupa.check.ts
import assert from 'node:assert'
import { compartimentoDoTipo, doarVender, estacaoDoClima, numeros, ocasiaoDaAgenda, porques, sugerir, usosPorPeca, type Clima, type Peca, type Tipo, categoriaDoTipo } from './guarda-roupa.ts'

const hoje = '2026-12-09'
const P = (id: string, tipo: Tipo, o: Partial<Peca> = {}): Peca => ({ id, nome: id, tipo, categoria: categoriaDoTipo(tipo), estacoes: [], ocasioes: [], material: null, favorita: false,
  compra: null, criado_em: '2026-01-01T00:00:00Z', destino: null, destino_em: null, saiu_em: null, ...o })
const pecas = [
  P('camisa-branca', 'camisa', { ocasioes: ['Trabalho', 'Sair'] }), P('polo', 'polo', { ocasioes: ['Trabalho'] }), P('camiseta', 'camiseta', { ocasioes: ['Casual'] }),
  P('jeans', 'calca'), P('chino', 'calca', { ocasioes: ['Trabalho'] }), P('bermuda', 'bermuda', { estacoes: ['Calor'] }),
  P('tenis', 'tenis'), P('sapato', 'sapato', { ocasioes: ['Trabalho', 'Evento'] }),
  P('jaqueta-jeans', 'jaqueta'), P('corta-vento', 'jaqueta', { material: 'impermeável' }),
  P('relogio', 'relogio'), P('perfume', 'perfume'), P('doada', 'camisa', { saiu_em: '2026-11-01' }), P('vender', 'polo', { destino: 'vender', ocasioes: ['Trabalho'] }),
]
const usos = [
  { data: '2026-12-08', pecas: ['polo', 'jeans', 'tenis', 'relogio'] },
  { data: '2026-12-01', pecas: ['camisa-branca', 'chino', 'tenis'] },
  { data: '2026-06-01', pecas: ['camiseta'] },
]
const chuva: Clima = { min: 17, max: 25, chuva: 80, chuvaHora: '16h', codigo: 61 }
const calor: Clima = { min: 22, max: 32, chuva: 10, chuvaHora: null, codigo: 1 }

// Usos: conta e última data; mesma peça duas vezes no mesmo dia conta uma.
const u = usosPorPeca([...usos, { data: '2026-12-09', pecas: ['tenis', 'tenis'] }])
assert.deepEqual(u.get('tenis'), { n: 3, ultimo: '2026-12-09' })
assert.equal(u.get('bermuda'), undefined)

// Estação e ocasião
assert.equal(estacaoDoClima(chuva), 'Meia-estação')
assert.equal(estacaoDoClima(calor), 'Calor')
assert.equal(estacaoDoClima({ ...chuva, min: 10, max: 18 }), 'Frio')
assert.equal(ocasiaoDaAgenda(['Plantão · Clínicas', 'Jantar com a Marina']), 'Trabalho')
assert.equal(ocasiaoDaAgenda(['Jantar com a Marina']), 'Sair')
assert.equal(ocasiaoDaAgenda(['Casamento da Ana', 'Plantão']), 'Evento')
assert.equal(ocasiaoDaAgenda(['Academia']), 'Treino')
assert.equal(ocasiaoDaAgenda([]), 'Casual')

// Sugestão: trabalho com chuva → peça parada há mais tempo sobe; corta-vento na chuva; nada que saiu ou vai ser vendido.
const s = sugerir({ pecas, usos, clima: chuva, ocasiao: 'Trabalho', hoje })
const por = Object.fromEntries(s.map(x => [x.vaga, x.peca.id]))
assert.equal(por.cima, 'camisa-branca') // polo usada ontem; camisa há 8 dias
assert.equal(por.baixo, 'chino') // jeans usada ontem
assert.equal(por.pes, 'sapato') // nunca usado (conta 60) vence o tênis de ontem
assert.equal(por.camada, 'corta-vento') // impermeável na chuva
assert.ok(!s.some(x => ['doada', 'vender'].includes(x.peca.id)))
// Travar e pedir outra: a travada fica; a outra vaga anda na fila.
const s2 = sugerir({ pecas, usos, clima: chuva, ocasiao: 'Trabalho', hoje, travadas: { cima: 'camisa-branca' }, pulos: { cima: 1, baixo: 1 } })
const por2 = Object.fromEntries(s2.map(x => [x.vaga, x.peca.id]))
assert.equal(por2.cima, 'camisa-branca')
assert.equal(por2.baixo, 'jeans')
// "Outra" dá a volta na fila.
assert.equal(sugerir({ pecas, usos, clima: chuva, ocasiao: 'Trabalho', hoje, pulos: { baixo: 2 } }).find(x => x.vaga === 'baixo')!.peca.id, 'chino')
// Calor sem compromisso: bermuda, sem camada.
const s3 = sugerir({ pecas, usos, clima: calor, ocasiao: 'Casual', hoje })
assert.equal(s3.find(x => x.vaga === 'baixo')!.peca.id, 'bermuda')
assert.ok(!s3.some(x => x.vaga === 'camada'))
// Calor no trabalho: calça, nada de bermuda.
assert.equal(sugerir({ pecas, usos, clima: calor, ocasiao: 'Trabalho', hoje }).find(x => x.vaga === 'baixo')!.peca.tipo, 'calca')
// Usar hoje não conta para a sugestão de hoje (a sugestão não muda depois de registrar).
assert.equal(sugerir({ pecas, usos: [...usos, { data: hoje, pecas: ['chino'] }], clima: chuva, ocasiao: 'Trabalho', hoje }).find(x => x.vaga === 'baixo')!.peca.id, 'chino')
const pq = porques(s, { clima: chuva, ocasiao: 'Trabalho', motivoOcasiao: 'Plantão', usos, hoje })
assert.equal(pq[0], '17°–25°, chuva a partir das 16h (80%)')
assert.ok(pq.some(t => t.startsWith('Chuva: corta-vento')))

// Posição automática
assert.equal(compartimentoDoTipo('camisa'), 'cab1')
assert.equal(compartimentoDoTipo('camiseta', ['Treino']), 'gav3')
assert.equal(compartimentoDoTipo('tenis', ['Treino']), 'sapat')
assert.equal(compartimentoDoTipo('perfume'), 'perf')

// Números
const n = numeros(pecas, usos, hoje)
assert.equal(n.total, 12) // sem a doada e a de vender
assert.equal(n.mais[0].p.id, 'tenis')
assert.equal(n.mais[0].n, 2)
assert.equal(n.pouco[0].n, 0)
assert.equal(n.nunca, 4)
assert.deepEqual(n.pouco.filter(x => x.n === 0).map(x => x.p.id).sort(), ['bermuda', 'corta-vento', 'jaqueta-jeans', 'sapato'])
assert.equal(n.porCategoria.find(c => c.c === 'perfumes')!.total, 1)

// Doar/vender: camiseta parada desde junho (190 dias); nunca usadas cadastradas há 90+ dias; "manter" recente some; separadas à parte.
const dv = doarVender([...pecas, P('mantida', 'camiseta', { destino: 'manter', destino_em: '2026-11-01' }), P('nova', 'camiseta', { criado_em: '2026-11-20T00:00:00Z' })], usos, hoje)
const ids = dv.candidatas.map(x => x.p.id)
assert.ok(ids.includes('camiseta'))
assert.ok(ids.includes('bermuda')) // nunca usada, cadastrada em janeiro
assert.ok(!ids.includes('mantida') && !ids.includes('nova') && !ids.includes('perfume') && !ids.includes('doada') && !ids.includes('polo'))
assert.deepEqual(dv.separadas.map(p => p.id), ['vender'])

console.log('guarda-roupa: ok')
