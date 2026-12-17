import assert from 'node:assert/strict'
import { chegouAoFim, detalhesDosVideos, diaSP, duracaoAula, duracaoIso, durTxt, emOrdem, faltaAntes, horasTxt, idDaPlaylist, itensDaPlaylist, limparTitulo, matizDe, progresso, proximaAula, relogio, segundosEstudados, sequencia } from './estudos.ts'

// duração e horas
const f = (duracao: number | null) => ({ duracao })
assert.equal(duracaoAula({ fontes: [f(2892), f(3940), f(null)] }), 3940)
assert.equal(duracaoAula({ fontes: [] }), 0)
// O mesmo professor soma (aula + pílula); entre professores, o mais longo
assert.equal(duracaoAula({ fontes: [{ duracao: 4013, professor: 'Medcel' }, { duracao: 287, professor: 'Medcel' }, { duracao: 3940, professor: 'Estratégia MED' }] }), 4300)
assert.equal(duracaoAula({ fontes: [{ duracao: 600, professor: null }, { duracao: 500, professor: null }] }), 600)
assert.equal(segundosEstudados([{ concluida_em: '2026-12-17T10:00:00Z', fontes: [f(3600)] }, { concluida_em: null, fontes: [f(9999)] }, { concluida_em: '2026-12-16T10:00:00Z', fontes: [f(600), f(1800)] }]), 5400)
assert.equal(durTxt(480), '8min'); assert.equal(durTxt(2892), '48min'); assert.equal(durTxt(3840), '1h 04min')
assert.equal(horasTxt(5400), '1,5 h'); assert.equal(horasTxt(7200), '2 h'); assert.equal(horasTxt(2052 * 3600), '2.052 h')
assert.equal(relogio(805), '13:25'); assert.equal(relogio(3940), '1:05:40'); assert.equal(relogio(-3), '0:00')

// sequência pelo dia de São Paulo (23h de SP já é o dia seguinte em UTC)
assert.equal(diaSP('2026-12-18T01:30:00Z'), '2026-12-17')
assert.equal(sequencia(['2026-12-17T12:00:00Z', '2026-12-16T12:00:00Z', '2026-12-15T12:00:00Z', '2026-12-13T12:00:00Z'], '2026-12-17'), 3)
assert.equal(sequencia(['2026-12-16T12:00:00Z', '2026-12-15T12:00:00Z'], '2026-12-17'), 2, 'hoje sem aula ainda não quebra')
assert.equal(sequencia(['2026-12-14T12:00:00Z'], '2026-12-17'), 0)
assert.equal(sequencia([], '2026-12-17'), 0)

// ordem, próxima aula e progresso
const fases = [{ id: 'f2', ordem: 1 }, { id: 'f1', ordem: 0 }]
const modulos = [{ id: 'mB', ordem: 0, fase_id: 'f2' }, { id: 'mA', ordem: 1, fase_id: 'f1' }, { id: 'mA0', ordem: 0, fase_id: 'f1' }]
const a = (id: string, modulo_id: string | null, ordem: number, feita = false) => ({ id, titulo: id, modulo_id, ordem, concluida_em: feita ? '2026-12-17T10:00:00Z' : null, requisitos: [] as string[] })
const aulas = [a('b1', 'mB', 0), a('a1', 'mA', 0), a('a0', 'mA0', 1), a('a00', 'mA0', 0), a('solta', null, 5)]
assert.deepEqual(emOrdem(aulas, modulos, fases).map(x => x.id), ['solta', 'a00', 'a0', 'a1', 'b1'])
const ord = [a('1', null, 0, true), a('2', null, 1), a('3', null, 2, true), a('4', null, 3)]
assert.equal(proximaAula(ord)?.id, '4', 'segue depois da última feita')
assert.equal(proximaAula([a('1', null, 0, true), a('2', null, 1, true)]), null)
assert.equal(proximaAula([a('1', null, 0, true), a('2', null, 1)])?.id, '2')
assert.equal(proximaAula([a('1', null, 0), a('2', null, 1, true)])?.id, '1', 'tudo depois feito: volta à primeira pendente')
assert.deepEqual(progresso(ord), { feitas: 2, total: 4, pct: 50 })
assert.deepEqual(progresso([]), { feitas: 0, total: 0, pct: 0 })
assert.deepEqual(faltaAntes({ requisitos: ['1', '2', 'x'] }, ord).map(x => x.id), ['2'])

// 90%
assert.equal(chegouAoFim(2603, 2892), true); assert.equal(chegouAoFim(2500, 2892), false); assert.equal(chegouAoFim(10, 0), false)
assert.ok(matizDe('Saúde Completa') >= 0 && matizDe('Saúde Completa') < 360); assert.equal(matizDe('x'), matizDe('x'))

// YouTube
assert.equal(idDaPlaylist('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG'), 'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG')
assert.equal(idDaPlaylist('youtube.com/watch?v=abcdefghijk&list=PLx0sYbCqOb8TBPRd'), 'PLx0sYbCqOb8TBPRd')
assert.equal(idDaPlaylist('https://youtu.be/abcdefghijk'), null)
assert.equal(duracaoIso('PT1H4M3S'), 3843); assert.equal(duracaoIso('PT48M12S'), 2892); assert.equal(duracaoIso('PT45S'), 45); assert.equal(duracaoIso('P1DT1M'), 86460); assert.equal(duracaoIso('x'), null)
const pl = { items: [
  { snippet: { title: 'Aula 1', position: 0, resourceId: { videoId: 'aaaaaaaaaaa' } }, status: { privacyStatus: 'public' } },
  { snippet: { title: 'Private video', position: 1, resourceId: { videoId: 'bbbbbbbbbbb' } } },
  { snippet: { title: 'Aula 3', position: 2, resourceId: { videoId: 'ccccccccccc' } }, status: { privacyStatus: 'private' } },
  { snippet: { title: ' Aula 4 ', position: 3, resourceId: { videoId: 'ddddddddddd' } } },
] }
assert.deepEqual(itensDaPlaylist(pl), [{ id: 'aaaaaaaaaaa', titulo: 'Aula 1', posicao: 0 }, { id: 'ddddddddddd', titulo: 'Aula 4', posicao: 3 }])
const det = detalhesDosVideos({ items: [{ id: 'aaaaaaaaaaa', contentDetails: { duration: 'PT10M' }, status: { embeddable: false } }, { id: 'ddddddddddd', contentDetails: { duration: 'PT1M5S' } }] })
assert.deepEqual(det.get('aaaaaaaaaaa'), { duracao: 600, incorporavel: false }); assert.deepEqual(det.get('ddddddddddd'), { duracao: 65, incorporavel: true })
assert.equal(limparTitulo('Estatística Básica - Aula 3: Média', 'Estatística básica'), 'Aula 3: Média')
assert.equal(limparTitulo('Aula 3', 'Outro'), 'Aula 3')

console.log('estudos ok')
