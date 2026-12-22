// node lib/aula.check.ts
import assert from 'node:assert/strict'
import * as A from './aula.ts'
import { lerCifra, linhaDoTempo, totalDe, trechosDe } from './teclado.ts'

const e = A.lerEstrutura({ titulo: 'Cecília', artista: 'X', tipo: 'tutorial', tom: 'C', bpm: 60, compasso: 4, partes: [{ nome: 'Verso', inicio: 10, fim: 26 }, { nome: 'Refrão', inicio: '30,5', fim: 200 }, { nome: 'Refrão', inicio: 90, fim: 100 }, { nome: 'x', inicio: 5, fim: 6 }] }, 'v')!
assert.deepEqual(e.partes.map(p => [p.nome, p.t0, p.t1]), [['Verso', 10, 26], ['Refrão', 30.5, 120.5], ['Refrão 2', 90, 100]])
assert.equal(A.lerEstrutura({ partes: [] }, 'v'), null)
assert.deepEqual(['1:30', '0:05,5', '1:02:03', 12.5, '12', 'x'].map(A.segundos), [90, 5.5, 3723, 12.5, 12, NaN])
const fora = { duracao: '2:00', partes: [{ nome: 'A', inicio: '1:30', fim: '2:20' }, { nome: 'B', inicio: '2:10', fim: '2:40' }] }
assert.deepEqual(A.lerEstrutura(fora, 'v')!.partes.map(p => [p.t0, p.t1]), [[90, 120]], 'nada passa do fim do vídeo')
assert.deepEqual(A.lerEstrutura(fora, 'v', 150)!.partes.map(p => [p.t0, p.t1]), [[90, 140], [130, 150]], 'a duração real manda')

// tempos do trecho, 60 bpm: um segundo é uma batida
const txt = { titulo: 'T', ritmo: 'r', dedos: 'd', trava: 't' }
const r = { bpm: 60, acordes: [{ t: 0, acorde: 'C' }, { t: 4.1, acorde: 'Am' }, { t: 8, acorde: 'zzz' }, { t: 8, acorde: 'F' }, { t: 12, acorde: 'G' }], melodia: [{ t: 0, d: 1, n: 67 }, { t: 1, d: 3, n: 64 }, { t: 1, d: 1, n: 60 }, { t: 99, d: 1, n: 60 }], esquerda: [{ t: 0, d: 2, n: 48 }], textos: { acordes: txt, melodia: { titulo: 'só título' } } }
const l = A.lerParteIA(r, { t0: 10, t1: 26 }, 90, 4)!
assert.deepEqual(l.acordes, ['C', 'Am', 'F', 'G']); assert.deepEqual(l.duracoes, [4, 4, 4, 4]); assert.deepEqual(l.tempos, [10, 14.1, 18, 22])
assert.deepEqual(l.melodia.map(n => [n.b, n.n]), [[0, 67], [1, 64]]); assert.equal(l.esquerda.length, 1); assert.deepEqual(Object.keys(l.textos), ['acordes'])
// a IA contou do começo do vídeo
const abs = A.lerParteIA({ ...r, acordes: [{ t: 30, acorde: 'C' }, { t: 34, acorde: 'F' }], melodia: [{ t: 31, d: 1, n: 60 }] }, { t0: 30, t1: 40 }, 60, 4)!
assert.deepEqual(abs.tempos, [30, 34]); assert.equal(abs.melodia[0].b, 1)
// entrada antes do primeiro acorde
const ent = A.lerParteIA({ bpm: 60, acordes: [{ t: 2, acorde: 'C' }, { t: 6, acorde: 'F' }], melodia: [{ t: 1, d: 1, n: 60 }, { t: 2, d: 1, n: 62 }] }, { t0: 0, t1: 10 }, 60, 4)!
assert.equal(ent.duracoes[0], 8); assert.ok(ent.melodia.length === 2 && ent.melodia[0].b < ent.melodia[1].b)
assert.equal(A.lerParteIA({ acordes: [] }, { t0: 0, t1: 9 }, 60, 4), null)

// encaixar fora de ordem e reler
const nomes = ['Verso', 'Refrão'], vazio = { letra: '', duracoes: [], melodia: [], esquerda: [] }
const ref = { acordes: ['F', 'G'], duracoes: [4, 4], melodia: [{ b: 0, d: 1, n: 72 }], esquerda: [], batidas: 8 }
let m = A.encaixarParte(vazio, nomes, 1, ref); m = A.encaixarParte(m, nomes, 0, l)
assert.deepEqual(lerCifra(m.letra).acordes, ['C', 'Am', 'F', 'G', 'F', 'G']); assert.deepEqual(lerCifra(m.letra).secoes.map(s => s.nome), nomes)
assert.deepEqual(m.melodia.map(n => n.b), [0, 1, 16])
const de = A.encaixarParte(m, nomes, 0, { ...ref, melodia: [] })
assert.deepEqual(de.melodia.map(n => [n.b, n.n]), [[8, 72]]); assert.deepEqual(de.duracoes, [4, 4, 4, 4])

// vídeo e batidas vão e voltam
const ev = linhaDoTempo(lerCifra(m.letra).acordes, m.duracoes), tr = trechosDe(lerCifra(m.letra), ev, totalDe(ev, m.melodia))[0]
const mk = A.marcasDe({ t0: 10, t1: 26, tempos: l.tempos }, ev, tr)
assert.equal(A.batidaEm(mk, 10), 0); assert.equal(A.batidaEm(mk, 18), 8); assert.ok(Math.abs(A.batidaEm(mk, A.segundoEm(mk, 5.5)) - 5.5) < 1e-9)

// passos
const mu = { ev, melodia: m.melodia, esquerda: m.esquerda, compasso: 4 }
assert.ok(A.notasDoPasso(mu, tr, 0, true, 0).every(t => t.mao === 'e')); assert.deepEqual(A.notasDoPasso(mu, tr, 0, false, 0).map(t => t.n), [48])
assert.ok(A.notasDoPasso(mu, tr, 1, true, 0).every(t => t.mao === 'd' && t.dedo)); assert.equal(new Set(A.notasDoPasso(mu, tr, 2, true, 0).map(t => t.mao)).size, 2)
assert.ok(A.notasDoPasso({ ...mu, melodia: [], esquerda: [] }, tr, 0, true, 0).every(t => t.mao === 'd'))
assert.deepEqual(A.melodiaFacil([{ b: 0, d: .5, n: 60 }, { b: .5, d: .5, n: 62 }, { b: 1.5, d: .5, n: 64 }]).map(n => n.b), [0, 1.5])
assert.deepEqual(A.dedosDaMelodia([60, 62, 64, 65, 67, 60].map((n, b) => ({ b, d: 1, n }))), [1, 2, 3, 4, 5, 1])
assert.deepEqual(A.contagem([{ b: 4, d: 1, n: 60, mao: 'd', v: 1 }, { b: 5.5, d: 1, n: 60, mao: 'e', v: 1 }], 0, 5, 4).map(x => x.r + (x.e ? 'E' : '') + (x.d ? 'D' : '')), ['1D', 'e', '2', 'eE', '3', 'e', '4', 'e'])
assert.equal(A.trocarAcordeNaLetra('# A\n[C]oi [x y][G]\n[Am]', 2, 'F'), '# A\n[C]oi [x y][G]\n[F]')
assert.match(A.explicacaoBase(0, 'Verso', ev.slice(0, 4), A.notasDoPasso(mu, tr, 0, true, 0), true).trava, /troca de/)

// pelo som: F no lugar do C errado, mãos separadas
const som = [53, 57, 60, 77].map(n => ({ t: 10, d: 4, n, v: .8 }))
const c = A.corrigirPeloSom([...som, { t: 11, d: 1, n: 79, v: .7 }, { t: 10, d: 1, n: 90, v: .05 }], mk, ev, tr)
assert.deepEqual(c.acordes, [{ k: 0, acorde: 'F' }]); assert.deepEqual(c.melodia.map(n => n.n), [77, 79]); assert.ok(c.esquerda.every(n => n.n < 61))
assert.equal(A.aulaValida({ partes: 1 }), null); assert.equal(A.aulaValida(JSON.parse(JSON.stringify({ versao: 1, fonte: 'tutorial', video: '622dGp2a76k', partes: e.partes })))!.partes.length, 3)
assert.deepEqual(A.lerResposta({ resposta: 'oi', teclas: [60, 'x', 200] }), { resposta: 'oi', teclas: [60] })
console.log('aula: ok')
