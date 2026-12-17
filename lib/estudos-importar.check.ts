// node lib/estudos-importar.check.ts
import assert from 'node:assert/strict'
import { contar, lerArquivos, lotes, progressoDoCurso, segundosDe } from './estudos-importar.ts'

assert.equal(segundosDe('1:06:53'), 4013)
assert.equal(segundosDe('12:05'), 725)
assert.equal(segundosDe('0:00:00'), null)
assert.equal(segundosDe('abc'), null)
assert.equal(segundosDe(undefined), null)

// saude.json: fases, matérias (módulos), aulas com vários professores, materiais da pasta e materiais gerais
const saude = {
  cursos: [{
    id: 'saude', titulo: 'Saúde Completa', matiz: 20,
    fases: [{ id: 'base', titulo: 'Ciclo básico', porque: 'A base.' }, { id: 'clinica', titulo: 'Clínica médica', porque: 'O dia a dia.' }],
    materias: [
      { slug: 'saude-cardio', titulo: 'Cardiologia', ordem: 2, fase: 'clinica', aulas: [
        { n: 26, titulo: 'Arritmias cardíacas', markdown: '', grupo: 'Bloco 3', outros: ['Bradiarritmias', 'Taquiarritmias'], videos: [
          { n: 1, subtema: 'Aula', titulo: 'Aula', url: 'https://t.me/c/1703686221/14', id: '-1001703686221/14', duracao: '1:06:53', src: '/tg/-1001703686221/14', fonte: 'Medcel' },
          { n: 2, subtema: 'Pílula', titulo: 'Pílula', url: 'https://t.me/c/1703686221/15', id: '-1001703686221/15', duracao: '0:04:47', src: '/tg/-1001703686221/15', fonte: 'Medcel' },
          { n: 1, subtema: '', titulo: 'Aula', url: 'https://t.me/c/1514247424/2', id: '-1001514247424/2', duracao: '0:50:00', src: '/tg/-1001514247424/2', fonte: 'Estratégia MED' },
        ] },
      ], materiaisGerais: [{ titulo: 'Conceitos Básicos', materiais: [{ nome: 'Física', tipo: 'pdf', caminho: 'Radiologia/1. Conceitos/Física.pdf' }] }] },
      { slug: 'saude-embrio', titulo: 'Embriologia', ordem: 1, fase: 'base', aulas: [
        { n: 1, titulo: 'Primeira semana', markdown: '', videos: [], materiais: [{ nome: 'Fecundação', tipo: 'pdf', caminho: 'Embriologia/1. Primeira Semana/' + 'x'.repeat(230) + '.pdf' }, { nome: 'Podcast', tipo: 'audio', caminho: 'Embriologia/p.mp3' }] },
      ] },
    ],
  }, { id: 'fonte-oculta', titulo: 'Só fonte', oculto: true, materias: [] }],
}
const curriculo = {
  materias: [{ slug: 'machine-learning', titulo: 'Machine Learning (SME0822)', tipo: 'aulas', ordem: 8, slides: 'materias/machine-learning/slides.pdf', guiaMarkdown: null,
    videosGerais: [{ n: 9, subtema: 'Extra', titulo: 'Palestra', url: 'https://www.youtube.com/watch?v=abcdefghijk', id: 'abcdefghijk', duracao: '0:40:00' }],
    aulas: [{ n: 1, titulo: 'Árvores', markdown: '# Árvores\nTexto $`x`$', videos: [{ n: 1, subtema: 'Aula 1', titulo: 'Decision trees', url: 'https://www.youtube.com/watch?v=zzzzzzzzzzz', id: 'zzzzzzzzzzz', duracao: '35:10' }], anexos: [{ nome: 'Notebook', url: 'https://github.com/x/y.ipynb' }, { nome: 'local', url: '/repo/x.pdf' }] }] },
  { slug: 'fundamentos-de-ciencia-de-dados', titulo: 'Fundamentos', tipo: 'guia', ordem: 1, slides: null, guiaMarkdown: 'Leia antes.', videosGerais: [], aulas: [] }],
}
const progresso = { versao: 3, feitas: ['saude-cardio/26', 'machine-learning/1', 'outra/9'], dias: ['2026-12-01', '2026-12-10'], notas: { 'saude-cardio/26': 'Rever QT longo', 'x': 'sem barra' },
  marcas: [{ id: 'm', onde: 'saude-cardio/26', video: '-1001703686221/14', t: 125.7, texto: 'Fibrilação' }], palavras: [{ id: 'p', onde: 'machine-learning/1', palavra: 'gini', como: 'impureza', criado: '' }], grifos: [{}, {}], ultimo: 'saude-cardio/26' }

const r = lerArquivos([{ nome: 'saude.json', json: saude }, { nome: 'curriculo.json', json: curriculo }, { nome: 'progresso.json', json: progresso }, { nome: 'outro.json', json: { a: 1 } }])
assert.equal(r.cursos.length, 2)
assert.deepEqual(r.avisos, ['outro.json: não reconheci este arquivo.'])
const [s, d] = r.cursos

// Saúde: fases, módulos em ordem, aulas e fontes
assert.equal(s.origem, 'trilhas:saude')
assert.equal(s.matiz, 20)
assert.deepEqual(s.fases.map(f => f.chave), ['base', 'clinica'])
assert.deepEqual(s.modulos.map(m => [m.chave, m.fase]), [['saude-embrio', 'base'], ['saude-cardio', 'clinica']])
assert.deepEqual(s.aulas.map(a => a.chave), ['saude-embrio/1', 'saude-cardio/26', 'saude-cardio/mat-0'])
const arr = s.aulas[1]
assert.equal(arr.texto, 'Bloco: Bloco 3\n\nTambém cobre: Bradiarritmias; Taquiarritmias')
assert.deepEqual(arr.fontes.map(f => [f.tipo, f.professor, f.titulo, f.ref, f.duracao]), [
  ['telegram', 'Medcel', 'Aula', '-1001703686221/14', 4013], ['telegram', 'Medcel', 'Pílula', '-1001703686221/15', 287], ['telegram', 'Estratégia MED', null, '-1001514247424/2', 3000]])
const emb = s.aulas[0].fontes
assert.deepEqual(emb.map(f => [f.tipo, f.url]), [['pdf', null], ['audio', null]])
assert.ok(emb[0].ref!.length > 200 && emb[0].ref!.endsWith('.pdf'))
assert.equal(s.aulas[2].titulo, 'Materiais: Conceitos Básicos')
assert.deepEqual(contar(s), { fases: 2, modulos: 2, aulas: 3, fontes: 6 })

// Ciência de Dados: créditos, guia, slides, aula com texto, YouTube e anexos (só links de verdade), vídeos gerais
assert.equal(d.origem, 'trilhas:dados')
assert.match(d.descricao!, /Cibele Russo/)
assert.deepEqual(d.modulos.map(m => m.titulo), ['Fundamentos', 'Machine Learning'])
assert.deepEqual(d.aulas.map(a => a.chave), ['fundamentos-de-ciencia-de-dados/guia', 'machine-learning/slides', 'machine-learning/1', 'machine-learning/gerais'])
assert.equal(d.aulas[0].texto, 'Leia antes.')
assert.deepEqual(d.aulas[1].fontes[0], { tipo: 'pdf', professor: null, titulo: 'Slides de Machine Learning (SME0822)', url: null, ref: 'repo:materias/machine-learning/slides.pdf', duracao: null, paginas: null })
const ml = d.aulas[2]
assert.equal(ml.texto, '# Árvores\nTexto $`x`$')
assert.deepEqual(ml.fontes.map(f => [f.tipo, f.titulo, f.ref, f.duracao]), [['youtube', 'Decision trees', 'zzzzzzzzzzz', 2110], ['link', 'Notebook', null, null]])

// Progresso: só o que é deste curso
assert.equal(r.progresso!.grifos, 2)
assert.equal(r.progresso!.diaFeitas, '2026-12-10')
const ps = progressoDoCurso(s, r.progresso)
assert.deepEqual(ps.feitas, ['saude-cardio/26'])
assert.deepEqual(ps.notas, [{ chave: 'saude-cardio/26', texto: 'Rever QT longo' }])
assert.deepEqual(ps.marcas, [{ chave: 'saude-cardio/26', ref: '-1001703686221/14', segundo: 125, texto: 'Fibrilação' }])
assert.equal(ps.aberto, true)
const pd = progressoDoCurso(d, r.progresso)
assert.deepEqual(pd.feitas, ['machine-learning/1'])
assert.deepEqual(pd.palavras, [{ chave: 'machine-learning/1', palavra: 'gini', significado: 'impureza', ref: null, segundo: null }])
assert.equal(pd.aberto, false)
assert.deepEqual(progressoDoCurso(s, null).feitas, [])

// Não duplica: o mesmo curso em dois arquivos entra uma vez (e ao importar de novo, a origem diz que já existe)
assert.equal(lerArquivos([{ nome: 'a', json: saude }, { nome: 'b', json: saude }]).cursos.length, 1)
assert.match(lerArquivos([{ nome: 'c.json', json: { materias: [] } }]).avisos[0], /indexar/)

// Lotes
assert.deepEqual(lotes([1, 2, 3, 4, 5], 2).map(l => l.length), [2, 2, 1])
assert.deepEqual(lotes(['a'.repeat(10), 'b'.repeat(10), 'c'], 100, 25).map(l => l.length), [2, 1])

console.log('estudos-importar ok')
