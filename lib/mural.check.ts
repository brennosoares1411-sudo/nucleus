import assert from 'node:assert/strict'
import { acomodar, dentro, dentroDe, diferenca, hex, lerColado, linhaDaSeta, paleta, pecaValida, tamanhoAlvo, vazia, type Peca } from './mural.ts'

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

// canvas
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const pc = (n: number, x: number, y: number, l = 100, a = 100, tipo: Peca['tipo'] = 'frase') => pecaValida({ id: id(n), tipo, x, y, l, a })!
assert.equal(pecaValida({ id: 'x', tipo: 'frase' }), null)
assert.equal(pecaValida({ id: id(1), tipo: 'video' }), null)
assert.equal(pecaValida({ id: id(1), tipo: 'link', url: 'javascript:alert(1)' }), null)
const lista = pecaValida({ id: id(1), tipo: 'lista', x: -30.4, l: 1, cor: 'red', dados: { itens: [['a', 1], 'ruim'], musica: 'nao', capa: 'data:x' } })!
assert.deepEqual([lista.x, lista.l, lista.a, lista.cor, lista.dados], [-30, 40, 160, null, { itens: [['a', true]] }])
const sec = pc(1, 0, 0, 400, 400, 'secao'), a = pc(2, 10, 10), b = pc(3, 350, 10)
assert.deepEqual(dentroDe(sec, [sec, a, b]).map(p => p.id), [id(2)])
const s = linhaDaSeta(pc(4, 0, 0), pc(5, 200, 0))
assert.deepEqual([s.x1, s.y1, s.x2, s.y2, s.graus], [107, 50, 193, 50, 0])
const ac = acomodar([a], [pc(6, 0, 0), pc(7, 0, 0), pc(8, 0, 0)])
assert.ok(ac.every(p => p.y >= 170)); assert.equal(new Set(ac.map(p => `${p.x},${p.y}`)).size, 3)
const q = { pecas: [a, b], setas: [[a.id, b.id]] as [string, string][] }
assert.ok(vazia(diferenca(q, { pecas: [{ ...a }, b], setas: [[a.id, b.id]] })))
const df = diferenca(q, { pecas: [{ ...a, x: 99 }, sec], setas: [[a.id, sec.id]] })
assert.deepEqual([df.mudar.map(p => p.id), df.apagar, df.ligar, df.desligar], [[a.id, sec.id], [b.id], [[a.id, sec.id]], []]) // a seta da peça apagada some com ela
console.log('mural: ok')
