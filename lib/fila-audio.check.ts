// node lib/fila-audio.check.ts
import assert from 'node:assert/strict'
import { atraso, ErroFila, novoItem, processar, type Armazem, type ItemFila, type Rede } from './fila-audio.ts'
import { PEDACO } from './estudio-audio.ts'

type B = { size: number; slice(a: number, b: number): B; de: number }
const blob = (size: number, de = 0): B => ({ size, de, slice: (a, b) => blob(Math.min(b, size) - a, de + a) })

function armazem() {
  const itens = new Map<string, ItemFila>(), audios = new Map<string, B>()
  const a: Armazem<B> & { itens: typeof itens; audios: typeof audios } = {
    itens, audios,
    listar: async () => [...itens.values()].map(i => ({ ...i })),
    guardar: async i => { itens.set(i.id, { ...i }) },
    tirar: async id => { itens.delete(id); audios.delete(id) },
    audio: async id => audios.get(id) ?? null,
  }
  return a
}
const por = (a: ReturnType<typeof armazem>, item: ItemFila, size: number) => { a.itens.set(item.id, item); a.audios.set(item.id, blob(size)) }

/** Drive de mentira: guarda os bytes recebidos por sessão; `falhas` derruba chamadas na ordem. */
function drive(falhas: (null | 'offline' | 'sessao' | 'outro')[] = []) {
  const sessoes = new Map<string, number>(), arquivos = new Map<string, number>(), banco = new Set<string>()
  let n = 0, chamadas = 0
  const cair = () => { const f = falhas[chamadas++]; if (f) throw new ErroFila(f, f) }
  const r: Rede<B> & { sessoes: typeof sessoes; arquivos: typeof arquivos; banco: typeof banco; pedacos: number[] } = {
    sessoes, arquivos, banco, pedacos: [],
    registrar: async i => { cair(); banco.add(i.id) },
    abrirSessao: async () => { cair(); const s = `s${++n}`; sessoes.set(s, 0); return s },
    recebido: async (_i, s) => { cair(); return sessoes.get(s) ?? 0 },
    enviar: async (i, s, ini, fim, p) => {
      cair()
      assert.equal(sessoes.get(s), ini, 'pedaço fora de ordem')
      assert.equal(p.size, fim - ini + 1); assert.equal(p.de, ini)
      r.pedacos.push(p.size)
      sessoes.set(s, fim + 1)
      if (fim + 1 === i.tamanho) { arquivos.set(i.id, fim + 1); return 'pronto' }
      return 'continua'
    },
    confirmar: async i => { cair(); assert.equal(arquivos.get(i.id), i.tamanho, 'confirmou sem o arquivo inteiro') },
  }
  return r
}
const item = (id: string, tamanho: number, criada = '2026-12-18T10:00:00Z') => novoItem({ id, titulo: 'Ideia', mime: 'audio/mp4', tamanho, duracao: 10, picos: [], criada_em: criada })

// 1. Caminho feliz: três pedaços, sai da fila.
{
  const a = armazem(), d = drive(), T = PEDACO * 2 + 1000
  por(a, item('a', T), T)
  const r = await processar(a, d)
  assert.deepEqual(r.prontas, ['a'])
  assert.deepEqual(d.pedacos, [PEDACO, PEDACO, 1000])
  assert.equal(a.itens.size, 0); assert.equal(a.audios.size, 0)
  assert.ok(d.banco.has('a'))
}

// 2. Sem internet no meio: nada se perde, e a volta continua do pedaço certo.
{
  const a = armazem(), T = PEDACO * 3
  por(a, item('b', T), T)
  // registrar ok, abrir ok, 1º pedaço ok, 2º pedaço: offline
  const d = drive([null, null, null, 'offline'])
  const r1 = await processar(a, d)
  assert.equal(r1.offline, true); assert.deepEqual(r1.prontas, [])
  const salvo = a.itens.get('b')!
  assert.equal(salvo.etapa, 'enviar'); assert.equal(salvo.enviados, PEDACO); assert.equal(salvo.tentativas, 0, 'offline não conta tentativa')
  assert.ok(a.audios.has('b'), 'o áudio continua no aparelho')
  const r2 = await processar(a, d)
  assert.deepEqual(r2.prontas, ['b'])
  assert.equal(d.arquivos.get('b'), T)
}

// 3. A sessão do Drive venceu: abre outra e recomeça do zero.
{
  const a = armazem(), T = PEDACO * 2
  por(a, item('c', T), T)
  const d = drive([null, null, null, 'sessao'])
  const r1 = await processar(a, d, 1000)
  assert.deepEqual(r1.falhas, ['c'])
  const s = a.itens.get('c')!
  assert.equal(s.sessao, null); assert.equal(s.enviados, 0); assert.equal(s.tentativas, 1); assert.equal(s.proxima, 1000 + atraso(1))
  assert.equal((await processar(a, d, 1000 + 1)).prontas.length, 0, 'respeita a espera')
  assert.deepEqual((await processar(a, d, 1000 + atraso(1))).prontas, ['c'])
}

// 4. Erro comum repete com espera crescente e guarda a mensagem; o áudio fica.
{
  const a = armazem(), d = drive(['outro', 'outro'])
  por(a, item('d', 10), 10)
  await processar(a, d, 0)
  await processar(a, d, atraso(1))
  const s = a.itens.get('d')!
  assert.equal(s.tentativas, 2); assert.equal(s.erro, 'outro'); assert.equal(s.etapa, 'registrar')
  assert.ok(a.audios.has('d'))
  assert.deepEqual((await processar(a, d, atraso(1) + atraso(2))).prontas, ['d'])
}

// 5. Caiu depois do Drive receber tudo, antes de confirmar: não envia de novo.
{
  const a = armazem(), T = 500
  por(a, item('e', T), T)
  const d = drive([null, null, null, 'outro'])
  await processar(a, d, 0)
  assert.equal(a.itens.get('e')!.etapa, 'confirmar')
  const antes = d.pedacos.length
  assert.deepEqual((await processar(a, d, atraso(1))).prontas, ['e'])
  assert.equal(d.pedacos.length, antes, 'não reenviou')
}

// 6. Retomar sessão viva: pergunta ao Drive quanto chegou (o aparelho pode ter salvo menos).
{
  const a = armazem(), T = PEDACO * 2
  const i = { ...item('f', T), etapa: 'enviar' as const, sessao: 's9', enviados: 1 }
  por(a, i, T)
  const d = drive()
  d.sessoes.set('s9', PEDACO)
  assert.deepEqual((await processar(a, d)).prontas, ['f'])
  assert.deepEqual(d.pedacos, [PEDACO], 'só o que faltava')
}

// 7. Várias na fila: vão na ordem em que foram gravadas; uma falha não trava as outras.
{
  const a = armazem()
  por(a, item('g2', 10, '2026-12-18T12:00:00Z'), 10)
  por(a, item('g1', 10, '2026-12-18T11:00:00Z'), 10)
  const d = drive(['outro'])
  const r = await processar(a, d, 0)
  assert.deepEqual(r.falhas, ['g1']); assert.deepEqual(r.prontas, ['g2'])
  assert.ok(a.itens.has('g1'))
}

// 8. Áudio sumido do aparelho: fica na fila com o aviso, não quebra.
{
  const a = armazem()
  a.itens.set('h', { ...item('h', 10), etapa: 'enviar' })
  const r = await processar(a, drive(), 0)
  assert.deepEqual(r.falhas, ['h'])
  assert.match(a.itens.get('h')!.erro!, /sumiu/)
}

assert.equal(atraso(1), 5000); assert.equal(atraso(3), 20000); assert.equal(atraso(40), 30 * 60_000)
console.log('fila-audio: ok')
