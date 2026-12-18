// node lib/estudos-ia.check.ts
import assert from 'node:assert/strict'
import { lerTexto, pedidoExplicar, pedidoResumoNotas, pedidoResumoVideo, podeIrAoGemini, trechosSeguros } from './estudos-ia.ts'
import { lerResumo, limparTermo, primeiroTitulo } from './wikipedia.ts'

// O que pode ir e o que nunca vai
for (const o of ['nota', 'palavra', 'grifo', 'pdf', 'transcricao', 'aula', 'certificado']) assert.ok(podeIrAoGemini(o), o)
for (const o of ['diario', 'documento', 'pessoa', 'anotacao', '', 'qualquer']) assert.ok(!podeIrAoGemini(o), o)
assert.throws(() => trechosSeguros([{ origem: 'nota', texto: 'a' }, { origem: 'diario', texto: 'segredo' }]), /diario/)
assert.throws(() => pedidoResumoNotas('Aula', [{ origem: 'pessoa', texto: 'Fulano' }]), /pessoa/)
assert.throws(() => pedidoExplicar('Aula', { origem: 'documento', texto: 'x' }), /documento/)

// Corta vazio e o que passa do limite
assert.deepEqual(trechosSeguros([{ origem: 'nota', texto: '  ' }, { origem: 'nota', texto: ' oi ' }]), [{ origem: 'nota', texto: 'oi' }])
assert.equal(trechosSeguros([{ origem: 'nota', texto: 'a'.repeat(29990) }, { origem: 'nota', texto: 'b'.repeat(20) }]).length, 1)

// Os pedidos
const p = pedidoResumoNotas('Troponina', [{ origem: 'nota', texto: 'sobe na lesão', segundo: 125 }, { origem: 'nota', texto: 'repetir', segundo: null }, { origem: 'nota', texto: 'longa', segundo: 3725 }])
assert.match(p, /\[2:05\] sobe na lesão/)
assert.match(p, /- repetir/)
assert.match(p, /\[1:02:05\] longa/)
assert.match(p, /"Troponina"/)
assert.throws(() => pedidoResumoNotas('A', []), /Nenhuma nota/)
assert.match(pedidoExplicar('A', { origem: 'nota', texto: 'TIMI' }), /Trecho: TIMI/)
assert.match(pedidoResumoVideo('A'), /\[m:ss\]/)

// A resposta
assert.equal(lerTexto({ texto: ' ok ' }), 'ok')
assert.equal(lerTexto({ pontos: ['um', 'dois', 3] }), '- um\n- dois')
assert.equal(lerTexto('direto'), 'direto')
assert.throws(() => lerTexto({}), /nada útil/)

// Wikipedia
assert.equal(limparTermo('  “troponina”, '), 'troponina')
assert.equal(limparTermo('infarto\n agudo'), 'infarto agudo')
assert.equal(primeiroTitulo(['tropo', ['Troponina'], [''], ['https://pt.wikipedia.org/wiki/Troponina']]), 'Troponina')
assert.equal(primeiroTitulo(['x', [], [], []]), null)
assert.equal(primeiroTitulo({}), null)
assert.deepEqual(lerResumo({ type: 'standard', title: 'Troponina', extract: 'Proteína. ', content_urls: { desktop: { page: 'https://pt.wikipedia.org/wiki/Troponina' } } }),
  { titulo: 'Troponina', texto: 'Proteína.', url: 'https://pt.wikipedia.org/wiki/Troponina', imagem: null })
assert.equal(lerResumo({ type: 'disambiguation', title: 'X', extract: 'pode ser' }), null)
assert.equal(lerResumo({ title: 'Sem texto' }), null)
assert.equal(lerResumo({ type: 'standard', title: 'Ácido úrico', extract: 'a' })?.url, 'https://pt.wikipedia.org/wiki/%C3%81cido_%C3%BArico')

// questões a partir dos grifos
{
  const { pedidoQuestoes } = await import('./estudos-ia.ts')
  const q = pedidoQuestoes('Rins', [{ origem: 'grifo', texto: 'O néfron é a unidade funcional do rim.' }, { origem: 'grifo', texto: '  ' }])
  assert.ok(q.includes('néfron'))
  assert.ok(q.includes('"Rins"'))
  assert.throws(() => pedidoQuestoes('Rins', [{ origem: 'grifo', texto: ' ' }]), /Nenhum grifo/)
  assert.throws(() => pedidoQuestoes('Rins', [{ origem: 'diario', texto: 'x' }]), /não vai para a IA/)
}

console.log('estudos-ia ok')
