// Dados de exemplo. Aula: 'título|minutos|mídia|feita'. Mídia: tg (Telegram pela ponte), yt, pdf, livro, sim (simulado)
const bruto = [
  { id: 'saude', t: 'Saúde Completa', tipo: 'Videoaulas', arte: 'ecg', origem: 'Telegram', fases: [
    ['Bases', [
      ['Anatomia do coração', ['Câmaras e valvas|18|tg|1', 'Circulação coronária|22|tg|1', 'Sistema de condução|16|tg|1']],
      ['Fisiologia cardíaca', ['Ciclo cardíaco|24|tg|1', 'Débito, pré-carga e pós-carga|20|tg|1', 'Controle da pressão|27|tg|1']]]],
    ['Clínica', [
      ['Eletrocardiograma', ['O papel e as derivações|19|tg|1', 'Ritmo sinusal|17|yt|1', 'Eixo elétrico|21|tg|1', 'Sobrecargas|24|tg|1', 'Bloqueios de ramo|28|tg', 'Bloqueios atrioventriculares|35|tg', 'Isquemia no ECG|42|tg', 'Arritmias supraventriculares|39|tg']],
      ['Hipertensão', ['Medir e classificar|15|yt', 'Tratamento inicial|26|tg', 'Crise hipertensiva|23|tg']],
      ['Insuficiência cardíaca', ['Sinais e sintomas|29|tg', 'Fração de ejeção|18|tg', 'Tratamento|33|tg']]]],
    ['Prova', [['Questões comentadas', ['Cardiologia 1|42|tg', 'Cardiologia 2|39|tg']]]]] },
  { id: 'dados', t: 'Ciência de Dados', tipo: 'Videoaulas', arte: 'dados', origem: 'YouTube', fases: [['', [
      ['Estatística', ['Média, mediana e desvio|25|yt|1', 'Distribuições|32|yt|1', 'Correlação|27|yt|1', 'Amostras e viés|22|yt|1']],
      ['Regressão', ['Regressão linear|34|yt', 'Resíduos|21|yt', 'Várias variáveis|29|yt']],
      ['Classificação', ['Regressão logística|30|yt', 'Árvores de decisão|28|yt']]]]] },
  { id: 'ingles', t: 'Inglês', tipo: 'Idioma', arte: 'ing', origem: 'YouTube', fases: [['', [
      ['Conversação', ['Small talk|12|yt|1', 'Pedir e recusar|14|yt|1', 'Contar uma história|16|yt', 'Discordar com calma|13|yt']],
      ['Gramática viva', ['Although e however|11|yt|1', 'Phrasal verbs do dia|15|yt', 'Present perfect|18|yt']]]]] },
  { id: 'libras', t: 'Libras', tipo: 'Idioma', arte: 'mao', origem: 'YouTube', fases: [['', [['Primeiros sinais', ['Alfabeto manual|14|yt', 'Cumprimentos|12|yt', 'Família|17|yt']]]]] },
  { id: 'epi', t: 'Epidemiologia', tipo: 'Livro', arte: 'mapa', origem: 'PDF', fases: [['', [['Capítulos', ['História e usos|40|livro|1', 'Medidas de frequência|55|livro', 'Desenhos de estudo|50|livro']]]]] },
  { id: 'logica', t: 'Lógica de Programação', tipo: 'Videoaulas', arte: 'codigo', origem: 'YouTube', fases: [['', [['Fundamentos', ['Variáveis|14|yt|1', 'Condições|18|yt|1', 'Laços|21|yt|1', 'Funções|24|yt|1']]]]] },
]
const CURSOS = bruto.map(c => {
  let n = 0
  const mods = c.fases.flatMap(([fase, ms]) => ms.map(([t, as]) => ({ fase, t, aulas: as.map(s => { const [t2, min, m, f] = s.split('|'); return { id: c.id + '-' + ++n, c: c.id, mod: t, t: t2, min: +min, m, f: !!f } }) })))
  return { ...c, mods, aulas: mods.flatMap(m => m.aulas) }
})
// k: nota, palavra ou grifo; s: segundo do vídeo; p: página do PDF
let CAD = [
  { id: 1, k: 'nota', a: 'saude-11', s: 134, x: 'QRS de 0,12 s ou mais: pensar em bloqueio de ramo.' },
  { id: 2, k: 'nota', a: 'saude-11', s: 402, x: 'Direito: rsR’ em V1 e onda S larga em V6.' },
  { id: 3, k: 'palavra', a: 'saude-11', s: 588, x: 'Aberrância', sig: 'condução ventricular alterada, com QRS largo' },
  { id: 4, k: 'nota', a: 'saude-9', s: 251, x: 'DI e aVF positivos: eixo normal.' },
  { id: 5, k: 'grifo', a: 'saude-11', p: 2, par: 1, cor: 'am', x: 'Cada quadradinho vale 0,04 s na horizontal', com: 'Decorar antes de tudo' },
  { id: 6, k: 'grifo', a: 'saude-11', p: 2, par: 4, cor: 'vd', x: 'O intervalo PR normal vai de 0,12 a 0,20 s.' },
  { id: 7, k: 'nota', a: 'dados-3', s: 610, x: 'Correlação não é causa. Exemplo do sorvete e do afogamento.' },
  { id: 8, k: 'nota', a: 'dados-2', s: 905, x: 'Na curva normal, cerca de 68% dos dados ficam a um desvio da média.' },
  { id: 9, k: 'palavra', a: 'ingles-5', s: 96, x: 'although', sig: 'embora', fr: 'Although it rained, we went out.' },
  { id: 10, k: 'palavra', a: 'ingles-1', s: 71, x: 'to look forward to', sig: 'esperar com vontade', fr: 'I look forward to seeing you.' },
  { id: 11, k: 'palavra', a: 'ingles-1', s: 188, x: 'actually', sig: 'na verdade', fr: 'Actually, I live nearby.' },
  { id: 12, k: 'palavra', a: 'ingles-2', s: 143, x: 'to turn down', sig: 'recusar', fr: 'She turned down the offer.' },
  { id: 13, k: 'palavra', a: 'ingles-2', s: 305, x: 'to figure out', sig: 'descobrir, entender', fr: 'I need to figure out how it works.' },
  { id: 14, k: 'palavra', a: 'ingles-5', s: 240, x: 'however', sig: 'no entanto', fr: 'It was late. However, we stayed.' },
]
const PDF = { t: 'Apostila de ECG', a: 'saude-11', total: 24, pags: {
  2: ['O papel do ECG', ['O eletrocardiograma padrão corre a 25 mm por segundo.', 'Cada quadradinho vale 0,04 s na horizontal e 0,1 mV na vertical. Cinco quadradinhos formam um quadrado grande, que vale 0,20 s.', 'fig:papel', '# Os intervalos', 'O intervalo PR normal vai de 0,12 a 0,20 s.', 'O QRS normal dura menos de 0,12 s. Acima disso, a ativação dos ventrículos está atrasada em algum ponto.']],
  3: ['Bloqueios de ramo', ['No bloqueio de ramo, um ventrículo é ativado depois do outro. O estímulo passa pelo músculo, que conduz mais devagar que o sistema de condução.', 'fig:ramo', '# Ramo direito', 'O ventrículo direito despolariza por último e desenha o R’ em V1. Em V6 aparece uma onda S larga.', '# Ramo esquerdo', 'Em V1 o QRS é quase todo negativo. Em V6 a onda R é larga, muitas vezes com entalhe.']] } }
const QUESTOES = [
  { tema: 'Bloqueios', q: 'Qual achado em V1 sugere bloqueio de ramo direito?', ops: ['Padrão rsR’', 'Onda Q isolada', 'PR curto', 'QRS estreito'], x: 'O ventrículo direito despolariza por último e desenha o R’ em V1.' },
  { tema: 'Intervalos', q: 'Um QRS de 0,14 s é considerado largo.', ops: ['Verdadeiro', 'Falso'], fixa: 1, x: 'O QRS normal dura menos de 0,12 s.' },
  { tema: 'Frequência', q: 'Ritmo regular, 5 quadrados grandes entre duas ondas R. Qual é a frequência?', ops: ['60 bpm', '75 bpm', '100 bpm', '50 bpm'], x: '300 dividido por 5 dá 60.' },
  { tema: 'Eixo', q: 'DI positivo e aVF positivo indicam:', ops: ['Eixo normal', 'Desvio para a direita', 'Desvio para a esquerda', 'Desvio extremo'], x: 'Os dois positivos põem o eixo entre 0 e 90 graus.' },
  { tema: 'Bloqueios', q: 'Em V6, o que aparece no bloqueio de ramo direito?', ops: ['Onda S larga', 'Onda Q profunda', 'QRS estreito', 'T apiculada'], x: 'A ativação tardia do ventrículo direito se afasta de V6.' },
]
const TEMAS = { 1: 'Placas, cores e caminhos', 2: 'Escolhas e consequências', 3: 'Na direção da segurança', 4: 'Cuidar, agir e preservar' }
const DT = { chance: 81, temas: [92, 74, 63, 86], provas: [['27/12', 24], ['28/12', 19], ['29/12', 26]] }
const CERT = [['Lógica de Programação', 'Dezembro de 2026', '77 min de aula'], ['Primeiros Socorros', 'Outubro de 2026', '20 horas'], ['Excel do zero', 'Março de 2025', '12 horas']]
