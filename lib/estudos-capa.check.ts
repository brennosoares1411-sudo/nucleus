import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { capaDoCurso, ilustracao } from './estudos-capa.ts'

const c = (titulo: string, idioma: string | null = null) => ({ id: 'x', titulo, idioma })
assert.equal(ilustracao(c('Saúde Completa')), '/estudos/capas/saude.svg')
assert.equal(ilustracao(c('Ciência de Dados')), '/estudos/capas/dados.svg')
assert.equal(ilustracao(c('Conversação', 'fr')), '/estudos/capas/frances.svg')
assert.equal(ilustracao(c('Filosofia antiga')), '/estudos/capas/livros.svg')
for (const [t, i] of [['Saúde'], ['Dados'], ['Python'], ['Geografia'], ['Detran'], ['Outro'], ['a', 'en'], ['a', 'es'], ['a', 'fr'], ['a', 'libras']]) assert.ok(existsSync(`public${ilustracao(c(t, i ?? null))}`), t)

// A imagem própria passa na frente do vídeo; caminho estranho é ignorado.
const u = '00000000-0000-4000-8000-000000000000'
assert.equal(capaDoCurso(c('Saúde'), { x: `${u}/${u}.webp` }, 'abc'), `/api/foto-mundo?c=${encodeURIComponent(`${u}/${u}.webp`)}`)
assert.equal(capaDoCurso(c('Saúde'), { x: '../segredo' }, 'abc'), 'https://i.ytimg.com/vi/abc/hqdefault.jpg')
assert.equal(capaDoCurso(c('Saúde'), {}, null), '/estudos/capas/saude.svg')
console.log('estudos-capa ok')
