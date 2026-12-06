// node lib/documentos.check.ts
import assert from 'node:assert/strict'
import { avisosDeDocumentos, diasPara, lerAvisos, linkDoArquivo, porVencimento, quando, urgencia } from './documentos.ts'

const hoje = '2026-12-09'
assert.equal(diasPara('2026-12-16', hoje), 7)
assert.deepEqual(['2026-12-08', '2026-12-16', '2027-01-08', '2027-02-07', '2027-03-01'].map(d => urgencia(d, hoje)), ['vencido', 'u7', 'u30', 'u60', 'ok'])
assert.equal(quando('2026-12-10', hoje), 'vence amanhã'); assert.equal(quando('2026-12-07', hoje), 'venceu há 2 dias'); assert.equal(quando('2027-06-09', hoje), 'em 6 meses')
assert.deepEqual(lerAvisos('7, 60 30; 7'), [60, 30, 7]); assert.deepEqual(lerAvisos('0 e 999'), [])

const doc = (id: string, vence_em: string | null, avisos = [60, 30, 7]) => ({ id, nome: `Doc ${id}`, vence_em, avisos })
const dias = (n: number) => new Date(Date.parse(`${hoje}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const a = (n: number, avisos?: number[]) => avisosDeDocumentos([doc('x', dias(n), avisos)], hoje)
assert.equal(a(61).length, 0) // ainda longe
assert.match(a(60)[0].chave, /:60$/); assert.match(a(45)[0].chave, /:60$/) // dentro da faixa de 60
assert.match(a(30)[0].chave, /:30$/); assert.match(a(8)[0].chave, /:30$/); assert.match(a(7)[0].chave, /:7$/)
assert.equal(a(0)[0].titulo, 'Doc x vence hoje'); assert.match(a(0)[0].chave, /:hoje$/)
assert.match(a(-3)[0].chave, /:venceu$/); assert.equal(a(-31).length, 0)
assert.equal(a(20, [10]).length, 0); assert.match(a(9, [10])[0].chave, /:10$/) // faixas ajustadas
assert.equal(avisosDeDocumentos([doc('y', null)], hoje).length, 0) // sem vencimento não avisa
assert.equal(avisosDeDocumentos([doc('x', dias(45))], hoje)[0].chave, avisosDeDocumentos([doc('x', dias(45))], dias(3))[0].chave) // no dia 3 de novo: mesma faixa, mesma chave, aviso só uma vez

assert.deepEqual(porVencimento([doc('a', '2027-01-01'), doc('b', null), doc('c', '2026-12-01')]).map(d => d.id), ['c', 'a'])
assert.equal(linkDoArquivo({ arquivo_id: 'abc', arquivo_link: null }), 'https://drive.google.com/file/d/abc/view')
assert.equal(linkDoArquivo({ arquivo_id: 'abc', arquivo_link: 'https://x' }), 'https://x'); assert.equal(linkDoArquivo({ arquivo_id: null, arquivo_link: null }), null)
console.log('documentos.check: ok')
