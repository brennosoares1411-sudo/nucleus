// M1 Estudos: base comum dos protótipos. Barra do protótipo (telas, tema, iPhone), dados fictícios e peças
// (player com notas no tempo, PDF com grifos, simulado). Cada direção define window.DIRECAO antes deste script.
(() => {
  const html = document.documentElement, q = new URLSearchParams(location.search)
  html.dataset.tema = q.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro')
  if (q.has('embed')) html.classList.add('embutido')

  // ---------- ícones (traços no estilo Lucide) ----------
  const P = {
    sala: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/>',
    hoje: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    trilha: '<circle cx="5" cy="18" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="19" cy="15" r="2"/><path d="M6.5 16.5 10.5 9.5M13.5 9.5l4 4"/>',
    tempo: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', pausa: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
    volta: '<path d="M11 17 6 12l5-5M18 17l-5-5 5-5"/>', avanca: '<path d="m13 17 5-5-5-5M6 17l5-5-5-5"/>',
    nota: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    livro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>', caixa: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7z"/>',
    raio: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    prova: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    mais: '<path d="M12 5v14M5 12h14"/>', ia: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>', tv: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="m17 2-5 5-5-5"/>',
    globo: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>', fogo: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.3 1.4 1.1 2.8 2.5 2.8z"/>',
    tarefa: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  }
  const icone = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`

  // ---------- dados fictícios ----------
  const D = {
    hoje: 'quinta, 17 de dezembro',
    ponte: true,
    sequencia: 6,
    horasSemana: [3.2, 4.5, 2.1, 5.8, 6.4, 3.9, 7.2, 5.1, 6.6, 8.3, 4.4, 6.9],
    semanas: ['24/9', '1/10', '8/10', '15/10', '22/10', '29/10', '5/11', '12/11', '19/11', '26/11', '3/12', '10/12'],
    horasTotal: 64, aulasConcluidas: 93,
    // Saúde Completa: trilha com fases (linhas do metrô) e módulos (estações).
    trilha: {
      titulo: 'Saúde Completa', cor: '#ff7a59',
      fases: [
        { id: 'base', titulo: 'Ciclo básico', cor: '#2dd2bf', mods: [['Embriologia', 6, 6], ['Microbiologia', 3, 3], ['Farmacologia geral', 9, 9], ['Fundamentos do cuidado', 64, 41], ['Primeiros socorros', 8, 2]] },
        { id: 'exames', titulo: 'Exames e imagem', cor: '#ffb51f', mods: [['Exames laboratoriais', 14, 14], ['Radiologia', 3, 3], ['Raio X: fundamentos', 10, 4], ['Raio X de tórax', 52, 0], ['Raio X de abdome', 23, 0]] },
        { id: 'clinica', titulo: 'Clínica médica', cor: '#ff4d5e', mods: [['Cardiologia', 51, 11], ['Pneumologia', 20, 0], ['Nefrologia', 23, 0], ['Endocrinologia', 41, 0], ['Gastro e hepato', 60, 0], ['Hematologia', 25, 0], ['Infectologia', 47, 0]] },
        { id: 'cirurgia', titulo: 'Cirurgia e trauma', cor: '#5b8cff', mods: [['Cirurgia geral', 81, 0], ['Trauma', 18, 0], ['Vascular', 9, 0], ['Urologia', 27, 0]] },
        { id: 'mulher', titulo: 'Saúde da mulher', cor: '#d38bff', mods: [['Ginecologia', 76, 0], ['Obstetrícia', 48, 0]] },
        { id: 'crianca', titulo: 'Saúde da criança', cor: '#34d27f', mods: [['Pediatria', 123, 0], ['Cirurgia pediátrica', 8, 0]] },
        { id: 'coletiva', titulo: 'Saúde coletiva', cor: '#8e8e94', mods: [['SUS e epidemiologia', 109, 0], ['Ética e gestão', 56, 0], ['Medicina legal', 20, 0]] },
      ],
      atual: ['clinica', 0],
    },
    cursos: [
      { id: 'saude', titulo: 'Saúde Completa', tipo: 'Trilha · Telegram', cor: '#ff7a59', feitas: 93, total: 1576, horas: 51 },
      { id: 'dados', titulo: 'Ciência de Dados', tipo: 'Videoaulas · YouTube', cor: '#5b8cff', feitas: 18, total: 101, horas: 13 },
      { id: 'seg', titulo: 'Segurança da Informação', tipo: 'Videoaulas · Telegram', cor: '#2dd2bf', feitas: 0, total: 64, horas: 0 },
      { id: 'libras', titulo: 'Libras', tipo: 'Idioma · Telegram', cor: '#ffb51f', feitas: 0, total: 42, horas: 0 },
      { id: 'ingles', titulo: 'Inglês', tipo: 'Idioma', cor: '#d38bff', feitas: 0, total: 30, horas: 0 },
      { id: 'frances', titulo: 'Francês', tipo: 'Idioma', cor: '#34d27f', feitas: 0, total: 30, horas: 0 },
      { id: 'estat', titulo: 'Estatística Prática', tipo: 'Livro · 14 capítulos', cor: '#ff4d5e', feitas: 0, total: 14, horas: 0 },
    ],
    continuar: { curso: 'Saúde Completa', modulo: 'Cardiologia', n: 12, de: 51, titulo: 'Síndromes coronarianas agudas sem supra de ST', fontes: [['Medcel', '48:12', 2892], ['Estratégia MED', '1:05:40', 3940]], cor: '#ff4d5e', pdf: 'Apostila de Cardiologia, p. 87' },
    proximas: ['Síndromes coronarianas agudas com supra de ST', 'Insuficiência cardíaca', 'Edema agudo de pulmão'],
    paraEstudar: [
      { tipo: 'tv', t: 'Como ler um ECG em 10 minutos', o: 'YouTube · guardado pelo Atalho, ontem' },
      { tipo: 'pdf', t: 'Diretriz brasileira de hipertensão 2025', o: 'PDF · 3 dias atrás' },
      { tipo: 'globo', t: 'Regressão logística, explicada com desenhos', o: 'Artigo · semana passada' },
    ],
    planejado: { h: '19:00', t: 'Cardiologia: aulas 12 e 13', dur: '1h30' },
    notas: [[192, 'Dor típica: retroesternal, em aperto, mais de 20 min, irradia para braço esquerdo.'], [700, 'Troponina na chegada e repetir em 1 a 3 h. Uma só normal não exclui.'], [1625, 'Escore TIMI: 7 critérios, 1 ponto cada. ≥ 3 = alto risco.']],
    slides: [
      [0, 'SCA sem supra de ST', ['Angina instável', 'IAM sem supra (IAMSSST)', 'Mesma fisiopatologia: placa instável']],
      [400, 'Quadro clínico', ['Dor em aperto, > 20 min, em repouso', 'Irradia para braço, mandíbula', 'Atípica em idoso, mulher e diabético']],
      [1100, 'Diagnóstico', ['ECG em até 10 min', 'Troponina ultrassensível 0/1h ou 0/3h', 'Infra de ST, inversão de T']],
      [1900, 'Estratificação', ['Escore TIMI (7 itens)', 'GRACE para mortalidade', 'Alto risco → estratégia invasiva precoce']],
    ],
    grifos: [
      { id: 'g1', cor: 'ama', texto: 'a troponina ultrassensível é o marcador de escolha', comentario: '' },
      { id: 'g2', cor: 'rosa', texto: 'Uma dosagem única normal não exclui o diagnóstico', comentario: 'Cai em prova!' },
    ],
    linhaTempo: [
      { quando: 'dez 2026', t: 'Concluiu Exames laboratoriais', o: 'Saúde Completa · 14 aulas · 11h', tipo: 'modulo' },
      { quando: 'dez 2026', t: 'Simulado de Cardiologia: 7 de 10', o: 'erros em Estratificação', tipo: 'prova' },
      { quando: 'nov 2026', t: 'Concluiu o Ciclo básico (parcial)', o: 'Embriologia, Microbiologia, Farmacologia geral', tipo: 'modulo' },
      { quando: 'out 2026', t: 'Começou Ciência de Dados', o: 'Fundamentos · Profa. do ICMC/USP', tipo: 'inicio' },
      { quando: 'set 2026', t: 'Começou Saúde Completa', o: 'Medcel + Estratégia MED, 1.576 aulas', tipo: 'inicio' },
      { quando: '2024', t: 'Certificado: Excel Avançado', o: 'virá da pasta de certificados (pendência)', tipo: 'cert' },
    ],
    vocab: [['to cope with', 'lidar com'], ['nevertheless', 'mesmo assim'], ['la boulangerie', 'a padaria'], ['OBRIGADO (Libras)', 'trecho 0:42']],
    simulado: {
      titulo: 'Simulado de Cardiologia', min: 20,
      qs: [
        { tema: 'Quadro clínico', e: 'Homem, 62 anos, dor retroesternal em aperto há 40 min, em repouso. Qual é a primeira conduta diagnóstica?', o: ['Troponina e aguardar o resultado', 'ECG de 12 derivações em até 10 minutos', 'Ecocardiograma transtorácico', 'Teste ergométrico'], c: 1, x: 'O ECG em até 10 minutos separa SCA com e sem supra e muda a conduta na hora.' },
        { tema: 'Diagnóstico', e: 'Uma troponina ultrassensível normal na chegada, com dor há 1 hora:', o: ['Exclui IAM', 'Deve ser repetida (protocolo 0/1h ou 0/3h)', 'Indica angina estável', 'Dispensa novo ECG'], c: 1, x: 'Uma dosagem única precoce não exclui IAM: o protocolo pede a curva.' },
        { tema: 'Estratificação', e: 'Quantos critérios tem o escore TIMI para SCA sem supra?', o: ['5', '6', '7', '9'], c: 2, x: 'São 7 itens, 1 ponto cada; ≥ 3 é alto risco.' },
        { tema: 'Estratificação', e: 'Qual achado indica estratégia invasiva imediata (< 2 h)?', o: ['TIMI 2', 'Instabilidade hemodinâmica', 'Dor resolvida com nitrato', 'Troponina negativa'], c: 1, x: 'Instabilidade, arritmia grave, dor refratária e IC aguda pedem cateterismo imediato.' },
        { tema: 'Tratamento', e: 'Qual medicamento é contraindicado com uso recente de sildenafila?', o: ['AAS', 'Nitrato', 'Heparina', 'Betabloqueador'], c: 1, x: 'Nitrato com inibidor da PDE-5 pode causar hipotensão grave.' },
      ],
    },
  }

  // ---------- utilidades ----------
  const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}` }
  const aviso = t => { let e = document.querySelector('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; document.body.append(e) }
    e.textContent = t; e.classList.remove('v'); void e.offsetWidth; e.classList.add('v'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('v'), 2400) }
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

  // ---------- navegação entre telas ----------
  const TELAS = window.DIRECAO?.telas || [['sala', 'Sala', 'sala'], ['hoje', 'Hoje', 'hoje'], ['trilha', 'Trilha', 'trilha'], ['aula', 'Aula', 'tv'], ['pdf', 'PDF', 'pdf'], ['simulado', 'Simulado', 'prova'], ['tempo', 'Linha do tempo', 'tempo']]
  const ABAS = window.DIRECAO?.abas || [['sala', 'Sala', 'sala'], ['hoje', 'Hoje', 'hoje'], ['trilha', 'Trilha', 'trilha'], ['tempo', 'Tempo', 'tempo']]
  let atual = ''
  function ir(t) {
    if (!$(`.tela[data-tela="${t}"]`)) t = 'sala'
    atual = t
    $$('.tela').forEach(s => s.classList.toggle('on', s.dataset.tela === t))
    $$('[data-ir-barra]').forEach(b => b.setAttribute('aria-pressed', b.dataset.irBarra === t))
    $$('.abas button').forEach(b => b.classList.toggle('on', b.dataset.ir === t))
    $('.fab-nota')?.classList.toggle('on', t === 'aula')
    if (history.replaceState) history.replaceState(null, '', '#' + t)
    $('.miolo')?.scrollTo(0, 0)
    document.dispatchEvent(new CustomEvent('tela', { detail: t }))
    const f = $('.palco iframe'); if (f?.contentWindow?.M1) f.contentWindow.M1.ir(t)
  }

  addEventListener('DOMContentLoaded', () => {
    const DIR = window.DIRECAO || { letra: '?', nome: '' }
    const bar = document.createElement('div'); bar.className = 'pbar'
    bar.innerHTML = `<a href="index.html">← M1 Estudos</a><b>${DIR.letra} · ${DIR.nome}</b>` +
      TELAS.map(([id, n]) => `<button data-ir-barra="${id}">${n}</button>`).join('') +
      `<span class="esp"></span><button data-a="tema">Claro / escuro</button><button data-a="iphone">iPhone</button>`
    document.body.prepend(bar)
    const abas = document.createElement('nav'); abas.className = 'abas'
    abas.innerHTML = ABAS.map(([id, n, i]) => `<button data-ir="${id}">${icone(i)}${n}</button>`).join('')
    $('.app').append(abas)
    const fab = document.createElement('button'); fab.className = 'fab-nota'; fab.setAttribute('aria-label', 'Nova nota no minuto atual'); fab.innerHTML = icone('nota').replace('class="ico ', 'style="width:28px;height:28px" class="ico ')
    fab.onclick = () => document.dispatchEvent(new Event('nova-nota'))
    $('.app').append(fab)
    const palco = document.createElement('div'); palco.className = 'palco'; document.body.append(palco)
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.irBarra) ir(b.dataset.irBarra)
      if (b.dataset.a === 'tema') { html.dataset.tema = html.dataset.tema === 'escuro' ? 'claro' : 'escuro'; const f = $('iframe', palco); if (f) f.contentDocument.documentElement.dataset.tema = html.dataset.tema; document.dispatchEvent(new Event('tema')) }
      if (b.dataset.a === 'iphone') { const on = html.classList.toggle('modo-iphone'); b.setAttribute('aria-pressed', on)
        palco.innerHTML = on ? `<div class="iphone"><iframe title="iPhone" src="${location.pathname}?embed=1&tema=${html.dataset.tema}#${atual}"></iframe></div>` : '' }
    })
    document.addEventListener('click', e => { const a = e.target.closest('[data-ir]'); if (a) { e.preventDefault(); ir(a.dataset.ir) } })
    window.DIRECAO?.montar?.()
    ir(location.hash.slice(1) || 'sala')
  })

  // ---------- player simulado com notas no tempo ----------
  // el: onde desenhar o player; lista: onde ficam as notas; escrever: o campo da nota (div .escrever com input).
  function player(el, lista, escrever, { dur = 2892, fonte = 'Medcel · via ponte' } = {}) {
    let t = 805, tocando = false, vel = 1, timer, notas = D.notas.map(([s, x]) => ({ s, x }))
    el.innerHTML = `<div class="player"><div class="quadro"><div class="slide"></div></div><span class="fonte">${esc(fonte)}</span>
      <div class="ctrl"><div class="linha"><i></i></div><div class="bts"><button data-p="tog" aria-label="Tocar ou pausar">${icone('play')}</button>
      <button data-p="j" aria-label="Voltar 10 s">${icone('volta')}</button><button data-p="l" aria-label="Avançar 10 s">${icone('avanca')}</button>
      <span class="num tt"></span><span style="flex:1"></span><button data-p="vel" class="vel">1×</button><button data-p="nota" aria-label="Nova nota">${icone('nota')}</button></div></div></div>`
    const linha = $('.linha', el), barra = $('i', linha), tt = $('.tt', el), tog = $('[data-p=tog]', el), slide = $('.slide', el)
    function desenhar() {
      barra.style.width = (t / dur * 100) + '%'; tt.textContent = `${fmt(t)} / ${fmt(dur)}`
      tog.innerHTML = icone(tocando ? 'pausa' : 'play')
      const s = [...D.slides].reverse().find(x => t >= x[0]); slide.innerHTML = `<h4>${s[1]}</h4><ul>${s[2].map(i => `<li>${i}</li>`).join('')}</ul>`
      $$('b', linha).forEach(b => b.remove())
      notas.forEach(n => { const b = document.createElement('b'); b.style.left = (n.s / dur * 100) + '%'; b.title = fmt(n.s); linha.append(b) })
    }
    function listar(nova) {
      lista.innerHTML = notas.slice().sort((a, b) => a.s - b.s).map(n => `<button class="nota${n === nova ? ' nova' : ''}" data-s="${n.s}"><span class="t">${fmt(n.s)}</span><span>${esc(n.x)}</span></button>`).join('')
    }
    const tocar = on => { tocando = on; clearInterval(timer); if (on) timer = setInterval(() => { t = Math.min(dur, t + vel); desenhar() }, 1000); desenhar() }
    const pular = d => { t = Math.max(0, Math.min(dur, t + d)); desenhar() }
    const input = $('input', escrever)
    function abrirNota() { tocar(false); escrever.classList.add('on'); $('.quando', escrever).textContent = fmt(t); input.value = ''; input.focus() }
    function salvar() { const x = input.value.trim(); escrever.classList.remove('on'); if (!x) return; const n = { s: Math.round(t), x }; notas.push(n); listar(n); desenhar(); aviso(`Nota presa em ${fmt(n.s)}`) }
    input.addEventListener('keydown', e => { if (e.key === 'Enter') salvar(); if (e.key === 'Escape') { escrever.classList.remove('on') } e.stopPropagation() })
    $('[data-p=salvar]', escrever)?.addEventListener('click', salvar)
    el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return
      ({ tog: () => tocar(!tocando), j: () => pular(-10), l: () => pular(10), nota: abrirNota,
        vel: () => { vel = vel >= 2 ? 1 : vel + .25; b.textContent = vel + '×' } })[b.dataset.p]?.() })
    linha.addEventListener('click', e => { const r = linha.getBoundingClientRect(); t = (e.clientX - r.left) / r.width * dur; desenhar() })
    lista.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { t = +b.dataset.s; desenhar(); aviso(`Voltou para ${fmt(t)}`) } })
    document.addEventListener('keydown', e => { if (atual !== 'aula' || e.target.matches('input,textarea')) return
      const k = e.key.toLowerCase(); if (k === 'n') { e.preventDefault(); abrirNota() } else if (k === 'j') pular(-10); else if (k === 'l') pular(10); else if (k === ' ') { e.preventDefault(); tocar(!tocando) }
      else if (k === '.') { vel = Math.min(2, vel + .25); $('.vel', el).textContent = vel + '×' } else if (k === ',') { vel = Math.max(.5, vel - .25); $('.vel', el).textContent = vel + '×' } })
    document.addEventListener('nova-nota', abrirNota)
    document.addEventListener('tela', e => { if (e.detail !== 'aula') tocar(false) })
    desenhar(); listar()
    return { concluir: () => { t = dur * .9; desenhar() } }
  }

  // ---------- PDF com grifos ----------
  const TEXTO_PDF = `<h3>Síndromes coronarianas agudas sem supra de ST</h3>
    <p>As síndromes coronarianas agudas sem supradesnivelamento do segmento ST incluem a angina instável e o infarto agudo do miocárdio sem supra. Ambas nascem da ruptura ou erosão de uma placa aterosclerótica, com trombo que reduz, sem ocluir por completo, o fluxo da artéria.</p>
    <h5>Diagnóstico</h5>
    <p>O eletrocardiograma deve ser feito e lido em até dez minutos da chegada. Infradesnivelamento de ST e inversão de onda T sugerem isquemia, mas um traçado normal não afasta o quadro. Entre os marcadores, a troponina ultrassensível é o marcador de escolha, dosada na chegada e repetida segundo o protocolo de uma ou de três horas. Uma dosagem única normal não exclui o diagnóstico quando a dor começou há pouco tempo.</p>
    <h5>Estratificação de risco</h5>
    <p>O escore TIMI soma um ponto para cada um de sete critérios: idade de 65 anos ou mais, três ou mais fatores de risco, doença coronariana conhecida, uso de AAS nos últimos sete dias, angina grave recente, desvio de ST e marcador de necrose positivo. Pacientes de alto risco se beneficiam de estratégia invasiva precoce.</p>
    <p>O escore GRACE estima a mortalidade hospitalar e em seis meses e orienta o momento do cateterismo.</p>
    <span class="pg">p. 87 de 214</span>`
  const NOMES_COR = { ama: 'amarelo', verde: 'verde', azul: 'azul', rosa: 'rosa' }
  function pdf(folha, lista) {
    folha.innerHTML = TEXTO_PDF
    let grifos = D.grifos.map(g => ({ ...g }))
    // Marca os grifos iniciais pelo texto.
    grifos.forEach(g => { folha.innerHTML = folha.innerHTML.replace(g.texto, `<mark class="${g.cor}" data-g="${g.id}">${g.texto}</mark>`) })
    const paleta = document.createElement('div'); paleta.className = 'paleta'
    paleta.innerHTML = Object.keys(NOMES_COR).map(c => `<button data-cor="${c}" aria-label="Grifar de ${NOMES_COR[c]}" style="background:var(--g-${c})"></button>`).join('') + `<button class="x" data-wiki>O que é?</button>`
    folha.parentElement.style.position = 'relative'; folha.parentElement.append(paleta)
    let faixa = null
    function listar() {
      lista.innerHTML = grifos.length ? grifos.map(g => `<div class="grifo" style="--gc:var(--g-${g.cor})" data-id="${g.id}"><q>${esc(g.texto)}</q>
        ${g.comentario ? `<div class="peq"><b>Comentário:</b> ${esc(g.comentario)}</div>` : ''}
        <div class="lin"><button data-acao="explicar">${icone('ia')} Explicar</button><button data-acao="questoes">Gerar questões</button><button data-acao="apagar">Apagar</button></div><div class="ia"></div></div>`).join('')
        : '<p class="suave peq">Selecione um trecho do texto para grifar.</p>'
    }
    function onSel() {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !folha.contains(s.anchorNode)) { paleta.classList.remove('on'); return }
      faixa = s.getRangeAt(0).cloneRange()
      const r = faixa.getBoundingClientRect(), p = folha.parentElement.getBoundingClientRect()
      paleta.style.left = Math.max(0, r.left - p.left + r.width / 2 - 110) + 'px'; paleta.style.top = (r.top - p.top - 48) + 'px'
      paleta.classList.add('on')
    }
    folha.addEventListener('mouseup', () => setTimeout(onSel, 0)); folha.addEventListener('touchend', () => setTimeout(onSel, 300))
    paleta.addEventListener('mousedown', e => e.preventDefault())
    paleta.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !faixa) return
      const texto = faixa.toString().trim()
      if (b.dataset.wiki) { paleta.classList.remove('on'); getSelection().removeAllRanges()
        lista.insertAdjacentHTML('afterbegin', `<div class="rascunho"><span class="rot">Wikipedia · "${esc(texto.slice(0, 40))}"</span>Resumo da Wikipedia em português aparece aqui (sem IA). <a href="#" onclick="return false">Abrir o artigo</a></div>`); return }
      const id = 'g' + Date.now(), m = document.createElement('mark'); m.className = b.dataset.cor; m.dataset.g = id
      try { m.append(faixa.extractContents()); faixa.insertNode(m) } catch { return }
      grifos.unshift({ id, cor: b.dataset.cor, texto, comentario: '' }); getSelection().removeAllRanges(); paleta.classList.remove('on'); listar(); aviso('Grifo salvo')
    })
    lista.addEventListener('click', e => {
      const b = e.target.closest('[data-acao]'); if (!b) return
      const card = b.closest('.grifo'), g = grifos.find(x => x.id === card.dataset.id)
      if (b.dataset.acao === 'apagar') { const m = folha.querySelector(`[data-g="${g.id}"]`); m?.replaceWith(...m.childNodes); grifos = grifos.filter(x => x !== g); listar() }
      if (b.dataset.acao === 'explicar') $('.ia', card).innerHTML = `<div class="rascunho" style="margin-top:8px"><span class="rot">${icone('ia')} Gemini · rascunho</span>Em outras palavras: ${g.texto.includes('troponina') ? 'a troponina é a proteína do músculo do coração que vaza para o sangue quando há lesão; a versão ultrassensível detecta quantidades mínimas, mais cedo.' : 'este trecho diz que o resultado precisa ser repetido antes de concluir.'}<div class="lin" style="margin-top:8px"><button>Guardar como nota</button><button>Descartar</button></div></div>`
      if (b.dataset.acao === 'questoes') $('.ia', card).innerHTML = `<div class="rascunho" style="margin-top:8px"><span class="rot">${icone('ia')} Gemini · 2 questões em rascunho</span>1. Qual é o marcador de escolha na SCA sem supra?<br>2. Uma troponina única normal exclui IAM?<div class="lin" style="margin-top:8px"><button>Mandar para o simulado</button><button>Descartar</button></div></div>`
    })
    folha.addEventListener('click', e => { const m = e.target.closest('mark'); if (m) $(`.grifo[data-id="${m.dataset.g}"]`, lista)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) })
    listar()
  }

  // ---------- simulado ----------
  function simulado(el, { aoFim } = {}) {
    const S = D.simulado
    let fila, i, erros, certas, resto, timer, respondida
    function comecar(qs) { fila = qs; i = 0; erros = []; certas = 0; resto = S.min * 60 * qs.length / S.qs.length; clearInterval(timer); timer = setInterval(tique, 1000); mostrar() }
    function tique() { resto--; const c = $('.cron', el); if (c) c.textContent = fmt(resto); if (resto <= 0) fim() }
    function mostrar() {
      respondida = false
      const q = fila[i]
      el.innerHTML = `<div class="entre" style="margin-bottom:12px"><span class="rot">${S.titulo} · ${i + 1} de ${fila.length} · ${q.tema}</span><span class="cron num">${fmt(resto)}</span></div>
        <div class="barra" style="margin-bottom:18px"><i style="width:${i / fila.length * 100}%"></i></div>
        <div class="questao"><p class="enun" style="font-size:18px;font-weight:600;margin:0 0 6px">${q.e}</p>
        ${q.o.map((o, k) => `<button class="opc" data-k="${k}"><span class="l">${'ABCD'[k]}</span><span>${o}</span></button>`).join('')}
        <div class="expl"></div></div>`
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('.opc'); const prox = e.target.closest('[data-sim]')
      if (prox?.dataset.sim === 'prox') { i++; i < fila.length ? mostrar() : fim(); return }
      if (prox?.dataset.sim === 'refazer') { comecar(erros.slice()); return }
      if (prox?.dataset.sim === 'tudo') { comecar(S.qs.slice()); return }
      if (!b || respondida) return
      respondida = true
      const q = fila[i], k = +b.dataset.k, ok = k === q.c
      $$('.opc', el).forEach(o => { if (+o.dataset.k === q.c) o.classList.add('certa'); else if (o === b) o.classList.add('errada') })
      ok ? certas++ : erros.push(q)
      $('.expl', el).innerHTML = `<div class="cartao-res ${ok ? 'ok' : 'nao'}"><b>${ok ? icone('check') + ' Certo' : icone('x') + ' Errado'}</b> ${q.x}</div><button class="btn cor" data-sim="prox" style="margin-top:10px">Próxima ${icone('seta')}</button>`
    })
    function fim() {
      clearInterval(timer)
      const temas = {}; fila.forEach(q => { temas[q.tema] ??= [0, 0]; temas[q.tema][1]++ }); erros.forEach(q => temas[q.tema][0]++)
      el.innerHTML = `<p class="rot">Resultado</p><div class="lin" style="align-items:baseline;gap:14px;margin:6px 0 18px"><span class="titulo" style="font-size:72px">${certas}/${fila.length}</span><span class="suave">${erros.length ? `${erros.length} para refazer` : 'sem erros'}</span></div>
        <p class="rot" style="margin-bottom:8px">Mapa de erros por tema</p>
        <div class="mapa-erros">${Object.entries(temas).map(([t, [e, n]]) => `<div class="tema"><span>${t}</span><div class="barra"><i style="width:${e / n * 100}%"></i></div><span class="num peq">${e} de ${n}</span></div>`).join('')}</div>
        <div class="lin" style="margin-top:18px">${erros.length ? `<button class="btn cor" data-sim="refazer">Refazer só as que errei (${erros.length})</button>` : ''}<button class="btn s" data-sim="tudo">Refazer tudo</button></div>`
      aoFim?.(certas, fila.length)
    }
    document.addEventListener('tela', e => { if (e.detail === 'simulado' && !fila) comecar(S.qs.slice()) })
    return { comecar: () => comecar(S.qs.slice()) }
  }


  // ---------- mapa de metrô (cobra: cada fase é uma linha; as fases se ligam pelas pontas) ----------
  const CARDIO = ['Anatomia e fisiologia cardiovascular', 'Eletrofisiologia cardíaca', 'Arritmias cardíacas', 'Síncope', 'Dislipidemia', 'Hipertensão: conceitos', 'Hipertensão: tratamento', 'Emergências hipertensivas', 'Dor torácica: diagnóstico diferencial', 'Angina estável', 'Bradiarritmias', 'Síndromes coronarianas agudas sem supra de ST', 'Síndromes coronarianas agudas com supra de ST', 'Insuficiência cardíaca', 'Edema agudo de pulmão', 'Valvopatias']
  function aulasDo(nome, total, feitas) {
    const base = nome === 'Cardiologia' ? CARDIO : []
    return Array.from({ length: Math.min(total, 14) }, (_, k) => ({ n: k + 1, t: base[k] || `${nome}: aula ${k + 1}`, feita: k < feitas, atual: k === feitas, dur: 30 + (k * 17) % 50 }))
  }
  function metro({ largura = 1000, passo = 96, raio = 13, traco = 12, rotulo = 12, pendente = 'var(--linha)', fundoEst = 'var(--sup)', tinta = 'currentColor', giz = false } = {}) {
    const F = D.trilha.fases, m0 = 90, m1 = largura - 90
    let caminho = '', est = '', rot = '', prev = null, py = 70
    const pos = []
    F.forEach((f, k) => {
      const y = 70 + k * passo, n = f.mods.length, ida = k % 2 === 0
      const xs = f.mods.map((_, j) => n === 1 ? (m0 + m1) / 2 : m0 + (m1 - m0) * (ida ? j : n - 1 - j) / (n - 1))
      const pts = xs.map(x => [x, y])
      if (prev) { const [px] = prev; const lado = ida ? m0 - 40 : m1 + 40
        caminho += `<path d="M${px} ${py} C ${lado} ${py}, ${lado} ${y}, ${pts[0][0]} ${y}" stroke="${f.cor}" stroke-width="${traco}" fill="none" stroke-linecap="round" ${giz ? 'filter="url(#giz)"' : ''} opacity=".9"/>` }
      // trecho feito na cor da fase, o resto pendente
      for (let j = 0; j < n - 1; j++) {
        const feito = f.mods[j][2] >= f.mods[j][1] && f.mods[j + 1][2] > 0
        caminho += `<line x1="${pts[j][0]}" y1="${y}" x2="${pts[j + 1][0]}" y2="${y}" stroke="${feito ? f.cor : f.cor}" stroke-opacity="${feito ? 1 : .35}" stroke-width="${traco}" stroke-linecap="round" ${giz ? 'filter="url(#giz)"' : ''}/>`
      }
      f.mods.forEach(([nome, total, feitas], j) => {
        const [x] = pts[j], pct = feitas / total, atual = D.trilha.atual[0] === f.id && D.trilha.atual[1] === j
        const c = 2 * Math.PI * (raio - 4)
        est += `<g class="est${atual ? ' atual' : ''}" data-fase="${f.id}" data-mod="${j}" tabindex="0" role="button" aria-label="${nome}: ${feitas} de ${total} aulas" style="cursor:pointer">
          ${atual ? `<circle cx="${x}" cy="${y}" r="${raio + 9}" fill="none" stroke="${f.cor}" stroke-width="3" class="pulso"/>` : ''}
          <circle cx="${x}" cy="${y}" r="${raio}" fill="${pct >= 1 ? f.cor : fundoEst}" stroke="${pct > 0 ? f.cor : pendente}" stroke-width="4"/>
          ${pct > 0 && pct < 1 ? `<circle cx="${x}" cy="${y}" r="${raio - 4}" fill="none" stroke="${f.cor}" stroke-width="${(raio - 4) * 2}" stroke-dasharray="${c * pct} ${c}" transform="rotate(-90 ${x} ${y})" opacity=".85"/>` : ''}
        </g>`
        const linhas = nome.length > 14 && nome.includes(' ') ? [nome.slice(0, nome.lastIndexOf(' ', 14) > 0 ? nome.lastIndexOf(' ', 14) : nome.indexOf(' ')), nome.slice((nome.lastIndexOf(' ', 14) > 0 ? nome.lastIndexOf(' ', 14) : nome.indexOf(' ')) + 1)] : [nome]
        rot += `<text x="${x}" y="${y + raio + rotulo + 6}" text-anchor="middle" font-size="${rotulo}" font-weight="700" fill="${tinta}">${linhas.map((l, i) => `<tspan x="${x}" dy="${i ? rotulo + 2 : 0}">${esc(l)}</tspan>`).join('')}</text>`
        if (atual) rot += `<g transform="translate(${x} ${y + raio + rotulo * 2 + 28})"><rect x="-62" y="-14" width="124" height="26" rx="13" fill="${f.cor}"/><text text-anchor="middle" y="4" font-size="12" font-weight="800" fill="#000">VOCÊ ESTÁ AQUI</text></g>`
        pos.push({ x, y })
      })
      rot += `<text x="${ida ? m0 + 24 : m1 - 24}" y="${y - 26}" text-anchor="${ida ? 'start' : 'end'}" font-size="${rotulo - 1}" font-weight="800" fill="${f.cor}" letter-spacing=".06em">${esc(f.titulo.toUpperCase())}</text>`
      prev = pts[n - 1]; py = y
    })
    const alt = 70 + (F.length - 1) * passo + 70
    return `<svg viewBox="0 0 ${largura} ${alt}" class="metro" role="img" aria-label="Mapa da trilha ${D.trilha.titulo}">
      <defs><filter id="giz" filterUnits="userSpaceOnUse" x="0" y="0" width="${largura}" height="${alt}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="3"/></filter></defs>
      ${caminho}${est}${rot}</svg>`
  }

  window.M1 = { D, icone, aviso, fmt, ir, player, pdf, simulado, metro, aulasDo, $, $$, esc }
})()
