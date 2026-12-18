// node lib/teoria.check.ts
import assert from 'node:assert/strict'
import { campo, depoisDe, encadear, grauDe, intervalos, lerAcorde, sugerirTom, transpor, transporLetra, transporTom, voicing } from './teoria.ts'

// ler
assert.deepEqual(lerAcorde('G/B'), { raiz: 7, sufixo: '', baixo: 11, bemol: false })
assert.equal(lerAcorde('Bb7M')!.raiz, 10)
for (const c of ['Am', 'C7', 'F#m7(b5)', 'Dsus4', 'E7(9)', 'Cmaj7', 'C°', 'Bø', 'A5', 'C6/9', 'Eb+', 'Gadd9']) assert.ok(lerAcorde(c), c)
for (const c of ['Amor', 'Casa', 'Em cima', 'x', 'H7', '']) assert.equal(lerAcorde(c), null, c)
// intervalos
assert.deepEqual(intervalos(''), [0, 4, 7]); assert.deepEqual(intervalos('m'), [0, 3, 7])
assert.deepEqual(intervalos('7'), [0, 4, 7, 10]); assert.deepEqual(intervalos('7M'), [0, 4, 7, 11]); assert.deepEqual(intervalos('maj7'), [0, 4, 7, 11])
assert.deepEqual(intervalos('m7(b5)'), [0, 3, 6, 10]); assert.deepEqual(intervalos('ø'), [0, 3, 6, 10]); assert.deepEqual(intervalos('dim7'), [0, 3, 6, 9])
assert.deepEqual(intervalos('9'), [0, 4, 7, 10, 14]); assert.deepEqual(intervalos('add9'), [0, 4, 7, 14]); assert.deepEqual(intervalos('6/9'), [0, 4, 7, 9, 14])
assert.deepEqual(intervalos('sus4'), [0, 5, 7]); assert.deepEqual(intervalos('m6'), [0, 3, 7, 9])
// transpor
assert.equal(transpor('F/A', 1), 'F#/A#'); assert.equal(transpor('F/A', 1, true), 'Gb/Bb')
assert.equal(transpor('Am7', -2), 'Gm7'); assert.equal(transpor('Bb', 2), 'C'); assert.equal(transpor('Refrão', 3), 'Refrão')
assert.equal(transporTom('Am', 3), 'Cm'); assert.equal(transporTom('C', 5), 'F'); assert.equal(transporTom('D', 1), 'Eb')
assert.equal(transporLetra('[Am]A cidade [F]luz\nsem acorde', 2), '[Bm]A cidade [G]luz\nsem acorde')
// campo de Lá menor com o V harmônico
assert.deepEqual(campo('Am').map(g => g.acorde), ['Am', 'Bdim', 'C', 'Dm', 'E', 'F', 'G'])
assert.deepEqual(campo('C').map(g => g.grau), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])
assert.deepEqual(campo('F').map(g => g.acorde), ['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'Edim'])
assert.equal(campo('C')[4].funcao, 'tensao'); assert.equal(campo(null).length, 0)
// graus
assert.deepEqual(grauDe('Am7', 'C'), { grau: 'vi7', funcao: 'casa' })
assert.deepEqual(grauDe('G7', 'C'), { grau: 'V7', funcao: 'tensao' })
assert.deepEqual(grauDe('E7', 'Am'), { grau: 'V7', funcao: 'tensao' })
assert.deepEqual(['Am', 'Dm', 'F', 'C', 'G', 'Bdim', 'Em'].map(a => grauDe(a, 'Am')!.grau), ['i', 'iv', 'VI', 'III', 'VII', 'ii°', 'v'])
assert.deepEqual(grauDe('Bb', 'C'), { grau: 'bVII', funcao: 'fora' })
assert.deepEqual(grauDe('D', 'C'), { grau: 'II', funcao: 'fora' })
assert.deepEqual(grauDe('C/E', 'C'), { grau: 'I/III', funcao: 'casa' })
assert.deepEqual(grauDe('Bm7(b5)', 'C'), { grau: 'viiø7', funcao: 'tensao' })
assert.deepEqual(depoisDe('G', 'C').map(g => g.acorde), ['C', 'Am', 'F'])
assert.deepEqual(depoisDe('E', 'Am').map(g => g.acorde), ['Am', 'F'])
assert.deepEqual(depoisDe('Dm', 'Am').map(g => g.acorde), ['E', 'Am', 'G', 'Bdim'])
assert.deepEqual(depoisDe('Am7', 'C').map(g => g.acorde), ['F', 'Dm', 'G', 'Em'])
// palpite de tom
assert.equal(sugerirTom(['C', 'G', 'Am', 'F', 'C']), 'C')
assert.equal(sugerirTom(['Am', 'F', 'C', 'E', 'Am']), 'Am')
assert.equal(sugerirTom([]), null)
// voicing perto do anterior
const c = voicing('C')!
assert.deepEqual(c.mao, [60, 64, 67]); assert.equal(c.baixo, 36)
const [v1, v2] = encadear(['C', 'F'])
assert.deepEqual(v2!.mao, [60, 65, 69]) // F na 2ª inversão, perto do C
assert.equal(v1!.baixo % 12, 0); assert.equal(v2!.baixo % 12, 5)
assert.equal(voicing('G/B')!.baixo % 12, 11)
assert.ok(voicing('C9')!.mao.length <= 4)
assert.equal(voicing('Amor'), null)
console.log('teoria: ok')

// cifra colada alinhada
const { converterCifra, linhaDeAcordes } = await import('./cifra-site.ts')
assert.ok(linhaDeAcordes('Am      F    C   G')); assert.ok(linhaDeAcordes('| Am | F | x2')); assert.ok(!linhaDeAcordes('A cidade apaga'))
assert.equal(converterCifra('Am            F\nA cidade apaga a luz devagar'), '[Am]A cidade apaga [F]a luz devagar')
assert.equal(converterCifra('[Intro] Am  F  C  G\n\n[Refrão]\nC          G\nVolta pra casa\n   Am\nQue a noite'), '# Intro\n[Am] [F] [C] [G]\n\n# Refrão\n[C]Volta pra c[G]asa\nQue [Am]a noite')
assert.equal(converterCifra('Refrão:\nC\nVolta'), '# Refrão\n[C]Volta')
assert.equal(converterCifra('e|---0---|\nB|---1---|\nAm\nOi'), '[Am]Oi')
assert.equal(converterCifra('      G\nOi'), 'Oi    [G]')
assert.equal(converterCifra('[Am]Já em ChordPro'), '[Am]Já em ChordPro')
console.log('cifra-site: ok')

const { pedacos } = await import('./cifra-linha.ts')
assert.deepEqual(pedacos('[Am]A cidade [F]luz').map(p => [p.texto, p.acorde, p.silaba]), [['A', 'Am', true], [' ', '', false], ['ci', '', true], ['da', '', true], ['de', '', true], [' ', '', false], ['luz', 'F', true]])
assert.deepEqual(pedacos('Oi [G]').map(p => [p.pos, p.texto, p.acorde]), [[0, 'Oi', ''], [2, ' ', ''], [3, '', 'G']])
assert.deepEqual(pedacos('ca[D]sa').map(p => p.texto), ['ca', 'sa'])
assert.deepEqual(pedacos('').length, 0)
console.log('cifra-linha: ok')
