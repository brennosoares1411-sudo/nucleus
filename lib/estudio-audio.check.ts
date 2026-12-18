// node lib/estudio-audio.check.ts
import assert from 'node:assert/strict'
import { conteudoRange, duracaoTexto, escolherFormato, extensao, lerRange, MAX_TRECHO, mimeLimpo, nomeNoDrive, PEDACO, picos, proximoPedaco, rangeDoEnvio, recebido, tituloPadrao } from './estudio-audio.ts'

// Range do player
const T = 10_000_000
assert.equal(lerRange(null, T), null)
assert.deepEqual(lerRange('bytes=0-1', T), { ini: 0, fim: 1 }) // a sondagem do Safari
assert.deepEqual(lerRange('bytes=0-', T), { ini: 0, fim: MAX_TRECHO - 1 }) // limitado
assert.deepEqual(lerRange('bytes=9000000-', T), { ini: 9_000_000, fim: T - 1 })
assert.deepEqual(lerRange('bytes=100-199', T), { ini: 100, fim: 199 })
assert.deepEqual(lerRange('bytes=100-99999999', 1000), { ini: 100, fim: 999 })
assert.deepEqual(lerRange('bytes=-500', 1000), { ini: 500, fim: 999 })
assert.equal(lerRange('bytes=1000-', 1000), 'invalido')
assert.equal(lerRange('bytes=-', 1000), 'invalido')
assert.equal(lerRange('bytes=5-2', 1000), 'invalido')
assert.equal(lerRange('items=0-1', 1000), 'invalido')
assert.equal(lerRange('bytes=0-10,20-30', 1000), 'invalido')
assert.equal(conteudoRange({ ini: 0, fim: 1 }, T), 'bytes 0-1/10000000')

// Pedaços do envio
assert.equal(PEDACO % (256 * 1024), 0)
assert.ok(PEDACO < 4_400_000)
assert.deepEqual(proximoPedaco(0, 100), { ini: 0, fim: 99 })
assert.deepEqual(proximoPedaco(0, PEDACO * 2 + 5), { ini: 0, fim: PEDACO - 1 })
assert.deepEqual(proximoPedaco(PEDACO * 2, PEDACO * 2 + 5), { ini: PEDACO * 2, fim: PEDACO * 2 + 4 })
assert.equal(rangeDoEnvio({ ini: 0, fim: 9 }, 10), 'bytes 0-9/10')
assert.equal(rangeDoEnvio(null, 10), 'bytes */10')
assert.equal(recebido('bytes=0-3145727'), PEDACO)
assert.equal(recebido(null), 0)

// Picos
assert.deepEqual(picos([]), [])
const onda = Array.from({ length: 4000 }, (_, i) => Math.sin(i * 1.3) * (i < 2000 ? 0.25 : 0.5))
const p = picos(onda, 400)
assert.equal(p.length, 400)
assert.equal(Math.max(...p), 100)
assert.ok(p[50] >= 45 && p[50] <= 55, `metade do volume vira ~50 (${p[50]})`)
assert.ok(p.every(v => Number.isInteger(v) && v >= 0 && v <= 100))
assert.equal(picos([0.1, -0.2], 400).length, 2) // menos amostras que picos
assert.deepEqual(picos([0, 0, 0], 3), [0, 0, 0]) // silêncio não divide por zero

// Formatos e nomes
assert.equal(escolherFormato(t => t === 'audio/mp4'), 'audio/mp4')
assert.equal(escolherFormato(t => t.startsWith('audio/webm')), 'audio/webm;codecs=opus')
assert.equal(escolherFormato(() => { throw new Error('x') }), '')
assert.equal(mimeLimpo('audio/webm;codecs=opus'), 'audio/webm')
assert.equal(mimeLimpo(''), 'audio/mp4')
assert.equal(extensao('audio/mp4'), 'm4a')
assert.equal(extensao('audio/webm'), 'webm')
assert.equal(extensao('audio/ogg; codecs=opus'), 'ogg')
assert.equal(nomeNoDrive('0123456789abcdef', 'Neon / na: Garoa?', 'audio/mp4'), 'Neon na Garoa · 01234567.m4a')
assert.equal(nomeNoDrive('0123456789abcdef', '  ', 'audio/webm'), 'Ideia · 01234567.webm')
assert.equal(duracaoTexto(187), '3:07')
assert.equal(duracaoTexto(3723), '1:02:03')
assert.equal(duracaoTexto(null), '')
assert.equal(tituloPadrao(new Date('2026-12-19T00:40:00Z')), 'Ideia 18/12 21:40')

console.log('estudio-audio: ok')

// importar (S7)
import { mimeDoArquivo, origemDoArquivo, tituloDoArquivo } from './estudio-audio.ts'
assert.equal(mimeDoArquivo('PTT-20261201-WA0003.opus', ''), 'audio/ogg')
assert.equal(mimeDoArquivo('x.m4a', 'audio/x-m4a'), 'audio/x-m4a')
assert.equal(mimeDoArquivo('beat.wav', ''), 'audio/wav')
assert.equal(mimeDoArquivo('voz.mp3', 'audio/mpeg'), 'audio/mpeg')
assert.equal(mimeDoArquivo('sem-ext', ''), 'audio/mp4')
assert.equal(origemDoArquivo('PTT-20261201-WA0003.opus'), 'whats')
assert.equal(origemDoArquivo('AUD-20261201-WA0001.m4a'), 'whats')
assert.equal(origemDoArquivo('WhatsApp Audio 2026-12-01.ogg'), 'whats')
assert.equal(origemDoArquivo('refrao final.m4a'), 'importada')
assert.equal(tituloDoArquivo('refrao_final  v2.m4a'), 'refrao final v2')
assert.equal(tituloDoArquivo('.m4a'), 'Áudio importado')
assert.equal(tituloDoArquivo('PTT-20261201-WA0003.opus', new Date('2026-12-01T13:05:00Z')), 'WhatsApp · 01/12 10:05')
console.log('estudio-audio importar: ok')
