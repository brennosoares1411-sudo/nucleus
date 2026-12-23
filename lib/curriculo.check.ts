// node lib/curriculo.check.ts
import assert from 'node:assert/strict'
import { aConferir, conferir, juntarRespostas, lerFrase, porNaBase, responder, dataDoCertificado, fontes, horasDoCertificado, lerAnalise, lerBase, lerCertificado, lerVersao, material, ordenar, pastaDoLink, periodo, repetidos, semContato, type Certificado } from './curriculo.ts'

const H = '2026-12-23', ler = (a: string, t: string) => lerCertificado(a, t, H)
// Textos no formato que o pdf.js devolve, com um nome fictício.
assert.deepEqual(ler('Políticas - ENAP.pdf', 'A Escola Nacional de Administração Pública - Enap certifica que\nAna Souza\nconcluiu o curso Políticas Públicas de Saúde (Turma SET/2023), com carga-\nhorária de 10 horas, início em 25/09/2023, término em 26/09/2023 e nota final\n96.43.\nDisponibilidade:\n25/09/2023 a 05/10/2023'),
  { titulo: 'Políticas Públicas de Saúde', instituicao: 'Escola Nacional de Administração Pública (ENAP)', data: '2023-09-26', horas: 10 })
assert.deepEqual(ler('Aspevtos - I.pdf', 'concluiu o curso "Aspectos operacionais I: organização de\ndocumentos", ofertado pela instituição Fundação Oswaldo\nCruz - Brasília por meio da UNA-\nSUS, com carga horária total de 10\nhoras.\nPeríodo: 27/02/2025 - 08/03/2025'),
  { titulo: 'Aspectos operacionais I: organização de documentos', instituicao: 'Fundação Oswaldo Cruz (Fiocruz)', data: '2025-03-08', horas: 10 })
assert.deepEqual(ler('Power BI - 6h - Danki Code.pdf', 'completou na data de 28/11/2023 o curso de\nCURSO DE POWER BI\ncom carga horária de 6 horas'), { titulo: 'Power BI', instituicao: 'Danki Code', data: '2023-11-28', horas: 6 })
assert.deepEqual(ler('Data Science in Python - University of Michigan.pdf', 'O c t 2 6 , 2 02 4\nData Science\num curso on-line sem créditos autorizado pela University of Michigan e ministrado\natravés do Coursera'),
  { titulo: 'Data Science in Python', instituicao: 'University of Michigan (Coursera)', data: '2024-10-26', horas: null })
assert.deepEqual(ler('UFG.pdf', 'concluiu o curso “Indicadores de Saúde”, produzido pela\nUniversidade Federal de Goiás (UFG), com carga horária de horas.\n(UFG)12345678901Ana Souza07/07/202320\nConteúdo'),
  { titulo: 'Indicadores de Saúde', instituicao: 'Universidade Federal de Goiás (UFG)', data: '2023-07-07', horas: 20 })
assert.equal(ler('Certificado - Kanban - FGV.pdf', 'com 5 hora(s).\nRio de Janeiro, quintafeira, 6 de fevereiro de 2025 .').titulo, 'Kanban')
assert.equal(ler('HPV - AVASUS.pdf', 'ofertado por Universidade Federal do Rio\nGrande do Norte').instituicao, 'Universidade Federal do Rio Grande do Norte (UFRN)')
assert.equal(dataDoCertificado('nascido em 14 de novembro de 2010. Hours titled X on 09/27/2024', H), '2024-09-27')
assert.equal(dataDoCertificado('São Paulo, Janeiro 31, 2021', H), '2021-01-31')
assert.equal(dataDoCertificado('31/02/2024 e 01/01/2030', H), null)
assert.equal(horasDoCertificado('x.pdf', 'Carga Horária: 5760:00 horas'), 5760)
assert.equal(horasDoCertificado('x.pdf', 'participated for 11.00 hours'), 11)
assert.equal(horasDoCertificado('Curso Completo - 1200h.pdf', ''), 1200)
assert.equal(horasDoCertificado('x.pdf', 'sem nada, 2023'), null)

const s = semContato('Ana Maria Souza, ana@x.com.br, (11) 91234-5678, linkedin.com/in/ana, CPF 123.456.789-01, 5.760 horas em 2023', 'Ana Maria Souza')
assert.ok(!/ana|x\.com|91234|123\.456/i.test(s), s); assert.match(s, /5\.760 horas em 2023/)
assert.equal(pastaDoLink('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrS?usp=sharing'), '1AbCdEfGhIjKlMnOpQrS')
assert.equal(periodo('2025-03', ''), 'mar/2025 – atual'); assert.equal(periodo('2024-08', '2024-12', 'en'), 'Aug 2024 – Dec 2024'); assert.equal(periodo('', '2022'), '2022')

const base = lerBase({ perfil: { nome: 'Ana Souza', email: 'ana@x.com' }, resumo: 'Analista', lixo: 1,
  experiencias: [{ id: 'e_a', cargo: 'Estagiária', empresa: 'B', inicio: '2023-01', fim: '2023-12', pontos: [{ id: 'p_a', texto: 'Treinei 20 pessoas' }] }, { id: 'e_b', cargo: 'Analista', empresa: 'A', inicio: '2024-01', fim: 'agora', pontos: [{ id: 'p_b', texto: 'Relatórios' }] }],
  habilidades: ['Excel'] })
assert.equal(base.experiencias[1].fim, ''); assert.match(base.habilidades[0].id, /^h_/); assert.deepEqual(lerBase(null).experiencias, [])
assert.deepEqual(ordenar(base.experiencias).map(e => e.id), ['e_b', 'e_a'])
const certs = [{ id: '11111111-1111-1111-1111-111111111111', titulo: 'Scrum', instituicao: 'ENAP', data: '2024-05-01', horas: 20, estado: 'certo' }] as Certificado[]
const m = material(base, certs), f = fontes(base, certs)
assert.ok(!m.texto.includes('Ana Souza') && !m.texto.includes('ana@x.com')); assert.match(m.texto, /\[c1\] Scrum/)

const a = lerAnalise({ idioma: 'English', requisitos: [{ texto: 'Scrum', situacao: 'comprova', provas: ['[c1]'] }, { texto: 'SQL', situacao: 'comprova', provas: ['zz'] }] }, m.refs, f)
assert.equal(a.idioma, 'en'); assert.deepEqual(a.requisitos.map(r => r.situacao), ['comprova', 'falta']); assert.equal(a.requisitos[0].provas[0], certs[0].id)

const bruto = { titulo: 'Analista', resumo: { texto: 'Analista', provas: ['resumo'] }, experiencias: [{ id: 'e_a', cargo: 'Diretora', empresa: 'Z', pontos: [{ texto: 'Treinei 50 pessoas', provas: ['p_a'] }, { texto: 'Relatórios', provas: ['p_b'] }, { texto: 'Treinei 20 pessoas', provas: ['p_a'] }] }], habilidades: [{ texto: 'SQL', provas: [] }], certificados: [{ id: 'c1' }, { id: 'c9' }] }
const v = lerVersao(bruto, 'pt', base, certs, m.refs, f)
assert.equal(v.experiencias.length, 2); assert.equal(v.experiencias[1].cargo, 'Estagiária') // o cargo é o da base, não o inventado
assert.equal(v.experiencias[0].pontos[0].texto, 'Relatórios') // a experiência esquecida voltou
assert.equal(v.certificados.length, 1)
const [p50, outra, p20] = v.experiencias[1].pontos
assert.match(conferir(p50, f, 'e_a')!, /50/); assert.match(conferir(outra, f, 'e_a')!, /outra experiência/); assert.equal(conferir(p20, f, 'e_a'), null)
assert.equal(conferir({ ...p50, ok: true }, f, 'e_a'), null); assert.equal(aConferir(v, f), 3)
assert.equal(lerVersao(bruto, 'en', base, certs, m.refs, f).experiencias[1].cargo, 'Diretora')
assert.equal(repetidos([{ id: '1', titulo: 'Focus on Reading', instituicao: 'X', data: null, estado: 'conferir' }, { id: '2', titulo: 'focus on reading', instituicao: 'X', data: null, estado: 'conferir' }]).get('2'), '1')

// Perguntas: a resposta vira fato na base, o requisito sobe e dá para voltar atrás.
const op = [{ rotulo: 'Sim', fato: 'Painéis em Power BI', nivel: 'comprova' }]
const an = lerAnalise({ requisitos: [{ texto: '' }, { texto: 'Power BI', situacao: 'falta' }, { texto: 'Inglês', situacao: 'parcial', provas: ['p_b'] }], perguntas: [
  { tipo: 'requisito', requisito: 1, pergunta: 'Usa Power BI?', onde: '[e_b]', opcoes: op, parecida: { pergunta: 'E Excel?', opcoes: op } },
  { tipo: 'numero', requisito: 1, pergunta: 'Quantos?', onde: 'e_zz', opcoes: op }, { pergunta: 'Sem opção', opcoes: [] },
  { tipo: 'detalhe', requisito: 2, pergunta: 'Fala inglês?', onde: 'idiomas', opcoes: op }] }, m.refs, f)
assert.equal(an.requisitos.length, 2); assert.deepEqual(an.perguntas!.map(p => [p.req, p.onde]), [[0, 'e_b'], [null, 'habilidades'], [1, 'idiomas']]) // o requisito vazio saiu e as posições acompanham
const r1 = responder(base, an, 'q0', { tipo: 'guardada', frase: 'Painéis em Power BI', nivel: 'comprova' }), ponto = r1.analise.perguntas![0].ponto!
assert.equal(r1.base.experiencias[1].pontos[1].id, ponto); assert.equal(r1.analise.requisitos[0].situacao, 'comprova'); assert.deepEqual(r1.analise.requisitos[0].provas, [ponto])
const r2 = responder(r1.base, r1.analise, 'q0', { tipo: 'guardada', frase: 'Painéis em Excel', nivel: 'parcial' })
assert.equal(r2.base.experiencias[1].pontos.length, 2); assert.equal(r2.base.experiencias[1].pontos[1].texto, 'Painéis em Excel'); assert.equal(r2.analise.requisitos[0].situacao, 'parcial')
const r3 = responder(r2.base, r2.analise, 'q0', { tipo: 'nao' })
assert.deepEqual(r3.base, base); assert.equal(r3.analise.requisitos[0].situacao, 'falta'); assert.match(r3.analise.requisitos[0].comentario, /não tem/)
const comIngles = { ...base, idiomas: [{ id: 'i_a', texto: 'Inglês: intermediário' }] }, r4 = responder(comIngles, an, 'q3', { tipo: 'guardada', frase: 'Inglês: avançado', nivel: 'comprova' })
assert.deepEqual(r4.base.idiomas, [{ id: 'i_a', texto: 'Inglês: avançado' }])
const r5 = responder(r4.base, r4.analise, 'q3', { tipo: 'guardada', frase: 'Inglês: fluente', nivel: 'comprova' })
assert.deepEqual(responder(r5.base, r5.analise, 'q3', { tipo: 'pulada' }).base, comIngles) // volta ao que era, não some
assert.throws(() => porNaBase({ ...base, experiencias: [{ ...base.experiencias[0], pontos: Array.from({ length: 25 }, (_, k) => ({ id: `p_${k}`, texto: `x${k}` })) }] }, 'e_a', 'novo'), /25/)
assert.deepEqual(juntarRespostas(an, r1.analise).perguntas!.map(p => p.id), ['r0', 'q0', 'q1', 'q3'])
assert.equal(lerFrase({ tem: false, frase: 'x' }), 'nao'); assert.equal(lerFrase({}), null)
const fraca = lerVersao({ ...bruto, experiencias: [{ id: 'e_b', pontos: [{ texto: 'Relatórios', provas: ['p_b'], melhorar: { pergunta: 'Com que frequência?', opcoes: [{ rotulo: 'Todo mês', frase: 'Relatórios mensais', fato: 'Relatórios mensais' }] } }, { texto: 'X', provas: ['p_b'], melhorar: { pergunta: '', opcoes: [] } }] }] }, 'pt', base, certs, m.refs, f).experiencias[0].pontos
assert.equal(fraca[0].melhorar?.opcoes[0].frase, 'Relatórios mensais'); assert.ok(!('melhorar' in fraca[1]))
console.log('currículo ok')
