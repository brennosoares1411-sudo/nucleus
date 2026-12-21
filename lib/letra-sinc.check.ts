import assert from 'node:assert/strict'
import { escolherLetra, lerSinc, nomeLimpo, versoEm } from './letra-sinc.ts'

const lrc = '[ar:Alguém]\n[00:10.50]Primeiro\r\n[00:20.05][01:00.00]Refrão\n[00:30.123]\nsem tempo'
const v = lerSinc(lrc)
assert.deepEqual(v, [{ ms: 10500, texto: 'Primeiro' }, { ms: 20050, texto: 'Refrão' }, { ms: 30123, texto: '' }, { ms: 60000, texto: 'Refrão' }])
assert.equal(versoEm(v, 0), -1); assert.equal(versoEm(v, 10500), 0); assert.equal(versoEm(v, 25000), 1); assert.equal(versoEm(v, 9e6), 3)

assert.equal(nomeLimpo('Construção - Remastered 2006'), 'Construção'); assert.equal(nomeLimpo('Lugar (feat. Ana)'), 'Lugar'); assert.equal(nomeLimpo('Sol - Lua'), 'Sol - Lua')

const item = (duration: number, artistName: string, syncedLyrics: string | null, plainLyrics: string | null = null) => ({ duration, artistName, syncedLyrics, plainLyrics })
const outra = lrc.replace('Primeiro', 'Outra')
assert.equal(escolherLetra([item(190, 'Chico', outra), item(200, 'Chico', lrc)], 'Chico, Outro', 201000)!.versos[0].texto, 'Primeiro')
assert.equal(escolherLetra([item(200, 'Outra Pessoa', lrc)], 'Chico', 200000), null)
const plana = 'uma letra simples com mais de vinte letras'
assert.deepEqual(escolherLetra([item(300, 'Chico', lrc, plana)], 'Chico', 200000), { versos: [], texto: plana }) // duração longe: sem tempos
assert.equal(escolherLetra([{ ...item(200, 'Chico', lrc), instrumental: true }], 'Chico', 200000), null)
assert.equal(escolherLetra(null, 'Chico', 1), null)
console.log('letra-sinc.check ok')
