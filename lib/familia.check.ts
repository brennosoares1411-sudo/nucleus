// node lib/familia.check.ts
import assert from 'node:assert/strict'
import { lembrarEm, lerRapido, parentesDe, type Gente } from './familia.ts'

// Família: Zé + Rosa → Ana e Beto; Ana + Caio → Duda; Rosa tem pais Vô e Vó e a irmã Lia (filha de Vô); Lia → Gabi.
const g = (id: string, sexo: 'm' | 'f' | null, pai_id: string | null = null, mae_id: string | null = null, par_id: string | null = null): Gente => ({ id, nome: id, sexo, pai_id, mae_id, par_id })
const todas = [
  g('ze', 'm', null, null, 'rosa'), g('rosa', 'f', 'vo', null), g('ana', 'f', 'ze', 'rosa', 'caio'), g('beto', 'm', 'ze', 'rosa'),
  g('caio', 'm', 'sograo'), g('duda', null, 'caio', 'ana'), g('vo', 'm'), g('lia', 'f', 'vo'), g('gabi', 'f', null, 'lia'), g('sograo', 'm'), g('luca', 'm', 'caio'),
]
const de = (id: string) => Object.fromEntries(parentesDe(id, todas).map(p => [p.id, p.rotulo]))
assert.deepEqual(de('ana'), { ze: 'Pai', rosa: 'Mãe', caio: 'Par', duda: 'Filho(a)', beto: 'Irmão', vo: 'Avô', lia: 'Tia', gabi: 'Prima', sograo: 'Sogro', luca: 'Enteado' })
assert.equal(de('beto').caio, 'Cunhado')
assert.equal(de('beto').duda, 'Sobrinho(a)')
assert.equal(de('rosa').ze, 'Par') // par de um lado só também vale
assert.equal(de('caio').ze, 'Sogro')
assert.equal(de('caio').beto, 'Cunhado')
assert.equal(de('ze').caio, 'Genro')
assert.equal(de('vo').duda, undefined) // bisneto fica de fora
assert.equal(de('vo').ana, 'Neta')
assert.equal(de('luca').ana, 'Madrasta')
assert.equal(parentesDe('ana', todas).find(p => p.id === 'ze')!.papel, 'pai')
assert.equal(parentesDe('ana', todas).find(p => p.id === 'vo')!.papel, null)
assert.deepEqual(parentesDe('nada', todas), [])

// Cadastro rápido
const grupos = [{ id: 'a', nome: 'Amigos' }, { id: 'f', nome: 'Faculdade' }, { id: 'fa', nome: 'Família' }, { id: 'v', nome: 'Vôlei' }, { id: 'am', nome: 'Vida amorosa' }]
assert.deepEqual(lerRapido('Ana, amiga da faculdade, 12/03, Campinas', grupos), { nome: 'Ana', grupos: ['a', 'f'], sexo: 'f', aniversario: '1900-03-12', cidade: 'Campinas', como_conheci: [] })
assert.deepEqual(lerRapido('Lia, prima, 03/05/98', grupos)!.grupos, ['fa'])
assert.equal(lerRapido('Lia, prima', grupos)!.sexo, 'f')
assert.deepEqual(lerRapido('Rui, volei', grupos)!.grupos, ['v'])
assert.deepEqual(lerRapido('Bia, crush, Recife, festa do Leo', grupos), { nome: 'Bia', grupos: ['am'], sexo: null, aniversario: '', cidade: 'Recife', como_conheci: ['festa do Leo'] })
assert.equal(lerRapido('  ', grupos), null)

// Lembrete: o menor entre a pessoa e os grupos dela.
const gl = [{ id: 'a', lembrar_dias: 60 }, { id: 'b', lembrar_dias: 30 }, { id: 'c', lembrar_dias: null }]
assert.equal(lembrarEm({ lembrar_dias: null, grupos: ['a', 'b'] }, gl), 30)
assert.equal(lembrarEm({ lembrar_dias: 10, grupos: ['a'] }, gl), 10)
assert.equal(lembrarEm({ lembrar_dias: null, grupos: ['c'] }, gl), null)

console.log('familia: ok')
