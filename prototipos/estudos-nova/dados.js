// Cursos, notas e questões de exemplo.
// aula: [título, minutos, mídia, feita]; mídia: tg (Telegram pela ponte), yt, pdf, livro
const CURSOS = [
  { id: 'saude', t: 'Saúde Completa', tipo: 'Videoaulas', a: '#ff6d4d', b: '#8a2f2c', arte: 'ecg', sobre: 'Do coração às provas de residência, com vídeos dos canais e apostilas.', fases: [
    ['Bases', 'Sem anatomia e fisiologia, o resto vira decoreba.', [
      ['Anatomia do coração', [['Câmaras e valvas', 18, 'tg', 1], ['Circulação coronária', 22, 'tg', 1], ['Sistema de condução', 16, 'tg', 1]]],
      ['Fisiologia cardíaca', [['Ciclo cardíaco', 24, 'tg', 1], ['Débito e pré-carga', 20, 'tg', 1]]]]],
    ['Clínica', 'Aqui o exame encontra o paciente.', [
      ['Eletrocardiograma', [['O papel e as derivações', 19, 'tg', 1], ['Ritmo sinusal', 17, 'yt', 1], ['Eixo elétrico', 21, 'tg', 1], ['Bloqueios de ramo', 28, 'tg'], ['Apostila de ECG', 0, 'pdf'], ['Infarto no ECG', 31, 'tg']]],
      ['Hipertensão', [['Medir e classificar', 15, 'yt'], ['Tratamento inicial', 26, 'tg'], ['Crise hipertensiva', 23, 'tg']]]]],
    ['Prova', 'Só questões, com tudo já visto.', [
      ['Questões comentadas', [['Cardiologia 1', 42, 'tg'], ['Cardiologia 2', 39, 'tg']]]]]] },
  { id: 'dados', t: 'Ciência de Dados', tipo: 'Videoaulas', a: '#5b8cff', b: '#27486c', arte: 'pontos', sobre: 'Estatística e Python, com os slides de cada aula.', fases: [
    [null, null, [
      ['Estatística', [['Média, mediana e desvio', 25, 'yt', 1], ['Distribuições', 32, 'yt', 1], ['Correlação', 27, 'yt', 1]]],
      ['Regressão', [['Regressão linear', 34, 'yt'], ['Slides de regressão', 0, 'pdf'], ['Resíduos', 21, 'yt']]],
      ['Classificação', [['Regressão logística', 30, 'yt'], ['Árvores de decisão', 28, 'yt']]]]]] },
  { id: 'ingles', t: 'Inglês', tipo: 'Idioma', a: '#d38bff', b: '#573a66', arte: 'fala', sobre: 'Vídeos curtos e as palavras que ficaram.', fases: [
    [null, null, [
      ['Conversação', [['Small talk', 12, 'yt', 1], ['Pedir e recusar', 14, 'yt', 1], ['Contar uma história', 16, 'yt'], ['Discordar com calma', 13, 'yt']]],
      ['Gramática viva', [['Although e however', 11, 'yt', 1], ['Phrasal verbs do dia', 15, 'yt']]]]]] },
  { id: 'libras', t: 'Libras', tipo: 'Idioma', a: '#ffb51f', b: '#7a5716', arte: 'nome', sobre: 'Primeiros sinais.', fases: [[null, null, [['Começo', [['Alfabeto manual', 14, 'yt'], ['Cumprimentos', 12, 'yt'], ['Família', 17, 'yt']]]]]] },
  { id: 'epi', t: 'Epidemiologia', tipo: 'Livro', a: '#34d27f', b: '#2d583b', arte: 'nome', sobre: 'Leitura capítulo a capítulo.', fases: [[null, null, [['Capítulos', [['História e usos', 0, 'livro'], ['Medidas de frequência', 0, 'livro'], ['Desenhos de estudo', 0, 'livro']]]]]] },
  { id: 'logica', t: 'Lógica de Programação', tipo: 'Videoaulas', a: '#ff8fc0', b: '#7a3450', arte: 'nome', sobre: 'Primeiro curso concluído.', fases: [[null, null, [['Tudo', [['Variáveis', 14, 'yt', 1], ['Condições', 18, 'yt', 1], ['Laços', 21, 'yt', 1], ['Funções', 24, 'yt', 1]]]]]] },
]
// caderno: tipo n (nota), p (palavra), g (grifo)
const CADERNO = [
  { k: 'n', c: 'saude', aula: 'Bloqueios de ramo', s: 134, x: 'QRS de 0,12 s ou mais: pensar em bloqueio de ramo.' },
  { k: 'n', c: 'saude', aula: 'Bloqueios de ramo', s: 402, x: 'Direito: rsR’ em V1 e S larga em V6. Lembrar da “orelha de coelho”.' },
  { k: 'p', c: 'saude', aula: 'Bloqueios de ramo', s: 588, x: 'Aberrância', sig: 'condução ventricular alterada, com QRS largo', fr: '' },
  { k: 'n', c: 'saude', aula: 'Eixo elétrico', s: 251, x: 'DI e aVF positivos: eixo normal.' },
  { k: 'g', c: 'saude', aula: 'Apostila de ECG', s: 1, cor: 'am', f: 2, x: 'Cada quadradinho vale 0,04 s na horizontal e 0,1 mV na vertical.', com: 'Decorar antes de tudo' },
  { k: 'g', c: 'saude', aula: 'Apostila de ECG', s: 1, cor: 'vd', f: 5, x: 'O intervalo PR normal vai de 0,12 a 0,20 s.' },
  { k: 'n', c: 'dados', aula: 'Correlação', s: 610, x: 'Correlação não é causa. O exemplo do sorvete e do afogamento.' },
  { k: 'n', c: 'dados', aula: 'Distribuições', s: 905, x: 'Na normal, cerca de 68% dos dados ficam a um desvio da média.', ia: 1 },
  { k: 'p', c: 'ingles', aula: 'Although e however', s: 96, x: 'although', sig: 'embora', fr: 'Although it rained, we went out.' },
  { k: 'p', c: 'ingles', aula: 'Although e however', s: 240, x: 'however', sig: 'no entanto', fr: 'It was late. However, we stayed.' },
  { k: 'p', c: 'ingles', aula: 'Small talk', s: 71, x: 'to look forward to', sig: 'esperar com vontade', fr: 'I look forward to seeing you.' },
  { k: 'p', c: 'ingles', aula: 'Small talk', s: 188, x: 'actually', sig: 'na verdade', fr: 'Actually, I live nearby.' },
  { k: 'p', c: 'ingles', aula: 'Pedir e recusar', s: 143, x: 'to turn down', sig: 'recusar', fr: 'She turned down the offer.' },
  { k: 'p', c: 'ingles', aula: 'Pedir e recusar', s: 305, x: 'to figure out', sig: 'descobrir, entender', fr: 'I need to figure out how it works.' },
]
const APOSTILA = [
  ['h', 'O papel do ECG'], 'O eletrocardiograma padrão corre a 25 mm por segundo.', 'Cada quadradinho vale 0,04 s na horizontal e 0,1 mV na vertical.', 'Cinco quadradinhos formam um quadrado grande, que vale 0,20 s.',
  ['h', 'Os intervalos'], 'O intervalo PR normal vai de 0,12 a 0,20 s.', 'O QRS normal dura menos de 0,12 s.',
  ['h', 'A frequência'], 'Com ritmo regular, divida 1.500 pelo número de quadradinhos entre duas ondas R.', 'O atalho é dividir 300 pelo número de quadrados grandes.',
]
const QUESTOES = [
  { tipo: 'multipla', tema: 'Bloqueios', q: 'Qual achado em V1 sugere bloqueio de ramo direito?', ops: ['Padrão rsR’', 'Onda Q isolada', 'PR curto', 'QRS estreito'], x: 'O ventrículo direito despolariza por último e desenha o R’ em V1.' },
  { tipo: 'vf', tema: 'Intervalos', q: 'Um QRS de 0,14 s é considerado largo.', ops: ['Verdadeiro', 'Falso'], x: 'O limite do QRS normal é menor que 0,12 s.' },
  { tipo: 'numerica', tema: 'Frequência', q: 'Ritmo regular, 5 quadrados grandes entre duas ondas R. Qual é a frequência, em bpm?', certa: '60', x: '300 dividido por 5 dá 60.' },
  { tipo: 'multipla', tema: 'Eixo', q: 'DI positivo e aVF positivo indicam:', ops: ['Eixo normal', 'Desvio para a direita', 'Desvio para a esquerda', 'Desvio extremo'], x: 'Os dois positivos põem o eixo entre 0 e 90 graus.' },
  { tipo: 'aberta', tema: 'Bloqueios', q: 'Explique por que o QRS fica largo no bloqueio de ramo.', certa: 'Um ventrículo é ativado depois do outro, pelo músculo e não pelo sistema de condução, que é mais rápido.', x: '' },
]
const RASCUNHOS = [{ tipo: 'multipla', tema: 'Bloqueios', q: 'Em qual derivação a onda S larga aparece no bloqueio de ramo direito?', ops: ['V6', 'V1', 'aVR', 'V2'], x: '' }, { tipo: 'vf', tema: 'Intervalos', q: 'Um PR de 0,16 s está dentro do normal.', ops: ['Verdadeiro', 'Falso'], x: '' }]
const TEMAS = { 1: 'Placas, cores e caminhos', 2: 'Escolhas e consequências', 3: 'Na direção da segurança', 4: 'Cuidar, agir e preservar' }
