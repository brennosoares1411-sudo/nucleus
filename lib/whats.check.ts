// node lib/whats.check.ts
import assert from 'node:assert/strict'
import { zipSync, strToU8, inflateSync } from 'fflate'
import { agrupar, faixaDaEntrada, indiceZip, lerAudio, lerConversa, lerTextos, montarItens, pedidoTextos } from './whats.ts'

const ios = `[18/12/2026, 21:40:05] Eu: \u200eAs mensagens são protegidas com a criptografia de ponta a ponta.
[18/12/2026, 21:41:05] Eu: primeira linha
segunda linha
[3/1/2026, 10:00:00] : sem autor
\u200e[18/12/2026, 21:42:00] Eu: \u200e<anexado: 00000012-AUDIO-2026-12-18-21-42-00.opus>
\u200e[18/12/2026, 21:43:00] Eu: olha isso \u200e<anexado: 00000013-VIDEO-2026-12-18-21-43-00.mp4>
[18/12/2026, 21:44:00] Eu: \u200eáudio ocultado
[18/12/2026, 21:45:00] Eu: \u200e<anexado: 00000014-AUDIO-2026-12-18-21-45-00.opus>
[18/12/2026, 21:46:00] Eu: ideia: beat às 10:30`
const c = lerConversa(ios)
assert.equal(c.audiosFora, 1)
assert.equal(c.mensagens[0].texto, 'primeira linha\nsegunda linha')
assert.equal(c.mensagens[0].em, new Date(2026, 11, 18, 21, 41, 5).toISOString())
assert.equal(c.mensagens.at(-1)!.texto, 'ideia: beat às 10:30')
const arqs = ['00000012-AUDIO-2026-12-18-21-42-00.opus', '00000013-VIDEO-2026-12-18-21-43-00.mp4', 'PTT-20250102-WA0001.opus', '_chat.txt']
const m = montarItens(c.mensagens, arqs, c.audiosFora)
assert.equal(m.audiosFora, 2)
assert.deepEqual(m.itens.map(i => i.tipo), ['audio', 'texto', 'audio', 'video', 'texto', 'texto'])
assert.equal(new Set(m.itens.map(i => i.k)).size, 6)
// exportar de novo renumera os anexos; a marca não muda
const de = montarItens(lerConversa(ios.replaceAll('00000012-', '00000099-')).mensagens, ['00000099-AUDIO-2026-12-18-21-42-00.opus']).itens.find(i => i.tipo === 'audio')!
assert.ok(m.itens.some(i => i.k === de.k))

const and = lerConversa('18/12/2026 21:40 - As mensagens e ligações são protegidas\n18/12/2026 21:41 - Eu: PTT-20261218-WA0001.opus (arquivo anexado)\n18/12/2026 21:42 - Eu: <Mídia oculta>\n18/12/2026 21:43 - Eu: oi')
assert.deepEqual(and.mensagens.map(x => [x.anexo, x.texto]), [['PTT-20261218-WA0001.opus', ''], [null, 'oi']])
const us = lerConversa('[12/18/26, 9:40:05\u202fPM] Me: hi\n[1/2/26, 12:05:00 AM] Me: yo').mensagens
assert.deepEqual(us.map(x => x.em), [new Date(2026, 11, 18, 21, 40, 5), new Date(2026, 0, 2, 0, 5)].map(d => d.toISOString()))

// zip: guardado e comprimido
const z = zipSync({ '_chat.txt': strToU8('olá '.repeat(50)), 'a/b.opus': [strToU8('OggS123'), { level: 0 }] })
const ler = async (a: number, b: number) => z.subarray(a, b), idx = await indiceZip(ler, z.length)
assert.deepEqual(idx.map(e => [e.nome, e.metodo]), [['_chat.txt', 8], ['a/b.opus', 0]])
for (const [i, quer] of ['olá '.repeat(50), 'OggS123'].entries()) {
  const f = await faixaDaEntrada(ler, idx[i]), b = await ler(f.ini, f.fim)
  assert.equal(new TextDecoder().decode(idx[i].metodo ? inflateSync(b) : b), quer)
}
await assert.rejects(indiceZip(async (a, b) => new Uint8Array(100).subarray(a, b), 100), /não é um \.zip/)

const t = (min: number) => new Date(Date.UTC(2026, 0, 1, 0, min)).toISOString()
const verso = 'cidade apaga luzes devagar enquanto espero teu retorno cansado'
assert.deepEqual(agrupar([{ k: 'a', em: t(0), letra: verso }, { k: 'b', em: t(5), letra: '' }, { k: 'c', em: t(60), letra: 'outra coisa' }, { k: 'd', em: t(900), letra: verso + ' agora' }]), [['a', 'b', 'd'], ['c']])
assert.equal(agrupar(Array.from({ length: 9 }, (_, i) => ({ k: `${i}`, em: t(i * 8), letra: '' }))).length, 3)

assert.ok(pedidoTextos(['a "b"']).includes('a \\"b\\"'))
assert.deepEqual(lerTextos({ itens: [{ n: 1, tipo: 'letra', titulo: 'X' }, { n: 7, tipo: 'nada' }, { n: 0, tipo: 'zzz' }] }, 3), [{ tipo: 'nota', titulo: '' }, { tipo: 'letra', titulo: 'X' }, { tipo: 'nota', titulo: '' }])
assert.equal(lerTextos('lixo', 1)[0].tipo, 'nota')
assert.deepEqual(lerAudio(null), { titulo: '', letra: '', falado: '' })
console.log('whats: ok')
