import assert from 'node:assert/strict'
import { corrigir, cronometro, embaralhar, erradas, escolher, lerQuestoesIA, lerQuizzes, mapaDeErros, numero, pedidoSimulado, validarQuestao } from './estudos-simulado.ts'

// Números à brasileira.
assert.equal(numero('0,5'), 0.5)
assert.equal(numero('1.234,5'), 1234.5)
assert.equal(numero('1e-3'), 0.001)
assert.equal(numero('abc'), null)

// Validação por tipo.
const m = validarQuestao({ tipo: 'multipla', enunciado: 'Qual?', opcoes: ['a', 'b', ' ', 'c'], resposta: 2 })
assert.deepEqual(m.opcoes, ['a', 'b', 'c'])
assert.equal(m.resposta, '2')
assert.throws(() => validarQuestao({ tipo: 'multipla', enunciado: 'Qual?', opcoes: ['a', 'b'], resposta: 5 }), /certa/)
assert.throws(() => validarQuestao({ tipo: 'xx', enunciado: 'a' }), /Tipo/)
assert.throws(() => validarQuestao({ tipo: 'vf', enunciado: ' ' }), /enunciado/)
assert.equal(validarQuestao({ tipo: 'vf', enunciado: 'x', resposta: true }).resposta, 'v')
assert.equal(validarQuestao({ tipo: 'numerica', enunciado: 'x', resposta: '0,5', tolerancia: '0,01' }).tolerancia, 0.01)

// Correção.
assert.equal(corrigir(m, '2'), true)
assert.equal(corrigir(m, '0'), false)
assert.equal(corrigir(m, ''), false)
assert.equal(corrigir({ tipo: 'vf', resposta: 'f', tolerancia: null }, 'F'), true)
assert.equal(corrigir({ tipo: 'numerica', resposta: '0.5', tolerancia: 0.001 }, '0,5004'), true)
assert.equal(corrigir({ tipo: 'numerica', resposta: '0.5', tolerancia: 0.001 }, '0,502'), false)
assert.equal(corrigir({ tipo: 'numerica', resposta: '3', tolerancia: null }, '3'), true)
assert.equal(corrigir({ tipo: 'aberta', resposta: 'x', tolerancia: null }, 'qualquer'), null)
assert.equal(corrigir({ tipo: 'ensaio', resposta: null, tolerancia: null }, 'texto'), null)

// Mapa de erros: pior tema primeiro; autoavaliação pendente não conta.
const qs = [{ id: '1', tema: 'SUS' }, { id: '2', tema: 'SUS' }, { id: '3', tema: 'Cardio' }, { id: '4', tema: null }]
const rs = [{ questao_id: '1', certa: true }, { questao_id: '2', certa: false }, { questao_id: '3', certa: true }, { questao_id: '4', certa: null }]
assert.deepEqual(mapaDeErros(qs, rs), [{ tema: 'SUS', total: 2, certas: 1, pct: 50 }, { tema: 'Cardio', total: 1, certas: 1, pct: 100 }])
assert.deepEqual(erradas(rs), ['2'])

// Embaralhar é estável pela semente e não perde nada.
const e1 = embaralhar([1, 2, 3, 4, 5, 6], 42)
assert.deepEqual(e1, embaralhar([1, 2, 3, 4, 5, 6], 42))
assert.deepEqual([...e1].sort(), [1, 2, 3, 4, 5, 6])
const pool = [{ id: 'a', tema: 'X', rascunho: false }, { id: 'b', tema: 'Y', rascunho: false }, { id: 'c', tema: 'X', rascunho: true }]
assert.deepEqual(escolher(pool, { n: 10, tema: 'X', semente: 1 }), ['a']) // rascunho não entra
assert.equal(escolher(pool, { n: 1, tema: null, semente: 1 }).length, 1)

// Quizzes do Trilhas: código fica de fora; vf e múltipla viram o formato daqui.
const quiz = { 'ml/1': [
  { tipo: 'codigo', enunciado: 'faça' },
  { tipo: 'vf', enunciado: 'A diagonal é 1.', correta: true, explicacao: 'porque' },
  { tipo: 'multipla', enunciado: 'Contornos?', opcoes: ['retas', 'elipses'], correta: 1 },
  { tipo: 'numerica', enunciado: 'r?', resposta: 0.5, tolerancia: 0.001 },
  { tipo: 'multipla', enunciado: 'quebrada', opcoes: [] },
] }
const lidas = lerQuizzes(quiz, 'Machine Learning')
assert.deepEqual(lidas.map(q => [q.tipo, q.resposta, q.tema]), [['vf', 'v', 'Machine Learning'], ['multipla', '1', 'Machine Learning'], ['numerica', '0.5', 'Machine Learning']])
assert.throws(() => lerQuizzes([], null), /formato/)

// Gemini: só notas e grifos; o que volta passa pela validação.
assert.match(pedidoSimulado('Python', [{ origem: 'nota', texto: 'listas são mutáveis' }]), /listas são mutáveis/)
assert.throws(() => pedidoSimulado('Python', [{ origem: 'diario', texto: 'x' }]), /não vai para a IA/)
assert.throws(() => pedidoSimulado('Python', []), /notas nem grifos/)
assert.equal(lerQuestoesIA({ questoes: [{ tipo: 'vf', enunciado: 'x', resposta: 'v' }, { tipo: 'zzz' }] }).length, 1)
assert.throws(() => lerQuestoesIA({ questoes: [{ tipo: 'zzz' }] }), /completa/)

assert.equal(cronometro(725), '12:05')
console.log('estudos-simulado ok')
