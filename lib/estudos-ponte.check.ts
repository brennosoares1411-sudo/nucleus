import assert from 'node:assert/strict'
import { amostraDeLegendas, codigoDe, ehPadrao, lerCodigo, lerPadrao, lerVideo, montarCurso, naPonte, pedidoPadrao, refTelegram, urlMensagens, type Mensagem } from './estudos-ponte.ts'

// código de ligação
const CH = 'abcdefghijklmnopqrstuvwxyz012345'
assert.deepEqual(lerCodigo(`https://pc-brenno.tail1a2b.ts.net#${CH}`), { base: 'https://pc-brenno.tail1a2b.ts.net', chave: CH })
assert.deepEqual(lerCodigo(`  HTTPS://PC.tail.ts.net/#${CH} `), { base: 'https://pc.tail.ts.net', chave: CH })
assert.deepEqual(lerCodigo(`http://127.0.0.1:8787#${CH}`), { base: 'http://127.0.0.1:8787', chave: CH })
assert.equal(lerCodigo(`http://pc.tail.ts.net#${CH}`), null) // http só no próprio PC
assert.equal(lerCodigo('https://pc.tail.ts.net#curta'), null)
assert.equal(lerCodigo('https://pc.tail.ts.net'), null)
assert.equal(lerCodigo(`javascript:alert(1)#${CH}`), null)
assert.equal(lerCodigo(null), null)
const P = lerCodigo(`https://pc.tail.ts.net#${CH}`)!
assert.equal(codigoDe(P), `https://pc.tail.ts.net#${CH}`)
assert.equal(urlMensagens(P, '-100123', 50), `https://pc.tail.ts.net/mensagens?canal=-100123&max=50&k=${CH}`)

// referência do Telegram
assert.deepEqual(refTelegram('-1002006365702/190'), { canal: '-1002006365702', msg: '190' })
assert.deepEqual(refTelegram(null, 'https://t.me/c/2006365702/191'), { canal: '-1002006365702', msg: '191' })
assert.equal(refTelegram('Rins/aula.pdf', 'https://t.me/canalpublico/5'), null)

// o que a ponte serve
assert.equal(naPonte(P, { tipo: 'telegram', url: 'https://t.me/c/1/2', ref: '-1002006365702/190' })!.url, `https://pc.tail.ts.net/tg/-1002006365702/190?k=${CH}`)
assert.equal(naPonte(P, { tipo: 'telegram', url: 'https://t.me/c/2006365702/7', ref: null })!.tipo, 'video')
const pdf = naPonte(P, { tipo: 'pdf', url: null, ref: 'Embriologia/1. Semana/Fecundação.pdf' })!
assert.equal(pdf.tipo, 'pdf')
assert.equal(new URL(pdf.url).searchParams.get('c'), 'Embriologia/1. Semana/Fecundação.pdf')
assert.equal(naPonte(P, { tipo: 'audio', url: null, ref: 'Pod/ep1.mp3' })!.tipo, 'audio')
assert.equal(naPonte(P, { tipo: 'pdf', url: 'https://t.me/c/55/9', ref: null })!.url, `https://pc.tail.ts.net/tg/-10055/9?k=${CH}`)
assert.equal(naPonte(P, { tipo: 'pdf', url: null, ref: 'repo:materias/x.pdf' }), null) // slides do repositório não estão na ponte
assert.equal(naPonte(P, { tipo: 'pdf', url: 'https://site.com/a.pdf', ref: null }), null)
assert.equal(naPonte(P, { tipo: 'youtube', url: 'https://youtu.be/x', ref: 'x' }), null)

// legendas (os mesmos casos do app Trilhas)
assert.deepEqual(lerVideo('medcel', '#F0001 Aula =Cardiologia ==Angina estável', ''), { tipo: 'Aula', materia: 'Cardiologia', aula: 'Angina estável', junta: true })
assert.deepEqual(lerVideo('medcel', '#F1 1. Aula\n\n1-Extensivo\n=Nefrologia 9\n==1. Doenças Glomerulares', ''), { tipo: '1. Aula', materia: 'Nefrologia', aula: '1. Doenças Glomerulares', junta: true })
assert.deepEqual(lerVideo('medcel', '#F1385 2. Aula\n\n4-PRÁTICA\n=3. CirurgiaChoque', ''), { tipo: '2. Aula', materia: 'PRÁTICA', aula: 'Cirurgia: Choque', junta: true })
assert.deepEqual(lerVideo('pasta', '#F001 EHC Módulo 1 (intro -01 - Introdução à Segurança', ''), { materia: '01 - Introdução à Segurança', aula: 'EHC Módulo 1 (intro' })
assert.deepEqual(lerVideo('pasta', '#F013 04 - Cibercrimes\n-Conteúdos Extras Cibercrime', ''), { materia: 'Conteúdos Extras Cibercrime', aula: '04 - Cibercrimes' })
assert.deepEqual(lerVideo('arquivo', '#F01 Parte I. Direito Penal.mp4', 'input/X/2_Direito_Penal.mp4'), { materia: 'Módulo 2: Direito Penal', aula: 'Parte I. Direito Penal' })
assert.deepEqual(lerVideo('pasta', '#F005 Aula -Etapa 1 Módulo 2 - Os Alicerces -Aula 04 – Anatomia do tórax', ''), { materia: 'Etapa 1 Módulo 2 - Os Alicerces', aula: 'Aula 04 – Anatomia do tórax' })
assert.deepEqual(lerVideo('pasta', '#F01 Aula 01 - Conceitos -Módulo 1 - Introdução Be @Brasil_Cursos', ''), { materia: 'Módulo 1 - Introdução', aula: 'Aula 01 - Conceitos' })
assert.equal(lerVideo('partes', '#F05 2. Aula 5. Perfil glicídico =1. Glicemia, HbA1c', '').aula, '5. Perfil glicídico: Glicemia, HbA1c')
assert.deepEqual(lerVideo('pf', '#G011 Dengue,_chikv_e_Zica Polícia_Federal =Aula_01_-_Prof_G_-_Doenças', ''), { materia: 'Aula 01 - Prof G - Doenças', aula: 'Dengue, chikv e Zica' })
assert.equal(lerVideo('blocos', '#Bloco003 Libras 00:00:00 05.017 Aprendendo a Dirigir 00:10:00 05.018 Frutas', '').aula, 'Bloco 3: Aprendendo a Dirigir')
assert.equal(lerVideo('vitrine', 'Aula 01 | A arte', 'a.mp4', 'Arte Contemporânea').materia, 'Arte Contemporânea')
assert.equal(lerVideo('simples', '', 'aula-7.mp4').aula, 'aula-7')

// canal → curso
const v = (id: number, leg: string, dur = 600): Mensagem => ({ id, leg, foto: false, video: true, arquivo: '', mime: 'video/mp4', dur })
const msgs: Mensagem[] = [
  v(1, '#F1 Aula =Cardiologia ==Angina'), v(2, '#F2 Aula =Cardiologia ==Angina', 300), v(3, '#F3 Aula =Nefro ==Rins'),
  { id: 4, leg: 'Resumo', foto: false, video: false, arquivo: 'resumo.pdf', mime: 'application/pdf', dur: null },
  { id: 5, leg: 'só texto', foto: false, video: false, arquivo: '', mime: '', dur: null },
]
const c = montarCurso({ canal: '-100777', titulo: 'Medcel', padrao: 'medcel', matiz: 10 }, msgs)
assert.equal(c.origem, 'telegram:-100777')
assert.deepEqual(c.modulos.map(m => m.titulo), ['Cardiologia', 'Nefro'])
assert.equal(c.aulas.length, 2)
assert.equal(c.aulas[0].fontes.length, 2) // duas partes da mesma aula
assert.equal(c.aulas[0].fontes[0].ref, '-100777/1')
assert.equal(c.aulas[0].fontes[0].url, 'https://t.me/c/777/1')
assert.equal(c.aulas[0].fontes[1].duracao, 300)
assert.deepEqual(c.aulas[1].fontes.map(f => f.tipo), ['telegram', 'pdf']) // o PDF vai para a aula anterior
assert.equal(c.aulas[1].modulo, 'm1')
// um módulo só ("Aulas"): o curso fica sem módulos
const s = montarCurso({ canal: '-1', titulo: 'X', padrao: 'simples', matiz: 0 }, [v(1, 'Aula 1\nmais'), v(2, 'Aula 2')])
assert.equal(s.modulos.length, 0)
assert.deepEqual(s.aulas.map(a => [a.titulo, a.modulo]), [['Aula 1', null], ['Aula 2', null]])
// vitrine: a capa abre o minicurso
const vt = montarCurso({ canal: '-1', titulo: 'Casa', padrao: 'vitrine', matiz: 0 }, [{ id: 1, leg: 'Arte Moderna Categoria: Arte Aulas: 2', foto: true, video: false, arquivo: '', mime: '', dur: null }, v(2, 'Aula 1 | x')])
assert.equal(vt.modulos[0].titulo, 'Arte Moderna')

// Gemini sugere o padrão
assert.ok(ehPadrao('medcel'))
assert.ok(!ehPadrao('toString'))
const am = amostraDeLegendas(msgs)
assert.equal(am.length, 3)
assert.ok(pedidoPadrao(am).includes('medcel'))
assert.throws(() => pedidoPadrao([]), /legenda/)
assert.deepEqual(lerPadrao({ padrao: 'Medcel', porque: 'tem = e ==' }), { padrao: 'medcel', porque: 'tem = e ==' })
assert.throws(() => lerPadrao({ padrao: 'outro' }), /padrão/)

console.log('estudos-ponte: ok')
