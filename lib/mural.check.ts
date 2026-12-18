import assert from 'node:assert/strict'
import { dentro, hex, lerColado, paleta, tamanhoAlvo } from './mural.ts'

// imagem 10x10: 60% vermelho, 30% azul, 10% quase vermelho (não pode repetir)
const px: number[] = []
for (let i = 0; i < 100; i++) px.push(...(i < 60 ? [220, 20, 30, 255] : i < 90 ? [20, 40, 200, 255] : [225, 25, 35, 255]))
const p = paleta(px)
assert.deepEqual(p, ['#dc141e', '#1428c8'])
assert.equal(new Set(p).size, p.length)
assert.deepEqual(paleta([0, 0, 0, 0]), [])
assert.equal(hex(255, 0, 300), '#ff00ff')
assert.deepEqual(tamanhoAlvo(4000, 3000), { w: 1600, h: 1200 })
assert.deepEqual(tamanhoAlvo(800, 600), { w: 800, h: 600 })
assert.deepEqual(tamanhoAlvo(1000, 5000), { w: 320, h: 1600 })
assert.deepEqual(dentro({ x: -50, y: 9999, largura: 5000, giro: 90 }), { x: 0, y: 1560, largura: 900, giro: 45 })
assert.deepEqual(dentro({ x: 100.26, y: 50, largura: 240 }), { x: 100.3, y: 50, largura: 240, giro: 0 })
assert.deepEqual(lerColado('https://site.com/a b'), { tipo: 'frase', texto: 'https://site.com/a b' })
assert.deepEqual(lerColado(' https://site.com/x '), { tipo: 'link', url: 'https://site.com/x' })
assert.deepEqual(lerColado('#FA0'), { tipo: 'cor', cor: '#ffaa00' })
assert.deepEqual(lerColado('a1b2c3'), { tipo: 'cor', cor: '#a1b2c3' })
assert.deepEqual(lerColado('Tudo que é sólido'), { tipo: 'frase', texto: 'Tudo que é sólido' })
assert.equal(lerColado('  '), null)
console.log('mural: ok')
