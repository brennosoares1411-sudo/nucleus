// Rodar: node lib/diario.check.ts
import assert from 'node:assert'
import { agoraDoDiario, atalhoDeBloco, contar, crc32, docx, markdown, ordemDaHora, pedacos, retrospectiva, trecho, umAnoAntes, type Bloco } from './diario.ts'
import { sincronizar, type Linha, type Local, type Remoto, type Tabela } from './sync.ts'

// Virada do dia às 4h (horário de São Paulo, -03:00)
assert.deepEqual(agoraDoDiario(new Date('2026-12-10T02:30:00-03:00')), { data: '2026-12-09', hora: '02:30' })
assert.deepEqual(agoraDoDiario(new Date('2026-12-10T04:00:00-03:00')), { data: '2026-12-10', hora: '04:00' })
assert.ok(ordemDaHora('01:00') > ordemDaHora('23:00'))
assert.equal(umAnoAntes('2028-02-29'), '2027-02-28')
assert.equal(trecho('Fui à praça cedo', 'praca'), 'Fui à praça cedo')
assert.equal(trecho('nada', 'x'), null)

assert.deepEqual(pedacos('~~r~~ ==m== [site](https://a.com/x)'), [{ x: 'r', s: true }, { x: ' ' }, { x: 'm', m: true }, { x: ' ' }, { x: 'site', url: 'https://a.com/x' }])
assert.deepEqual(pedacos('a **b** *c* @[Nota](/anotacoes?n=1) 2*3'), [{ x: 'a ' }, { x: 'b', b: true }, { x: ' ' }, { x: 'c', i: true }, { x: ' ' }, { x: 'Nota', href: '/anotacoes?n=1' }, { x: ' 2*3' }])
assert.deepEqual(atalhoDeBloco('[] pão'), { t: 'todo', x: 'pão' })
assert.deepEqual(atalhoDeBloco('## Medidas'), { t: 'h', x: 'Medidas' })
assert.equal(atalhoDeBloco('-5 graus'), null)

const blocos: Bloco[] = [{ id: '1', t: 'h', x: 'Começo' }, { id: '2', t: 'li', x: 'um **dois**' }, { id: '3', t: 'li', x: 'três <&>' }, { id: '4', t: 'div', x: '' }]
assert.equal(contar(blocos).palavras, 4)
assert.equal(markdown('T', blocos, [{ titulo: 'Livro', autor: 'Ana', link: '' }]), '# T\n\n## Começo\n\n- um **dois**\n- três <&>\n\n---\n\n## Referências\n\n1. Livro. Ana\n')
assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926)
const word = new TextDecoder().decode(docx('T', blocos))
assert.ok(word.startsWith('PK') && word.includes('três &lt;&amp;&gt;') && word.includes('<w:b/>'))

const r = retrospectiva('2026', [
  { id: 'a', data: '2026-03-01', hora: '10:00', texto: 'bom dia', fotos: ['f1'] }, { id: 'b', data: '2026-03-02', hora: '10:00', texto: 'x', fotos: [] },
  { id: 'c', data: '2025-03-02', hora: '10:00', texto: 'fora', fotos: [] },
], [{ id: '2026-03-01', humor: 5 }, { id: '2026-03-03', humor: 2 }, { id: '2026-06-01', humor: null }])
assert.deepEqual([r.dias, r.registros, r.fotos, r.sequencia, r.contagem], [3, 2, 1, 3, [0, 1, 0, 0, 1]])
assert.equal(r.marcantes[0].data, '2026-03-01')

// ---------- Sincronização com dois aparelhos ----------
let relogio = 0, ids = 0
const banco = new Map<string, Linha>()
const k = (t: Tabela, id: string) => `${t}/${id}`
const carimbar = (t: Tabela, l: Linha) => { const s: Linha = { ...Object.fromEntries(Object.entries(l).filter(([c]) => !c.startsWith('_'))), id: l.id, atualizado_em: String(++relogio) }; banco.set(k(t, l.id), s); return { ...s } }
const remoto: Remoto = {
  listar: async t => [...banco].filter(([c]) => c.startsWith(`${t}/`)).map(([, v]) => ({ ...v })),
  obter: async (t, id) => banco.has(k(t, id)) ? { ...banco.get(k(t, id))! } : null,
  inserir: async (t, l) => banco.has(k(t, l.id)) ? null : carimbar(t, l),
  atualizar: async (t, l, rev) => banco.get(k(t, l.id))?.atualizado_em === rev ? carimbar(t, l) : null,
  apagar: async (t, id, rev) => banco.get(k(t, id))?.atualizado_em === rev && banco.delete(k(t, id)),
}
function aparelho() {
  const m = new Map<string, Linha>()
  const local: Local = {
    todas: async t => [...m].filter(([c]) => c.startsWith(`${t}/`)).map(([, v]) => ({ ...v })),
    mudar: async (t, id, f) => { const n = f(m.get(k(t, id))); if (n === null) m.delete(k(t, id)); else if (n) m.set(k(t, id), n) },
  }
  const editar = (id: string, c: object) => { const a = m.get(k('registros', id)); m.set(k('registros', id), { ...a, id, ...c, _rev: a?._rev ?? null, _v: (a?._v ?? 0) + 1, _sujo: true }) }
  return { local, editar, ver: () => [...m.values()].map(l => l.texto).sort(), um: (id: string) => m.get(k('registros', id)), sync: () => sincronizar(local, remoto, () => `copia${++ids}`) }
}
const pc = aparelho(), cel = aparelho()

pc.editar('1', { texto: 'original' }); await pc.sync(); await cel.sync()
assert.deepEqual(cel.ver(), ['original'])

// os dois editam sem internet: as duas versões ficam, nos dois aparelhos
pc.editar('1', { texto: 'do pc' }); cel.editar('1', { texto: 'do celular' })
await pc.sync(); await cel.sync(); await pc.sync()
const esperado = ['(cópia de outro aparelho)\ndo celular', 'do pc']
assert.deepEqual(cel.ver(), esperado); assert.deepEqual(pc.ver(), esperado)

// sincronizar de novo não duplica
await cel.sync(); assert.equal(banco.size, 2)

// apagar num, editar no outro: a edição ganha
pc.editar('1', { _apagado: true }); pc.um('1')!._apagado = true; cel.editar('1', { texto: 'editado depois' })
await cel.sync(); await pc.sync()
assert.ok(pc.ver().includes('editado depois'))

// apagar de verdade some nos dois
pc.editar('1', {}); pc.um('1')!._apagado = true; await pc.sync(); await cel.sync()
assert.equal(cel.um('1'), undefined)

// resposta perdida: o banco já tem igual, não vira cópia
cel.editar('9', { texto: 'uma vez' }); carimbar('registros', { id: '9', texto: 'uma vez' }); await cel.sync()
assert.equal(cel.ver().filter(t => String(t).includes('uma vez')).length, 1)

// editar enquanto sobe não perde a edição nova
cel.editar('7', { texto: 'v1' })
const inserir = remoto.inserir
remoto.inserir = async (t, l) => { const s = await inserir(t, l); cel.editar('7', { texto: 'v2' }); return s }
await cel.sync(); remoto.inserir = inserir
assert.equal(cel.um('7')!._sujo, true)
await cel.sync(); assert.equal(banco.get('registros/7')!.texto, 'v2')

console.log('diario ok')
