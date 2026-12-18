import assert from 'node:assert/strict'
import { fatoDoDia, horaValida, linkDoTexto, minutosDe, tituloBloco, tituloDoDia } from './estudos-hoje.ts'

const f = [{ curso: 'Cardiologia', concluida_em: 'x' }, { curso: 'Python', concluida_em: 'x' }, { curso: 'Cardiologia', concluida_em: 'x' }, { curso: 'Cardiologia', concluida_em: 'x' }]
assert.deepEqual(fatoDoDia(f).map(x => x.texto), ['Concluiu 3 aulas de Cardiologia', 'Concluiu 1 aula de Python'])
assert.equal(tituloDoDia(f), 'Estudos: 4 aulas em 2 cursos')
assert.equal(tituloDoDia(f.slice(0, 1)), 'Estudos: 1 aula de Cardiologia')
assert.equal(tituloDoDia([]), null)
// O fato só leva o nome do curso e números, nada das notas.
assert.ok(fatoDoDia(f).every(x => /^Concluiu \d+ aulas? de /.test(x.texto)))

assert.equal(minutosDe('07:30:00'), 450)
assert.equal(minutosDe(null), null)
assert.equal(tituloBloco('Python', 45), 'Estudar Python · 45 min')
assert.equal(tituloBloco('Python', 120), 'Estudar Python · 2 h')
assert.equal(horaValida('19:05'), '19:05')
assert.equal(horaValida('25:00'), null)
assert.equal(horaValida('7:00'), null)

assert.equal(linkDoTexto('olha isso https://youtu.be/abc?t=1 legal'), 'https://youtu.be/abc?t=1')
assert.equal(linkDoTexto('sem link'), null)
assert.equal(linkDoTexto(42), null)
console.log('estudos-hoje ok')
