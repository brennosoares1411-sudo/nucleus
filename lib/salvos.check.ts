// node lib/salvos.check.ts
import assert from 'node:assert/strict'
import { consertar, lerSalvos } from './salvos.ts'

const torto = (s: string) => String.fromCharCode(...new TextEncoder().encode(s))
assert.equal(consertar(torto('Pão de açúcar 🍞')), 'Pão de açúcar 🍞')
assert.equal(consertar('Pão'), 'Pão')
assert.equal(consertar('Bolo'), 'Bolo')
const p = (cod: string, legs: string[]) => ({ title: '', dict: [{ label: 'URL', value: `https://www.instagram.com/reel/${cod}/`, href: `https://www.instagram.com/reel/${cod}/` },
  ...legs.flatMap(l => [{ label: 'Legenda', value: torto(l) }, { label: torto('Título'), value: '' }]), { dict: [], title: 'Hashtags' }, { title: 'Dono', dict: [{ title: '', dict: [{ label: 'URL', value: 'https://x.com' }] }] }] })
const c = (nome: string, posts: unknown[]) => ({ timestamp: 1, media: [], label_values: [{ label: 'Nome', value: torto(nome) }, { label: 'Tipo', value: 'x' }, { title: torto('Mídia'), dict: posts }] })
const r = lerSalvos([c('Humor', [p('H1', ['oi'])]), c('Receitas', [p('A_b-1', ['Pão', 'Pão de queijo inteiro']), p('A_b-1', ['x']), p('B2', [''])]), c('Vazia', [])])
assert.deepEqual(r.map(x => [x.nome, x.posts.length]), [['Receitas', 2], ['Humor', 1]])
assert.deepEqual(r[0].posts[0], { url: 'https://www.instagram.com/reel/A_b-1/', codigo: 'A_b-1', legenda: 'Pão de queijo inteiro' })
assert.equal(r[0].posts[1].legenda, '')
assert.deepEqual(lerSalvos({ a: 1 }), []); assert.deepEqual(lerSalvos([null, 3, { label_values: 'x' }]), [])
console.log('salvos ok')
