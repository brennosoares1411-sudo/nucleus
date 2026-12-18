import assert from 'node:assert/strict'
import { lerTexto, paraTexto, reconciliar, tipoPeloNome, tituloDe } from './letra-texto.ts'

// títulos
assert.equal(tituloDe('# Refrão'), 'Refrão'); assert.equal(tituloDe('## Verso 2  '), 'Verso 2')
assert.equal(tituloDe('Refrão:'), 'Refrão'); assert.equal(tituloDe('Verso 2:'), 'Verso 2'); assert.equal(tituloDe('Pré-refrão:'), 'Pré-refrão')
assert.equal(tituloDe('ele disse:'), null, '"x:" só vale para nome de tipo conhecido')
assert.equal(tituloDe('[Am]A cidade'), null); assert.equal(tituloDe('#'), null)
assert.equal(tipoPeloNome('Refrão final'), 'refrao'); assert.equal(tipoPeloNome('Bridge'), 'ponte'); assert.equal(tipoPeloNome('Pré 2'), 'pre'); assert.equal(tipoPeloNome('Sonho'), 'livre')

// texto → seções
assert.deepEqual(lerTexto('# Verso 1\n\n[Am]A cidade\napaga a luz\n\n\n# Refrão\nNeon na garoa\n\n# Refrão\n'), [
  { nome: 'Verso 1', letra: '[Am]A cidade\napaga a luz' }, { nome: 'Refrão', letra: 'Neon na garoa' }, { nome: 'Refrão', letra: '' }])
assert.deepEqual(lerTexto('sem título\nnenhum'), [{ nome: 'Letra', letra: 'sem título\nnenhum' }], 'texto solto vira um bloco')
assert.deepEqual(lerTexto('antes\n# Verso\ndepois'), [{ nome: 'Letra', letra: 'antes' }, { nome: 'Verso', letra: 'depois' }])
assert.deepEqual(lerTexto('verso um\n\nverso dois'), [{ nome: 'Letra', letra: 'verso um\n\nverso dois' }], 'linha vazia do meio fica')
assert.deepEqual(lerTexto(''), [])

// blocos → texto → seções (ida e volta)
const blocos = [
  { id: 'v1', nome: 'Verso 1', tipo: 'verso', repete_de: null, letra: '[Am]A cidade', ordem: 0 },
  { id: 'r', nome: 'Refrão', tipo: 'refrao', repete_de: null, letra: 'Neon na garoa', ordem: 1 },
  { id: 'r2', nome: 'Refrão', tipo: 'refrao', repete_de: 'r', letra: '', ordem: 2 },
  { id: 'i', nome: 'Intro', tipo: 'intro', repete_de: null, letra: '', ordem: -1 },
]
const txt = paraTexto(blocos)
assert.equal(txt, '# Intro\n\n# Verso 1\n[Am]A cidade\n\n# Refrão\nNeon na garoa\n\n# Refrão')
let n = 0; const novo = () => `n${++n}`
assert.deepEqual(reconciliar(lerTexto(txt), blocos, novo), {
  manter: [
    { id: 'i', nome: 'Intro', letra: '', ordem: 0, repete_de: null },
    { id: 'v1', nome: 'Verso 1', letra: '[Am]A cidade', ordem: 1, repete_de: null },
    { id: 'r', nome: 'Refrão', letra: 'Neon na garoa', ordem: 2, repete_de: null },
    { id: 'r2', nome: 'Refrão', letra: '', ordem: 3, repete_de: 'r' },
  ], criar: [], apagar: [] }, 'sem mudança, nada muda')

// renomear um título mantém o bloco (casa pela posição); apagar um título junta a letra no de cima
n = 0
const p1 = reconciliar(lerTexto('# Intro\n# Primeiro verso\n[Am]A cidade\n# Refrão\nNeon na garoa\n# Refrão'), blocos, novo)
assert.equal(p1.manter.find(x => x.nome === 'Primeiro verso')?.id, 'v1'); assert.deepEqual(p1.criar, []); assert.deepEqual(p1.apagar, [])
const p2 = reconciliar(lerTexto('# Intro\n# Verso 1\n[Am]A cidade\nNeon na garoa\n# Refrão'), blocos, novo)
assert.deepEqual(p2.apagar, ['r2'], 'o segundo Refrão sumiu')
assert.equal(p2.manter.find(x => x.id === 'r')?.letra, '', 'o Refrão que sobrou ficou sem letra (a letra subiu para o verso)')
// mudar a ordem pelo texto
const p3 = reconciliar(lerTexto('# Refrão\nNeon na garoa\n# Verso 1\n[Am]A cidade\n# Refrão\n# Intro'), blocos, novo)
assert.deepEqual(p3.manter.map(x => [x.id, x.ordem]), [['r', 0], ['v1', 1], ['r2', 2], ['i', 3]])
assert.equal(p3.manter[2].repete_de, 'r')
// bloco novo, e refrão novo que repete o anterior novo
n = 0
const p4 = reconciliar(lerTexto('# Verso\nlinha\n# Hook\nê ê\n# Hook'), [], novo)
assert.deepEqual(p4.criar, [
  { id: 'n1', nome: 'Verso', tipo: 'verso', letra: 'linha', ordem: 0, repete_de: null },
  { id: 'n2', nome: 'Hook', tipo: 'hook', letra: 'ê ê', ordem: 1, repete_de: null },
  { id: 'n3', nome: 'Hook', tipo: 'hook', letra: '', ordem: 2, repete_de: 'n2' },
])
// texto apagado inteiro: todos os blocos saem
assert.deepEqual(reconciliar([], blocos, novo).apagar.sort(), ['i', 'r', 'r2', 'v1'])
console.log('letra-texto: ok')
