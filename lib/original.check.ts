// node lib/original.check.ts
import assert from 'node:assert/strict'
import { original } from './receitas.ts'

const site = (f: string | null) => original(f)?.site
assert.equal(site('https://www.instagram.com/reel/abc/'), 'Instagram'); assert.equal(site('https://youtu.be/x'), 'YouTube'); assert.equal(site('https://m.youtube.com/watch?v=x'), 'YouTube')
assert.equal(site('https://www.tudogostoso.com.br/receita/1-a.html'), 'TudoGostoso'); assert.equal(site(' https://www.panelinha.com.br/x '), 'panelinha.com.br'); assert.equal(site('https://notinstagram.com/x'), 'notinstagram.com')
for (const f of [null, '', 'Livro da vó', 'javascript:alert(1)']) assert.equal(original(f), null)
console.log('original ok')
