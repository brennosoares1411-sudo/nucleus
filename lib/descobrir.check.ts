// node lib/descobrir.check.ts
import assert from 'node:assert/strict'
import { deLink, enderecoOk, estimativaOk, lerVitrine, linkNovo, pagina, paginasDoLote, vitrinesDe, VITRINES } from './descobrir.ts'

const card = (id: string, nome: string, foto: string, n: number) => `<article class="news-card"><img src="https://static.itdg.com.br/images/230-130/${foto}" alt=""><h2><a href="https://www.tudogostoso.com.br/receita/${id}.html" class="news-card-link" aria-label="${nome}">x</a></h2><span>(${n} avaliações)</span></article>`
const html = `<article><a href="/receita/1-fora.html" aria-label="Fora"></a></article><div class="news-card-listing">${card('9-pao-de-lo', 'P&atilde;o de l&oacute; &amp; caf&#233;', 'abc123/9-original.jpg', 46)}${card('9-pao-de-lo', 'Repetida', 'abc123/9-original.jpg', 1)}${card('8-sem-foto', 'Sem foto', 'zz/placeholder-img-default-tdg.png', 1)}</div>`
assert.deepEqual(lerVitrine(html, true), [{ u: '9-pao-de-lo', n: 'Pão de ló & café', f: 'abc123/9-original.jpg', v: 46, fit: true }])
assert.deepEqual(lerVitrine('<html></html>'), [])

// Cada vitrine passa por todas as páginas sem repetir, e o mural inteiro também.
for (const v of VITRINES) assert.equal(new Set(Array.from({ length: v.p }, (_, r) => pagina(v, r, 's1'))).size, v.p, v.s)
assert.equal(new Set(VITRINES.map(v => v.s)).size, VITRINES.length)
const vs = vitrinesDe('tudo', true), vistas: string[] = []
for (let l = 0, fim = false; !fim; l++) { const x = paginasDoLote(vs, l, 'abc'); vistas.push(...x.paginas.map(([v, p]) => `${v.s}|${p}`)); fim = x.fim }
assert.equal(vistas.length, vs.reduce((a, v) => a + v.p, 0)); assert.equal(new Set(vistas).size, vistas.length)
assert.deepEqual(paginasDoLote([], 0, 'a'), { paginas: [], fim: true })
assert.equal(vitrinesDe('1010-frango-galinha')[0].n, 'Frango'); assert.equal(vitrinesDe('nada').length, 0)

assert.ok(enderecoOk('183587-bolinho-de-aveia-fit')); assert.ok(!enderecoOk('../x')); assert.ok(!enderecoOk('1-a/../../b')); assert.equal(deLink(linkNovo('12-a')), '12'); assert.equal(deLink('https://outro.com/receita/12-a'), null)
assert.deepEqual(estimativaOk({ kcal: 320.4, prot: '28', min: 25, fit: 1 }), { kcal: 320, prot: 28, min: 25, fit: true })
assert.equal(estimativaOk({ kcal: 100, prot: 90 }), null); assert.equal(estimativaOk({ kcal: 'x', prot: 1 }), null); assert.equal(estimativaOk(null), null)
console.log('descobrir ok')
