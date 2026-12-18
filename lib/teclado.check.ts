// node lib/teclado.check.ts
import assert from 'node:assert/strict'
import { comVolta, estrelasDe, passoFeito, passosDaAula, progressoValido, duracoesDoToque, melodiaGravada, moverTroca, trocarMelodia, acordeEm, acordeFinal, dedos, duracoesValidas, facil, janela, lerCifra, lerDuracoes, linhaDoTempo, melodiaValida, posicaoNoLaco, segPorBatida, subir, toques, totalDe, trechosDe, type Opcoes } from './teclado.ts'
import { EXEMPLO } from './teclado-exemplo.ts'

// cifra → acordes e seções
const c = lerCifra(EXEMPLO.letra)
assert.equal(c.acordes.length, 22)
assert.deepEqual(c.secoes.map(s => [s.nome, s.k0]), [['Parte A', 0], ['Parte B', 7], ['Parte A (volta)', 15]])
assert.equal(c.linhas.filter(l => l.tipo === 'secao').length, 3)
assert.deepEqual(lerCifra('[Xyz]oi [C]lá').acordes, ['C'], 'colchete que não é acorde vira texto')

// tempo: durações e linha do tempo
const dur = duracoesValidas(EXEMPLO.duracoes, c.acordes.length, 4)
const ev = linhaDoTempo(c.acordes, dur)
const mel = melodiaValida(EXEMPLO.melodia)
assert.equal(totalDe(ev, mel), 48)
assert.equal(ev[7].b, 16)
assert.deepEqual(duracoesValidas([3, 'x', 0.2, 2.3], 5, 4), [3, 4, 4, 2.5, 4])
assert.deepEqual(lerDuracoes('4 2, 2;1'), [4, 2, 2, 1])
const tr = trechosDe(c, ev, 48)
assert.deepEqual(tr.map(t => [t.nome, t.ini, t.fim]), [['Parte A', 0, 16], ['Parte B', 16, 32], ['Parte A (volta)', 32, 48], ['Inteira', 0, 48]])
assert.deepEqual(trechosDe(lerCifra('[C]a [G]b'), linhaDoTempo(['C', 'G'], [4, 4]), 8).map(t => t.nome), ['Inteira'])
assert.equal(acordeEm(ev, 0), 0)
assert.equal(acordeEm(ev, 5.9), 1)
assert.equal(acordeEm(ev, 16), 7)
assert.equal(acordeEm(ev, -1), -1)
assert.equal(segPorBatida(96, 0.5), 1.25)
assert.equal(posicaoNoLaco(2, 4, 16, 32), -2, 'contando')
assert.equal(posicaoNoLaco(4, 4, 16, 32), 16)
assert.equal(posicaoNoLaco(25, 4, 16, 32), 21, 'segunda volta')
assert.equal(subir(0.6), 0.65)
assert.equal(subir(0.98), 1)

// melodia limpa
assert.deepEqual(melodiaValida([{ b: 2, d: 1, n: 60 }, { b: 1, d: 0.1, n: 62, dedo: 9 }, { b: 0, d: 1, n: 200 }]), [{ b: 1, d: 0.25, n: 62 }, { b: 2, d: 1, n: 60 }])

// versão fácil e transposição
assert.equal(facil('C7M'), 'C')
assert.equal(facil('Am7'), 'Am')
assert.equal(facil('G7sus4'), 'G')
assert.equal(facil('C/E'), 'C')
assert.equal(facil('Bm7(b5)'), 'Bdim')
assert.equal(facil('Cmaj7'), 'C')
assert.equal(acordeFinal('C7M', 2, false), 'D7M')
assert.equal(acordeFinal('Am7', -2, true), 'Gm')
assert.equal(acordeFinal('F6', 0, false), 'F6')

// acordes → notas
const base: Opcoes = { modo: 'acordes', nivel: 1, arpejo: false, comAcordes: false, transp: 0, facil: true, porCompasso: 4 }
const n1 = toques(ev, mel, base)
assert.ok(n1.every(t => t.mao === 'd'))
assert.equal(n1.filter(t => t.b === 0).map(t => t.n % 12).sort((a, b) => a - b).join(), '0,4,7', 'C fácil: dó mi sol')
const n2 = toques(ev, mel, { ...base, nivel: 2 })
const baixos = n2.filter(t => t.mao === 'e')
assert.equal(baixos.length, 22)
assert.ok(baixos.every(t => t.n >= 36 && t.n <= 47))
assert.equal(baixos.find(t => t.b === 6)!.n % 12, 0, 'C fácil tira o baixo em Mi')
assert.equal(toques(ev, mel, { ...base, nivel: 2, facil: false }).find(t => t.mao === 'e' && t.b === 6)!.n % 12, 4, 'C/E original: baixo Mi')
const n3 = toques(ev.slice(0, 1), [], { ...base, nivel: 3 })
assert.deepEqual(n3.filter(t => t.mao === 'e').map(t => t.b), [0, 2], 'baixo no 1 e no 3')
assert.equal(new Set(n3.filter(t => t.mao === 'd').map(t => t.b)).size, 4, 'acorde em cada tempo')
const arp = toques(ev.slice(0, 1), [], { ...base, arpejo: true })
assert.equal(arp.filter(t => t.mao === 'd').length, 8, 'colcheias em 4 tempos')
const m = toques(ev, mel, { ...base, modo: 'melodia', transp: 2 })
assert.equal(m.length, 42)
assert.equal(m[0].n, 62, 'melodia transposta')
const mc = toques(ev, mel, { ...base, modo: 'melodia', comAcordes: true })
assert.ok(mc.filter(t => t.mao === 'e').every(t => t.n < 60), 'acordes da esquerda abaixo do Dó central')
// encadeamento: acordes seguidos ficam perto (a mão quase não anda)
const tops = ev.map(e => n1.filter(t => t.b === e.b && t.mao === 'd').map(t => t.n)).map(ns => Math.max(...ns))
assert.ok(tops.every((t, i) => i === 0 || Math.abs(t - tops[i - 1]) <= 7))

// inversões e dedos
assert.deepEqual(dedos([60, 64, 67], 0, 'd'), [1, 3, 5])
assert.deepEqual(dedos([64, 67, 72], 0, 'd'), [1, 2, 5], '1ª inversão')
assert.deepEqual(dedos([55, 60, 64], 0, 'd'), [1, 3, 5], '2ª inversão')
assert.deepEqual(dedos([43, 48, 52], 0, 'e'), [5, 2, 1])
assert.deepEqual(dedos([60, 64, 67, 71], 0, 'd'), [1, 2, 3, 5])

// janela do teclado
assert.deepEqual(janela([60, 69]), [48, 72])
assert.deepEqual(janela([40, 79]), [36, 84])
assert.deepEqual(janela([]), [48, 72])

assert.deepEqual(n1.filter(t => t.b === 0).map(t => t.dedo), [1, 3, 5], 'dedos no acorde')
assert.equal(m[0].dedo, 1, 'dedo da melodia')

// T2: marcar no ritmo, arrastar e gravar melodia
assert.deepEqual(duracoesDoToque([0.1, 4.2, 5.9, 8.4], [4, 4, 4, 4, 4]), [4, 2, 2.5, 4, 4])
assert.deepEqual(duracoesDoToque([3], [4, 4]), [4, 4], 'um toque só não muda nada')
assert.deepEqual(moverTroca([4, 4, 4], 1, 3), [3, 5, 4])
assert.deepEqual(moverTroca([4, 4, 4], 1, 9), [7.5, 0.5, 4], 'não passa do fim do acorde')
assert.deepEqual(moverTroca([4, 4, 4], 2, 2), [4, 0.5, 7.5], 'não passa do começo do anterior')
assert.deepEqual(moverTroca([4, 4], 0, 1), [4, 4])
const grav = melodiaGravada([{ b0: 16.1, b1: 16.6, n: 67 }, { b0: 17.02, b1: 19, n: 65 }, { b0: 15, b1: 15.5, n: 60 }, { b0: 31.9, b1: 40, n: 62 }], 16, 32)
assert.deepEqual(grav, [{ b: 16, d: 0.5, n: 67 }, { b: 17, d: 2, n: 65 }], 'fora do trecho fica de fora')
assert.deepEqual(trocarMelodia([{ b: 0, d: 1, n: 60 }, { b: 16, d: 1, n: 70 }], grav, 16, 32).map(n => n.b), [0, 16, 17])

// T3: aula e progresso
const pas = passosDaAula(n2, 0, 16)
assert.equal(pas.length, 7, 'um passo por acorde da Parte A')
assert.equal(pas[0].notas.length, 4, 'acorde + baixo')
assert.ok(passoFeito(pas[0], [48, 64, 67, 72]), 'oitava livre')
assert.ok(!passoFeito(pas[0], [64, 67]))
assert.equal(passosDaAula(m, 16, 32).length, 14, 'melodia da Parte B nota a nota')
assert.deepEqual([0, 0.5, 0.6, 0.75, 0.9, 1].map(x => estrelasDe(x)), [0, 1, 2, 3, 4, 5])
const pg = comVolta(comVolta({}, 'Parte B', 0.6, '2026-12-18'), 'Parte B', 0.55, '2026-12-19')
assert.deepEqual(pg, { 'Parte B': { melhor: 0.6, voltas: 2, em: '2026-12-19' } })
assert.deepEqual(progressoValido({ a: { melhor: 2, voltas: 1 }, b: { melhor: 0.5, voltas: 3, em: 'x' } }), { b: { melhor: 0.5, voltas: 3, em: '' } })
assert.deepEqual(progressoValido([1]), {})

console.log('teclado ok')
