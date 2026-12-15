// node lib/exif.check.ts — monta um JPEG mínimo com GPS (23°33'S, 46°38'W) e confere a leitura.
import { lerGps } from './exif.ts'
import assert from 'node:assert/strict'

const le = (n: number, b: number) => { const x = Buffer.alloc(b); b === 2 ? x.writeUInt16LE(n) : x.writeUInt32LE(n); return x }
const entrada = (tag: number, tipo: number, n: number, valor: Buffer) => Buffer.concat([le(tag, 2), le(tipo, 2), le(n, 4), valor.length < 4 ? Buffer.concat([valor, Buffer.alloc(4 - valor.length)]) : valor])
const racional = (v: [number, number][]) => Buffer.concat(v.flatMap(([a, b]) => [le(a, 4), le(b, 4)]))
// TIFF: cabeçalho(8) + IFD0(1 entrada = 2+12+4 = 18) → GPS IFD em 26
const ifdGps = 26, nGps = 4, dados = ifdGps + 2 + nGps * 12 + 4
const lat = racional([[23, 1], [33, 1], [0, 1]]), lon = racional([[46, 1], [38, 1], [0, 1]])
const tiff = Buffer.concat([
  Buffer.from('II'), le(42, 2), le(8, 4),
  le(1, 2), entrada(0x8825, 4, 1, le(ifdGps, 4)), le(0, 4),
  le(nGps, 2), entrada(1, 2, 2, Buffer.from('S\0')), entrada(2, 5, 3, le(dados, 4)), entrada(3, 2, 2, Buffer.from('W\0')), entrada(4, 5, 3, le(dados + 24, 4)), le(0, 4),
  lat, lon,
])
const app1 = Buffer.concat([Buffer.from('Exif\0\0'), tiff])
const len = Buffer.alloc(2); len.writeUInt16BE(app1.length + 2)
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), len, app1, Buffer.from([0xff, 0xd9])])
const r = await lerGps(new Blob([jpeg]))
assert.ok(r)
assert.ok(Math.abs(r![0] - -23.55) < 0.001 && Math.abs(r![1] - -46.63333) < 0.001, JSON.stringify(r))
assert.equal(await lerGps(new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])])), null)
console.log('exif ok', r)
