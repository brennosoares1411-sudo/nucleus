// node lib/estante.check.ts
import assert from 'node:assert/strict'
import { arrumar, capaLegivel, capaPermitida, corDeFundo, corDominante, deHex, desenhoDe, luminancia, medidas, quebrar, textoSobre, validarDesenho } from './estante.ts'

// Medidas: estáveis, espessura cresce com as páginas e tem teto
const a = medidas({ id: '1', titulo: 'Duna', paginas: 600 }), b = medidas({ id: '1', titulo: 'Duna', paginas: 600 })
assert.deepEqual(a, b)
assert.ok(medidas({ id: '2', titulo: 'x', paginas: 100 }).espessura < medidas({ id: '2', titulo: 'x', paginas: 900 }).espessura)
assert.equal(medidas({ id: '3', titulo: 'x', paginas: 9000 }).espessura, .065)
assert.ok(a.altura >= .19 && a.altura <= .235)

// Prateleiras: ordem Lendo, Quero, Lido, Abandonei; estado vazio some; quebra quando não cabe
const livros = [
  ...Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, titulo: `Q${i}`, paginas: 400, estado: 'quero' as const })),
  { id: 'l1', titulo: 'Lendo', paginas: 200, estado: 'lendo' as const },
]
const { prateleiras, postos } = arrumar(livros, 1.6)
assert.deepEqual(prateleiras.map(p => p.estado), ['lendo', 'quero', 'quero'])
assert.equal(prateleiras[2].continua, true)
assert.equal(postos.length, 61)
for (const p of postos) assert.ok(p.x + p.espessura / 2 <= 1.6 + 1e-9)
assert.equal(postos[0].livro.id, 'l1')

// Cor: pega a cor com mais área (com peso para saturação); ignora transparente
const px = (cor: number[], n: number) => Array.from({ length: n }, () => cor).flat()
const r = corDominante([...px([200, 30, 30, 255], 60), ...px([250, 250, 250, 255], 50), ...px([0, 255, 0, 0], 500)])
assert.equal(r.cor, '#c81e1e'); assert.equal(r.detalhe, '#fafafa')
assert.equal(corDominante([]).cor, '#6b5b4b')
assert.equal(textoSobre('#ffffff'), '#151515'); assert.equal(textoSobre('#1f3a5f'), '#f7f4ee')

// Fundo de texto pequeno: o contraste passa de 4,5:1 em qualquer cor
for (const c of ['#ffffff', '#000000', '#3f8f5a', '#c4572e', '#8a8a8a', '#d9b44a', '#2dd2bf']) {
  const f = corDeFundo(c), a = luminancia(deHex(f.cor)), b = luminancia(deHex(f.texto))
  assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5, c)
}

// Capa desenhada: padrão estável; validação
assert.deepEqual(desenhoDe({ titulo: 'Duna' }), desenhoDe({ titulo: 'Duna' }))
assert.deepEqual(desenhoDe({ titulo: 'Duna', desenho: { cor: '#ABCDEF', estilo: 'faixa' } }), { cor: '#abcdef', estilo: 'faixa' })
assert.equal(validarDesenho(null), null)
assert.throws(() => validarDesenho({ cor: 'red', estilo: 'faixa' })); assert.throws(() => validarDesenho({ cor: '#000000', estilo: 'x' }))

// Texto em linhas
assert.deepEqual(quebrar('O nome do vento', 8), ['O nome', 'do vento'])
assert.equal(quebrar('a b c d e f g h i j', 1, 3).length, 3)

// Proxy só para hosts de capa, só https
assert.ok(capaPermitida('https://covers.openlibrary.org/b/id/1-M.jpg'))
assert.ok(!capaPermitida('http://covers.openlibrary.org/b/id/1-M.jpg')); assert.ok(!capaPermitida('https://evil.com/x.jpg'))
assert.equal(capaLegivel('/api/foto-mundo?c=x'), '/api/foto-mundo?c=x')
assert.ok(capaLegivel('https://books.google.com/x')!.startsWith('/api/capa?u=')); assert.equal(capaLegivel('https://evil.com/x'), null)
console.log('estante.check ok')
