// node lib/letra-busca.check.ts
import assert from 'node:assert/strict'
import { buscaCifraClub, juntarAcordes, lerLrclib, linhasDaLetra, pedidoAcordesNaLetra, urlLrclib } from './letra-busca.ts'

assert.equal(urlLrclib('Cecília', 'Anavitória'), 'https://lrclib.net/api/search?track_name=Cec%C3%ADlia&artist_name=Anavit%C3%B3ria')
assert.equal(lerLrclib([{ instrumental: true }, { plainLyrics: 'Hoje eu acordei cedo\n\n\n\nE vi o sol [x]' }]), 'Hoje eu acordei cedo\n\nE vi o sol x')
assert.equal(lerLrclib([{ syncedLyrics: '[00:01.20] Hoje eu acordei cedo\n[00:04.00] E vi o sol nascer' }]), 'Hoje eu acordei cedo\nE vi o sol nascer')
assert.equal(lerLrclib([{ artistName: 'Outro', plainLyrics: 'letra de outra pessoa aqui' }, { artistName: 'Anavitória', plainLyrics: 'letra certa da Anavitória' }], 'Anavitoria'), 'letra certa da Anavitória')
assert.equal(lerLrclib([]), null); assert.equal(lerLrclib(null), null)

const ls = linhasDaLetra('Hoje eu acordei\nE vi o sol\n\nRefrão aqui')
assert.deepEqual(ls, ['Hoje eu acordei', 'E vi o sol', '', 'Refrão aqui'])
assert.match(pedidoAcordesNaLetra('X', 'Y', ls), /0: Hoje eu acordei\n1: E vi o sol\n2: \n3: Refrão aqui/)

const j = juntarAcordes(ls, { tom: 'G', bpm: 72, compasso: 3, intro: ['G', 'zz', 'D'], secoes: [{ nome: 'Verso', inicio: 0 }, { nome: 'Refrão', inicio: 3 }],
  linhas: ['[G]Hoje eu a[Xx]cor[D]dei', '[Em]E vi o SOL!', '', '[C]Refrão mudado'] })
assert.equal(j.letra, '# Intro\n[G] [D]\n# Verso\n[G]Hoje eu acor[D]dei\n[Em]E vi o SOL!\n\n# Refrão\nRefrão aqui')
assert.equal(j.acordes, 5); assert.equal(j.tom, 'G'); assert.equal(j.bpm, 72); assert.equal(j.compasso, 3)
// sem seções da IA: estrofes viram "Parte n"; resposta vazia mantém a letra
assert.equal(juntarAcordes(ls, null).letra, '# Parte 1\nHoje eu acordei\nE vi o sol\n\n# Parte 2\nRefrão aqui')
assert.match(buscaCifraClub('Caju', 'Liniker'), /q=Caju%20Liniker$/)
import { lerBuscaLrclib, temLetraEm } from './letra-busca.ts'
assert.match(pedidoAcordesNaLetra('X', 'Y', ['a'], 'Am'), /"X" de Y, no tom Am/)
const ac = lerBuscaLrclib([{ trackName: 'Caju', artistName: 'Liniker', duration: 200 }, { trackName: 'caju', artistName: 'LINIKER' }, { trackName: 'Solo', artistName: 'X', instrumental: true }, { a: 1 }])
assert.deepEqual(ac, [{ titulo: 'Caju', artista: 'Liniker', duracao: 200 }])
assert.ok(temLetraEm(ac, 'Caju', 'Liniker, Outro')); assert.ok(!temLetraEm(ac, 'Caju (Ao Vivo)', 'Liniker'))
console.log('letra-busca ok')
