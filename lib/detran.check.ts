import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { chanceDePassar, COTAS, filaDeErros, MODULOS, ordemOpcoes, origem, porTema, proximasDoBanco, questaoPlaca, sortearPlacas, sortearProva, sortearTreino, validarPacote, type Questao, type Resposta } from './detran.ts'
import { COM_IMAGEM, PLACAS } from './detran-placas.ts'

const banco = JSON.parse(readFileSync(new URL('../public/detran/questoes.json', import.meta.url), 'utf8')) as Questao[]
const por = new Map(banco.map(q => [q.i, q]))

// O banco: ids únicos, 1 certa e 3 erradas diferentes, tudo preenchido.
assert.equal(por.size, banco.length)
assert.equal(banco.filter(q => origem(q.i) === 'n').length, 1500)
for (const q of banco) {
  assert.ok(q.q && q.c && q.x && MODULOS.includes(q.m), q.i)
  assert.equal(new Set([q.c, ...q.e]).size, 4, q.i)
}

// Prova: 30 do Banco Nacional, sem repetir, nas cotas; outra semente dá outra prova.
for (let s = 0; s < 200; s++) {
  const ids = sortearProva(banco, s), qs = ids.map(i => por.get(i)!)
  assert.equal(new Set(ids).size, 30)
  assert.equal(new Set(qs.map(q => q.q + q.c)).size, 30)
  assert.ok(ids.every(i => origem(i) === 'n'))
  for (const m of MODULOS) assert.equal(qs.filter(q => q.m === m).length, COTAS[m])
}
assert.notDeepEqual(sortearProva(banco, 1), sortearProva(banco, 2))

// Alternativas: sempre as 4, e a certa cai em todas as posições por igual.
const pos = [0, 0, 0, 0]
for (let s = 0; s < 400; s++) for (let p = 0; p < 10; p++) { const o = ordemOpcoes(s, p); assert.deepEqual([...o].sort(), [0, 1, 2, 3]); pos[o.indexOf(0)]++ }
assert.ok(pos.every(n => n > 900 && n < 1100), String(pos))

// Treino: tema e fonte respeitados; as não vistas vêm primeiro.
const t = sortearTreino(banco, { tema: 2, fonte: 'extra', n: 20, vistas: new Set(), semente: 5 })
assert.ok(t.length === 20 && t.every(i => por.get(i)!.m === 2 && origem(i) !== 'n'))
const quase = new Set(banco.filter(q => q.i !== 'n400').map(q => q.i))
assert.equal(sortearTreino(banco, { tema: null, fonte: 'nacional', n: 5, vistas: quase, semente: 1 })[0], 'n400')
assert.deepEqual(proximasDoBanco(banco, new Set(['n1', 'n3']), 2), { ids: ['n2', 'n4'], faltam: 1498, total: 1500 })

// Placas: 4 opções diferentes, ida e volta, e a mesma questão ao refazer.
for (const k of Object.keys(PLACAS)) for (const d of ['n', 'd']) {
  const q = questaoPlaca(`p:${k}:${d}`)!
  assert.equal(new Set([q.c, ...q.e]).size, 4, q.i)
  assert.deepEqual(q, questaoPlaca(q.i))
}
assert.equal(questaoPlaca('p:X-1:n'), null)
assert.equal(new Set(sortearPlacas(Object.keys(PLACAS), 3, 20, new Set())).size, 20)
for (const q of banco) if (q.p) for (const c of q.p.split(',')) assert.ok(PLACAS[c], `${q.i} ${c}`)
for (const c of COM_IMAGEM) assert.ok(existsSync(new URL(`../public/detran/placas/${c}.png`, import.meta.url)), c)

// Fila de erros: sai com 2 acertos seguidos; errar de novo zera.
let n = 0
const r = (questao: string, certa: boolean): Resposta => ({ sessao_id: 's', ordem: n, questao, certa, marcada: certa ? 0 : 1, em: `2026-12-28T10:${String(n++).padStart(2, '0')}:00Z` })
const h = [r('n1', false), r('n2', false), r('n3', true), r('n1', true), r('n2', true), r('n1', false), r('n2', true), r('n1', true)]
assert.deepEqual(filaDeErros(h), [{ questao: 'n1', acertos: 1 }])
assert.deepEqual(filaDeErros([...h].reverse()), [{ questao: 'n1', acertos: 1 }]) // a ordem de chegada não importa
assert.deepEqual(porTema([r('n1', true), r('n1', false)], i => por.get(i)?.m), [{ m: 1, certas: 1, total: 2 }])

// Chance de passar: precisa de 10 por tema; quem acerta tudo passa, quem erra metade não.
assert.equal(chanceDePassar(h, banco).pronta, false)
const serie = (k: number, f: (i: number) => boolean) => MODULOS.flatMap(m => banco.filter(q => origem(q.i) === 'n' && q.m === m).slice(0, k).map((q, i) => ({ ...r('x', f(i)), questao: q.i })))
const c = (rs: Resposta[]) => { const x = chanceDePassar(rs, banco); assert.ok(x.pronta); return x }
assert.ok(c(serie(40, () => true)).pct > 95)
assert.ok(c(serie(40, i => i % 2 === 0)).pct < 15)
assert.ok(c(serie(40, i => i % 3 > 0)).pct > 35 && c(serie(40, i => i % 3 > 0)).pct < 65)
assert.equal(c(serie(40, i => i % 2 === 0)).pior, 3) // mesmo acerto em todos: pesa mais o tema com mais questões

// Pacote: refaz os totais e recusa lixo.
const s = { id: '3f2b8c1e-0000-4000-8000-000000000000', modo: 'prova' as const, tema: null, iniciado_em: '2026-12-28T10:00:00Z', terminado_em: '2026-12-28T10:30:00Z', segundos: 1800, certas: 99, total: 99 }
const v = validarPacote({ sessao: s, respostas: [{ ordem: 7, questao: 'n1', marcada: 0, certa: false }, { ordem: 8, questao: 'p:A-1a:d', marcada: null, certa: true }] })
assert.deepEqual([v.sessao.certas, v.sessao.total, v.respostas[1].certa, v.respostas[1].ordem], [1, 2, false, 1])
assert.throws(() => validarPacote({ sessao: s, respostas: [{ questao: "n1'; drop", marcada: 0 }] }))
assert.throws(() => validarPacote(null))
console.log('detran ok')
