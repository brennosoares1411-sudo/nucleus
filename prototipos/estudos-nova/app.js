{
const $ = s => document.querySelector(s), app = $('#app'), pag = $('#pag'), dlg = $('#dlg')
const IC = { play: '<path d="M7 4l13 8-13 8z"/>', pausa: '<path d="M8 5v14M16 5v14"/>', mais: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', ok: '<path d="M5 12l5 5L20 7"/>', seta: '<path d="m6 9 6 6 6-6"/>', volta: '<path d="m15 5-7 7 7 7"/>', vai: '<path d="m9 5 7 7-7 7"/>', pontos: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', lapis: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', brilho: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>', som: '<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>', relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', papel: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>', livro: '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>', marca: '<path d="M9 15l-3 5h6l2-2M9 15l8-11 4 3-8 11z"/>', area: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/>', cursor: '<path d="M5 3l6 17 2-7 7-2z"/>', casa: '<path d="M4 11l8-7 8 7v9H4z"/>', cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>', capelo: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5"/>', grade: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', dinheiro: '<path d="M3 6h18v12H3zM12 9v6"/>', nota: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', prog: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', antena: '<path d="M12 13v8M8 9a5 5 0 0 1 8 0M5 6a9 9 0 0 1 14 0"/>', troca: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', sobe: '<path d="M12 16V4l-5 5M12 4l5 5M4 20h16"/>', cima: '<path d="m6 15 6-6 6 6"/>', duvida: '<path d="M6 21V4h12l-3 4 3 4H6"/>', fora: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>' }
const i = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const rel = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const bt = (a, ico, txt, cls = '', d = '') => `<button class="bt ${cls}" data-a="${a}" ${d}>${ico ? i(ico) : ''}${txt}</button>`

// ---------- dados ----------
let nid = 0
const FASES = [], MODS = [], AULAS = []
for (const c of CURSOS) for (const [ft, pq, ms] of c.fases) { const f = { id: `f${nid++}`, c: c.id, t: ft, pq }; FASES.push(f)
  for (const [mt, as] of ms) { const m = { id: `m${nid++}`, c: c.id, f: f.id, t: mt }; MODS.push(m)
    for (const [t, min, mid, ok] of as) AULAS.push({ id: `a${nid++}`, c: c.id, m: m.id, t, min, mid, ok: !!ok, s: 0, txt: '' }) } }
const cur = id => CURSOS.find(c => c.id === id), aula = id => AULAS.find(a => a.id === id), pornome = (c, t) => AULAS.find(a => a.c === c && a.t === t)
const doCurso = c => MODS.filter(m => m.c === c).flatMap(m => AULAS.filter(a => a.m === m.id))
const prox = c => { const l = doCurso(c); return l.find(a => !a.ok) }
const pct = c => { const l = doCurso(c); return l.length ? Math.round(l.filter(a => a.ok).length / l.length * 100) : 0 }
const K = CADERNO.map(x => ({ ...x, id: `k${nid++}`, a: pornome(x.c, x.aula).id }))
Object.assign(pornome('saude', 'Bloqueios de ramo'), { s: 760, prof: ['Prof. Marina', 'Prof. Otávio'], txt: 'Quando um dos ramos falha, o ventrículo daquele lado é ativado com atraso. A aula compara o traçado de V1 e V6 nos bloqueios direito e esquerdo.' })
let QS = QUESTOES.map(q => ({ ...q })), RA = RASCUNHOS.map(q => ({ ...q }))
const HSIM = [{ t: 'Eletrocardiograma', d: '27 dez', c: 7, n: 10 }, { t: 'Todos os temas', d: '21 dez', c: 13, n: 20 }]
const HDET = [{ t: 'Prova', d: '30 dez', c: 22, n: 30, p: 1 }, { t: 'Só placas', d: '29 dez', c: 17, n: 20 }, { t: 'Prova', d: '28 dez', c: 18, n: 30, p: 1 }]
const CERT = [['Lógica de Programação', 'dezembro de 2026'], ['Boas Práticas Clínicas', 'maio de 2025'], ['Suporte Básico de Vida', 'março de 2025']]
const letra = t => `<span class="tit ${t.split(' ').some(w => w.length > 9) ? 'lg' : ''}">${e(t)}</span>`
const mk = c => `data-c style="--ca:${c.a};--cb:${c.b}"`

const S = { tela: 'inicio', id: null, aba: 'aulas', menu: null, ed: false, ponte: true, lado: 'notas', filtro: 'tudo', toca: false, vel: 1, escr: null, gem: null, wiki: false, fer: 'seta', cor: 'am', z: 1, cf: 'tudo', cc: '', cb: '', tema: 0, qtd: 20, gab: 'fim', pv: null, tw: null, prof: 0, edK: null, abertos: {} }
const pref = { ap: innerWidth < 700 ? 'cel' : 'pc', vis: 'nucleus', tema: '' }
try { Object.assign(pref, JSON.parse(localStorage.getItem('proto-estudos') || '{}')) } catch {}
let ultima = pornome('saude', 'Bloqueios de ramo').id

// ---------- desenhos do vídeo ----------
const V1 = 'h14 q6 -9 12 0 h8 l4 -14 l5 26 q7 -62 16 -12 h8 q10 14 22 0 h24', V6 = 'h14 q6 -9 12 0 h8 l2 4 l5 -50 l5 62 q6 2 12 -16 h8 q10 -20 22 0 h25'
function arte(c, t = '') {
  const k = c.arte, F = 'font-family="Archivo" font-weight="800"'
  if (k === 'ecg') return `<svg viewBox="0 0 640 360" role="img" aria-label="Traçado de ECG com V1 e V6"><defs><pattern id="g1" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#f5a9a4" stroke-width=".7"/></pattern><pattern id="g5" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#e67d78" stroke-width="1.4"/></pattern></defs><rect width="640" height="360" fill="#ffe9e4"/><rect width="640" height="360" fill="url(#g1)"/><rect width="640" height="360" fill="url(#g5)"/><g fill="none" stroke="#1a1010" stroke-width="3" stroke-linejoin="round"><path d="M0 130 ${Array(6).fill(V1).join(' ')}"/><path d="M0 270 ${Array(6).fill(V6).join(' ')}"/></g><g ${F} font-size="24" fill="#1a1010"><text x="14" y="58">V1</text><text x="14" y="202">V6</text></g><rect class="varre" x="-60" width="60" height="360" fill="#ffffff70"/></svg>`
  if (k === 'pontos') return `<svg viewBox="0 0 640 360" role="img" aria-label="Gráfico de regressão linear"><rect width="640" height="360" fill="#0d1a38"/><path d="M70 30V310H610" stroke="#8fb0ff" stroke-width="3" fill="none"/>${Array.from({ length: 34 }, (_, n) => `<circle cx="${90 + n * 15}" cy="${(285 - n * 6.6 + Math.sin(n * 2.7) * 34).toFixed(0)}" r="6" fill="#5b8cff"/>`).join('')}<path d="M80 290L600 62" stroke="#ffd447" stroke-width="5"/><text x="330" y="350" ${F} font-size="20" fill="#c9d8ff">horas de estudo</text><rect class="varre" x="-60" width="60" height="360" fill="#ffffff14"/></svg>`
  const w = k === 'fala' ? (t.includes('Although') ? 'although' : 'once upon a time') : t || c.t
  return `<svg viewBox="0 0 640 360" role="img" aria-label="${e(w)}"><rect width="640" height="360" fill="#1d1426"/><rect x="0" y="236" width="640" height="124" fill="${c.a}"/><text x="320" y="180" text-anchor="middle" ${F} font-size="${w.length > 12 ? 56 : 96}" fill="#fff">${e(w)}</text><text x="320" y="312" text-anchor="middle" ${F} font-size="38" fill="#000">${k === 'fala' ? 'repeat after me' : e(c.t)}</text><rect class="varre" x="-60" width="60" height="360" fill="#ffffff1c"/></svg>`
}

// ---------- peças ----------
const mn = (id, ico, rot, itens, cls = '') => `<div class="mn">${ico === 'pontos' ? `<button class="ic" data-a="menu" data-v="${id}" aria-label="${rot}" aria-expanded="${S.menu === id}">${i('pontos')}</button>` : bt('menu', ico, rot, '', `data-v="${id}" aria-expanded="${S.menu === id}"`)}${S.menu === id ? `<div class="pop ${cls}">${itens.map(([a, ic, t, v = '']) => `<button data-a="${a}" data-v="${v}">${i(ic)}${t}</button>`).join('')}</div>` : ''}</div>`
const alto = at => `<div class="alto"><div class="tabs">${[['inicio', 'Início'], ['cursos', 'Cursos'], ['caderno', 'Caderno']].map(([k, n]) => `<button class="tit" data-a="ir" data-v="${k}" ${at === k ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</div>
  <div class="busca">${i('busca')}<input id="busca" type="search" autocomplete="off" placeholder="Buscar ou colar um link" aria-label="Buscar ou colar um link"><div class="acha" id="acha" hidden></div></div>
  <button class="ponte ${S.ponte ? '' : 'off'}" data-a="ir" data-v="ponte" aria-label="Ponte ${S.ponte ? 'ligada' : 'desligada'}"><i></i><span>Ponte</span></button>
  ${mn('geral', 'pontos', 'Mais', [['novo', 'mais', 'Novo curso'], ['ir', 'prog', 'Progresso e certificados', 'progresso'], ['ir', 'antena', 'Ponte do PC', 'ponte']])}</div>`
const barra = p => `<span class="barra"><i style="width:${p}%"></i></span>`
const dur = a => a.mid === 'pdf' ? 'PDF' : a.mid === 'livro' ? 'leitura' : `${a.min} min`
const linhaAula = (a, at, pre) => `<button class="au ${a.id === at ? 'agora' : ''}" data-a="aula" data-v="${a.id}" ${a.id === at ? 'aria-current="true"' : ''}><span class="bola ${a.ok ? 'ok' : ''}">${i(a.id === at && !a.ok ? 'play' : 'ok')}</span><span class="n">${pre ?? ''}${e(a.t)}</span><small>${a.id === at && a.s && !a.ok ? `parou em ${rel(a.s)}` : dur(a)}</small></button>`

// ---------- Início ----------
function inicio() {
  const a0 = aula(ultima), a = a0 && !a0.ok ? a0 : prox(a0?.c) ?? AULAS.find(x => !x.ok), c = cur(a.c), m = MODS.find(x => x.id === a.m)
  const outros = CURSOS.filter(x => x.id !== c.id && pct(x.id) > 0 && pct(x.id) < 100), ps = K.filter(k => k.k === 'p' && cur(k.c).tipo === 'Idioma')
  return `${alto('inicio')}<div class="cont" ${mk(c)}><div><p>${e(c.t)}, ${e(m.t)}</p><h1 class="tit">${e(a.t)}</h1>
    ${a.min ? `${barra(a.s / a.min / .6)}<p>${a.s ? `Parou em ${rel(a.s)} de ${rel(a.min * 60)}` : `${a.min} minutos`}</p>` : `<p>${a.mid === 'pdf' ? 'PDF para ler e grifar' : 'Leitura no livro'}</p>`}
    ${bt('aula', 'play', a.s ? 'Continuar' : a.mid === 'pdf' ? 'Abrir o PDF' : 'Começar a aula', 'pri', `data-v="${a.id}"`)}</div>
    <button class="tela" data-a="aula" data-v="${a.id}" aria-label="Abrir ${e(a.t)}">${arte(c, a.t)}<span class="toque"><span>${i('play')}</span></span></button></div>
  ${outros.length ? `<section><h2 class="tit h2" style="margin-bottom:14px">Outros cursos</h2><div class="dois">${outros.map(o => { const p = prox(o.id); return `<article class="anda" ${mk(o)}><button class="capa" data-a="curso" data-v="${o.id}">${letra(o.t)}</button><div class="tx"><span class="sua peq">Próxima aula</span><b>${e(p.t)}</b><span class="sua peq">${dur(p)}, curso em ${pct(o.id)}%</span>${bt('aula', 'play', 'Continuar', '', `data-v="${p.id}"`)}</div></article>` }).join('')}</div></section>` : ''}
  <section><h2 class="tit h2" style="margin-bottom:14px">Treinar</h2><div class="treinar">
    <article class="tr det"><div class="pl"><img src="placas/A-14.png" alt=""><img src="placas/R-1.png" alt=""><img src="placas/R-19.png" alt=""></div><h3>Prova do Detran</h3><span class="tit grande">71%</span><p>é a sua chance de passar hoje. O tema que mais derruba é ${TEMAS[2].toLowerCase()}.</p><div class="lin">${bt('detran', 'play', 'Fazer a prova', 'pri', 'data-v="prova"')}${bt('ir', '', 'Treinar por tema', '', 'data-v="detran"')}</div></article>
    <article class="tr"><h3>Palavras</h3><span class="tit grande">${e(ps[0]?.x ?? 'Nenhuma')}</span><p class="sua">Lembra o que é? Inglês tem ${ps.length} palavras guardadas.</p>${bt('palavras', 'play', `Treinar ${Math.min(10, ps.length)}`, 'pri')}</article>
    <article class="tr"><h3>Simulados dos cursos</h3><div class="sims">${[['saude', '7 de 10'], ['dados', 'ainda não fez']].map(([k, r]) => `<button data-a="simc" data-v="${k}"><b>${cur(k).t}</b><span class="sua peq">${r}</span></button>`).join('')}</div>${bt('refazer', 'troca', 'Refazer os 3 erros')}</article>
  </div></section>`
}

// ---------- Cursos ----------
const cartao = c => { const l = doCurso(c.id), p = pct(c.id); return `<button class="cur" ${mk(c)} data-a="curso" data-v="${c.id}"><span class="capa">${letra(c.t)}</span><span class="tx"><span>${p === 100 ? 'Concluído' : p ? `${p}%` : 'Começar'}</span><small>${l.length} ${l.length === 1 ? 'aula' : 'aulas'}</small>${p && p < 100 ? barra(p) : ''}</span></button>` }
function cursos() {
  const g = [CURSOS.filter(c => pct(c.id) > 0 && pct(c.id) < 100), CURSOS.filter(c => pct(c.id) === 0), CURSOS.filter(c => pct(c.id) === 100)]
  return `${alto('cursos')}<section style="margin-top:14px"><div class="cab"><h2 class="tit h2">Em andamento</h2>${bt('novo', 'mais', 'Novo curso', 'pri')}</div><div class="grade">${g[0].map(cartao).join('')}</div></section>
  ${g[1].length ? `<section><h2 class="tit h2" style="margin-bottom:14px">Para começar</h2><div class="grade">${g[1].map(cartao).join('')}</div></section>` : ''}
  <section><details><summary><h2 class="tit h2">Concluídos</h2><span class="sua">${g[2].length}</span><span class="seta">${i('seta')}</span></summary><div class="grade" style="margin-top:10px">${g[2].map(cartao).join('')}</div></details></section>`
}

// ---------- Curso ----------
function curso() {
  const c = cur(S.id), l = doCurso(c.id), p = prox(c.id), tot = l.reduce((t, a) => t + a.min, 0)
  const ed = (t, id) => S.ed ? `<button class="ic p" data-a="subir" data-t="${t}" data-v="${id}" aria-label="Subir">${i('cima')}</button><button class="ic p" data-a="descer" data-t="${t}" data-v="${id}" aria-label="Descer">${i('seta')}</button><button class="ic p" data-a="renomear" data-t="${t}" data-v="${id}" aria-label="Editar">${i('lapis')}</button><button class="ic p" data-a="apagar" data-t="${t}" data-v="${id}" aria-label="Apagar">${i('lixo')}</button>` : ''
  const mods = f => MODS.filter(m => m.f === f.id).map(m => { const as = AULAS.filter(a => a.m === m.id), n = as.filter(a => a.ok).length
    return `<details class="mod" data-m="${m.id}" ${S.abertos[m.id] ?? (S.ed || as.some(a => a.id === p?.id)) ? 'open' : ''}><summary>${as.length && n === as.length ? `<span class="bola ok">${i('ok')}</span>` : ''}${e(m.t)}<small>${n ? `${n} de ${as.length}` : `${as.length} ${as.length === 1 ? 'aula' : 'aulas'}`}</small>${ed('m', m.id)}<span class="seta">${i('seta')}</span></summary><div class="aus">${as.map(a => S.ed ? `<div class="edl">${linhaAula(a, p?.id)}${ed('a', a.id)}</div>` : linhaAula(a, p?.id)).join('')}${S.ed ? bt('novaaula', 'mais', 'Aula', 'txt', `data-v="${m.id}"`) : ''}</div></details>` }).join('')
  const corpo = S.aba === 'aulas' ? `<div class="colu">${S.ed ? `<div class="lin" style="margin-bottom:8px">${bt('novomod', 'mais', 'Módulo')}${bt('novafase', 'mais', 'Fase')}${bt('editar', 'ok', 'Pronto', 'pri')}</div>` : ''}${FASES.filter(f => f.c === c.id).map(f => `${f.t ? `<div class="fase"><div class="lin"><h2 class="tit">${e(f.t)}</h2>${ed('f', f.id)}</div>${f.pq ? `<p>${e(f.pq)}</p>` : ''}</div>` : ''}${mods(f)}`).join('')}</div>`
    : S.aba === 'simulados' ? simulados(c) : `<div style="max-width:760px">${bloquinho(K.filter(k => k.c === c.id))}</div>`
  return `${alto('cursos')}<header class="faixa" ${mk(c)}><div class="topo"><button class="volta" data-a="ir" data-v="cursos">${i('volta')}Cursos</button>${mn('curso', 'pontos', 'Opções do curso', [['editar', 'lapis', S.ed ? 'Sair da edição' : 'Editar aulas e ordem'], ['renomear', 'papel', 'Nome e descrição', c.id], ['origem', 'fora', 'Abrir a origem'], ['apagar', 'lixo', 'Excluir curso', c.id]])}</div>
    <h1 class="tit">${e(c.t)}</h1><div class="rod"><p>${e(c.sobre)} ${l.length} aulas${tot ? `, ${Math.floor(tot / 60)} h ${tot % 60} min de vídeo` : ''}.</p><div class="an"><p><span>${l.filter(a => a.ok).length} de ${l.length}</span><span>${pct(c.id)}%</span></p>${barra(pct(c.id))}</div>${p ? bt('aula', 'play', pct(c.id) ? 'Continuar' : 'Começar', 'pri', `data-v="${p.id}"`) : ''}</div></header>
    <section class="sc" ${mk(c)}><div class="seg" style="margin-bottom:16px">${[['aulas', 'Aulas'], ['simulados', 'Simulados'], ['caderno', 'Caderno do curso']].map(([k, n]) => `<button data-a="aba" data-v="${k}" aria-pressed="${S.aba === k}">${n}</button>`).join('')}</div>${corpo}</section>`
}
const barrasTema = l => `<div class="temas">${l.map(([t, c, n]) => `<div><span>${t}</span>${barra(c / n * 100)}<b>${c}/${n}</b></div>`).join('')}</div>`
function simulados(c) {
  if (c.id !== 'saude') return `<div class="vazio">Este curso ainda não tem questões. Escreva a primeira, importe os quizzes do Trilhas ou peça ao Gemini para fazer a partir das suas notas.<div class="lin" style="margin-top:14px">${bt('novaq', 'mais', 'Nova questão')}${bt('faz', 'sobe', 'Importar', '', 'data-v="Aqui abre o seletor de arquivos do Trilhas"')}${bt('faz', 'brilho', 'Gerar com o Gemini', '', 'data-v="O Gemini cria rascunhos a partir das suas notas"')}</div></div>`
  const item = (q, r) => `<div class="rev"><small class="sua">${{ multipla: 'Múltipla escolha', vf: 'Verdadeiro ou falso', numerica: 'Numérica', aberta: 'Aberta' }[q.tipo]}, ${e(q.tema)}</small><b>${e(q.q)}</b><span class="sua">Resposta: ${e(q.ops?.[0] ?? q.certa)}</span><div class="lin">${r ? bt('aprovar', 'ok', 'Aprovar', '', `data-v="${RA.indexOf(q)}"`) : ''}${bt('tirarq', 'lixo', 'Apagar', 'txt', `data-r="${r ? 1 : ''}" data-v="${(r ? RA : QS).indexOf(q)}"`)}</div></div>`
  return `<div class="modos"><div class="modo g"><h3 class="tit">Novo simulado</h3><div class="lin" style="width:100%"><label style="flex:1">Tema<select class="cx" id="simtema"><option value="">Todos</option>${[...new Set(QS.map(q => q.tema))].map(t => `<option>${e(t)}</option>`).join('')}</select></label><label style="flex:1">Tempo<select class="cx" id="simtempo"><option value="0">Sem limite</option><option value="10">10 min</option><option value="30">30 min</option></select></label></div>${bt('simular', 'play', 'Começar', 'pri')}</div>
    <div class="modo g"><h3 class="tit">Onde você erra</h3><div style="width:100%">${barrasTema([['Bloqueios', 2, 5], ['Eixo', 4, 6], ['Intervalos', 8, 9]])}</div>${bt('refazer', 'troca', 'Refazer os 3 erros')}</div></div>
    <h2 class="tit h2" style="margin:30px 0 6px">Feitos</h2><ul class="hist">${HSIM.map(h => `<li><b>${e(h.t)}</b><span class="sua">${h.d}</span><span>${h.c} de ${h.n}</span></li>`).join('')}</ul>
    ${RA.length ? `<h2 class="tit h2" style="margin:30px 0 6px">Rascunhos do Gemini</h2><div style="max-width:760px">${RA.map(q => item(q, 1)).join('')}</div>` : ''}
    <details style="margin-top:26px;max-width:760px"><summary><h2 class="tit h2">Banco de questões</h2><span class="sua">${QS.length}</span><span class="seta">${i('seta')}</span></summary><div class="lin" style="margin:8px 0 12px">${bt('novaq', 'mais', 'Nova questão')}${bt('geraq', 'brilho', 'Gerar com o Gemini')}${bt('faz', 'sobe', 'Importar', '', 'data-v="Aqui abre o seletor de arquivos do Trilhas"')}</div>${QS.map(q => item(q)).join('')}</details>`
}

// ---------- notas ----------
const ondeK = k => k.k === 'g' ? `p. ${k.s}` : k.s == null ? 'aula' : rel(k.s)
function notaH(k, lugar) {
  if (S.edK === k.id) return `<form class="escr" data-f="edk" data-v="${k.id}"><textarea class="cx" id="edk" rows="3">${e(k.x)}</textarea><div class="lin"><button class="bt pri">Salvar</button>${bt('edkfim', '', 'Cancelar')}</div></form>`
  const idi = cur(k.c).tipo === 'Idioma'
  const corpo = k.k === 'p' ? `<b>${e(k.x)}</b>, ${e(k.sig)}${k.fr ? `<small>${e(k.fr)}</small>` : ''}` : k.k === 'g' ? `<mark class="${k.cor}">${e(k.x)}</mark>${k.com ? `<small>${e(k.com)}</small>` : ''}` : `${e(k.x)}${k.ia ? '<small>Feita com o Gemini</small>' : ''}`
  return `<div class="nt ${k.nova ? 'nova' : ''}"><button class="m" data-a="irk" data-v="${k.id}" title="Ir para este ponto">${ondeK(k)}</button><div><p>${corpo}</p>${lugar ? `<small>${e(aula(k.a)?.t)}</small>` : ''}</div><div class="lin" style="gap:0;flex-wrap:nowrap">${k.k === 'p' && idi ? `<button class="ic p" data-a="ouvir" data-v="${e(k.x)}" aria-label="Ouvir ${e(k.x)}">${i('som')}</button>` : ''}${mn('k' + k.id, 'pontos', 'Opções', [['explicar', 'brilho', 'Explicar com o Gemini', k.id], ['wiki', 'busca', 'O que é isso?', k.id], ['edk', 'lapis', 'Editar', k.id], ['tirark', 'lixo', 'Apagar', k.id]])}</div></div>`
}
const bloquinho = l => l.length ? l.map(k => notaH(k, true)).join('') : '<p class="vazio">Nada guardado ainda. O que você anotar nas aulas aparece aqui.</p>'

// ---------- Aula ----------
const visiveis = a => K.filter(k => k.a === a.id && (S.filtro === 'tudo' || k.k === S.filtro)).sort((x, y) => (x.s ?? -1) - (y.s ?? -1))
function midia(a, c) {
  if (a.mid === 'pdf') { const gs = K.filter(k => k.k === 'g' && k.a === a.id)
    return `<div class="pdf ${S.fer === 'marca' ? 'marca-on' : ''}"><div class="fer">${[['seta', 'cursor', 'Ler'], ['marca', 'marca', 'Grifar'], ['area', 'area', 'Área']].map(([k, ic, n]) => `<button class="f" data-a="fer" data-v="${k}" aria-pressed="${S.fer === k}">${i(ic)}${n}</button>`).join('')}${S.fer === 'seta' ? '' : [['am', 'Amarelo'], ['vd', 'Verde'], ['az', 'Azul'], ['rs', 'Rosa']].map(([k, n]) => `<button class="cor" data-a="cor" data-v="${k}" aria-label="${n}" aria-pressed="${S.cor === k}"><i class="${k}"></i></button>`).join('')}<span class="sep peq">Página 1 de 14</span><button class="ic" data-a="zoom" data-v="-.15" aria-label="Diminuir"><b>−</b></button><button class="ic" data-a="zoom" data-v=".15" aria-label="Aumentar"><b>+</b></button></div>
      <div class="folha" style="--z:${S.z}">${APOSTILA.map((l, n) => Array.isArray(l) ? `<h3>${l[1]}</h3>` : (g => `<span class="fr ${g?.cor ?? ''}" data-a="frase" data-v="${n}">${l}</span> `)(gs.find(k => k.f === n))).join('')}</div></div>` }
  if (a.mid === 'livro') return `<div class="vid"><div class="fora"><h2 class="tit" style="--f:44px">${e(a.t)}</h2><p>Leia no livro e volte aqui para anotar e concluir.</p></div></div>`
  if (a.mid === 'tg' && !S.ponte) return `<div class="vid"><div class="fora"><h2 class="tit" style="--f:40px">Ponte desligada</h2><p>Este vídeo vem do Telegram pelo seu PC. Veja se a ponte está aberta e se o Tailscale está ligado.</p><div class="lin">${bt('ponte', 'troca', 'Tentar de novo')}${bt('faz', 'fora', 'Abrir no Telegram', '', 'data-v="No app, abre o Telegram na mensagem do vídeo"')}</div></div></div>`
  return `<div class="vid ${S.toca ? 'toca' : ''}" id="vid" ${mk(c)}>${arte(c, a.t)}<button class="toque" data-a="toca" aria-label="Tocar ou pausar"><span>${i('play')}</span></button><div class="ctl"><button class="ic" data-a="toca" aria-label="Tocar ou pausar" id="btoca">${i(S.toca ? 'pausa' : 'play')}</button><button class="ic so-pc" data-a="pula" data-v="-10" aria-label="Voltar 10 segundos" title="Tecla J">${i('volta')}</button><button class="ic so-pc" data-a="pula" data-v="10" aria-label="Avançar 10 segundos" title="Tecla L">${i('vai')}</button><span id="tempo">${rel(a.s)}</span><button class="trilho" data-a="trilho" aria-label="Linha do vídeo"><i class="ja" id="ja" style="width:${a.s / a.min / .6}%"></i>${K.filter(k => k.a === a.id && k.s != null).map(k => `<i class="pt" style="left:${k.s / a.min / .6}%"></i>`).join('')}</button><span>${rel(a.min * 60)}</span><button class="ic" data-a="vel" aria-label="Velocidade">${S.vel}×</button></div></div>`
}
function telaAula() {
  const a = aula(S.id), c = cur(a.c), l = doCurso(c.id), n = l.indexOf(a), temV = a.mid === 'tg' || a.mid === 'yt', gems = [...(temV ? [['gemini', 'brilho', 'Resumir o vídeo', 'video']] : []), ['gemini', 'brilho', 'Resumir as notas', 'notas'], ['gemini', 'brilho', 'Gerar questões', 'questoes']]
  const mais = [['palavra', 'livro', 'Guardar palavra'], ['wiki', 'busca', 'O que é isso?'], ['fontes', 'papel', 'Fontes e PDFs'], ['renomear', 'lapis', 'Editar aula', a.id]]
  const escr = S.escr && (S.escr.p ? `<form class="escr" data-f="palavra"><b>Palavra${S.escr.s != null ? ` em ${rel(S.escr.s)}` : ''}</b><input class="cx" id="px" placeholder="Palavra ou termo" required><input class="cx" id="ps" placeholder="Significado"><input class="cx" id="pf" placeholder="Frase (opcional)"><div class="lin"><button class="bt pri">Guardar</button>${bt('fechaescr', '', 'Cancelar')}</div></form>`
    : `<form class="escr" data-f="nota"><b>${S.escr.s != null ? `Nota em ${rel(S.escr.s)}` : 'Nota da aula'}</b><textarea class="cx" id="nx" rows="3" placeholder="Escreva e aperte Enter"></textarea><div class="lin"><button class="bt pri">Guardar</button>${bt('fechaescr', '', 'Cancelar')}</div></form>`)
  const notas = visiveis(a), ts = [['tudo', 'Tudo'], ['n', 'Notas'], ['p', 'Palavras'], ['g', 'Grifos']].filter(([k]) => k === 'tudo' || K.some(x => x.a === a.id && x.k === k))
  const concl = a.ok ? bt('desfaz', 'ok', 'Concluída') : bt('conclui', 'ok', l[n + 1] ? 'Concluir e seguir' : 'Concluir', 'pri')
  return `<div class="aula" ${mk(c)}><div class="esq"><div class="topo"><button class="volta" data-a="curso" data-v="${c.id}">${i('volta')}${e(c.t)}</button><span class="an">${barra(pct(c.id))}aula ${n + 1} de ${l.length}</span></div>${midia(a, c)}
    <div class="info"><div><h1 class="tit">${e(a.t)}</h1></div>${a.prof ? `<select class="cx" id="prof" style="width:auto" aria-label="Professor">${a.prof.map((p, k) => `<option ${S.prof === k ? 'selected' : ''}>${p}</option>`).join('')}</select>` : ''}<span class="so-pc">${bt('anotar', 'lapis', 'Anotar', '', 'title="Tecla N"')}</span><span class="so-pc">${concl}</span>${mn('aula', 'pontos', 'Mais opções da aula', mais)}</div>${a.txt ? `<p class="sobre">${e(a.txt)}</p>` : ''}</div>
    <aside class="lado"><header><div class="seg">${[['notas', 'Notas'], ['aulas', 'Aulas']].map(([k, t]) => `<button data-a="lado" data-v="${k}" aria-pressed="${S.lado === k}">${t}</button>`).join('')}</div>${mn('gem', 'brilho', 'Gemini', gems)}</header><div class="rola">
    ${S.gem ? `<div class="gem"><b>${e(S.gem.t)}</b><p>${e(S.gem.x)}</p><div class="lin">${S.gem.wait ? '' : bt('guardagem', 'ok', S.gem.q ? 'Ver em Simulados' : 'Guardar nota', 'pri') + bt('fechagem', '', 'Descartar', 'txt')}</div></div>` : ''}
    ${S.lado === 'notas' ? `${escr || ''}${ts.length > 2 ? `<div class="chips">${ts.map(([k, t]) => `<button data-a="filtro" data-v="${k}" aria-pressed="${S.filtro === k}">${t}</button>`).join('')}</div>` : ''}${notas.map(k => notaH(k)).join('') || (escr ? '' : `<p class="sua" style="padding:8px 0">${a.mid === 'pdf' ? 'Escolha Grifar e toque numa frase. O grifo aparece aqui.' : 'Nenhuma nota nesta aula. Toque em Anotar: o vídeo pausa e a nota fica presa ao minuto.'}</p>`)}`
      : MODS.filter(m => m.c === c.id).map(m => `<h3>${e(m.t)}</h3>${AULAS.filter(x => x.m === m.id).map(x => linhaAula(x, a.id)).join('')}`).join('')}</div></aside>
    <div class="barral">${bt('anotar', 'lapis', 'Anotar')}${a.ok ? concl : bt('conclui', 'ok', 'Concluir', 'pri')}</div></div>`
}

// ---------- Caderno ----------
function listaCad() {
  const q = norm(S.cb), l = K.filter(k => (S.cf === 'tudo' || k.k === S.cf) && (!S.cc || k.c === S.cc) && (!q || norm(`${k.x} ${k.sig ?? ''} ${k.com ?? ''} ${aula(k.a)?.t}`).includes(q)))
  return CURSOS.filter(c => l.some(k => k.c === c.id)).map(c => `<article class="bloco" ${mk(c)}><button class="capa" data-a="curso" data-v="${c.id}"><span class="tit">${e(c.t)}</span></button><div>${l.filter(k => k.c === c.id).map(k => notaH(k, true)).join('')}</div></article>`).join('') || '<p class="vazio">Nada encontrado no caderno.</p>'
}
const caderno = () => `${alto('caderno')}<section style="margin-top:14px"><div class="lin" style="margin-bottom:18px"><input class="cx" id="cadbusca" type="search" placeholder="Buscar no caderno" value="${e(S.cb)}" style="flex:1 1 220px"><select class="cx" id="cadcurso" style="flex:0 1 200px" aria-label="Curso"><option value="">Todos os cursos</option>${CURSOS.filter(c => K.some(k => k.c === c.id)).map(c => `<option value="${c.id}" ${S.cc === c.id ? 'selected' : ''}>${e(c.t)}</option>`).join('')}</select><div class="seg">${[['tudo', 'Tudo'], ['n', 'Notas'], ['g', 'Grifos'], ['p', 'Palavras']].map(([k, t]) => `<button data-a="cf" data-v="${k}" aria-pressed="${S.cf === k}">${t}</button>`).join('')}</div>${S.cf === 'p' ? bt('palavras', 'play', 'Treinar palavras', 'pri') : ''}</div><div class="cad" id="cad">${listaCad()}</div></section>`

// ---------- Detran ----------
const seg = (nome, k, ops) => `<div class="lin"><span class="peq">${nome}</span><div class="seg">${ops.map(([v, t]) => `<button data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${String(S[k]) === String(v)}">${t}</button>`).join('')}</div></div>`
const detran = () => `${alto('')}<header class="dtopo"><button class="volta" data-a="ir" data-v="inicio">${i('volta')}Início</button><div><h1 class="tit">Prova do Detran</h1><p>30 questões, 60 minutos, passa com 20.</p></div><div><div class="tit num">71%</div><p>chance de passar</p></div></header>
  <section><div class="modos"><div class="modo g"><h3 class="tit">Prova</h3><p class="sua">Como no dia, com relógio.</p>${seg('Gabarito', 'gab', [['fim', 'Só no fim'], ['hora', 'A cada questão']])}${bt('detran', 'play', 'Começar a prova', 'pri', 'data-v="prova"')}</div>
  <div class="modo g"><h3 class="tit">Treino por tema</h3><label>Tema<select class="cx" id="dtema"><option value="0">Todos os temas</option>${Object.entries(TEMAS).map(([k, t]) => `<option value="${k}" ${+k === S.tema ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${seg('Quantas', 'qtd', [[10, '10'], [20, '20'], [30, '30']])}${bt('detran', 'play', 'Começar o treino', 'pri', 'data-v="tema"')}</div>
  <div class="modo"><h3 class="tit">Refazer os erros</h3><p class="sua">11 na fila. Cada uma sai com 2 acertos seguidos.</p>${bt('detran', 'troca', 'Refazer', '', 'data-v="erros"')}</div><div class="modo"><h3 class="tit">Só placas</h3><p class="sua">130 placas do manual do Contran.</p>${bt('detran', 'play', 'Treinar placas', '', 'data-v="placas"')}</div><div class="modo"><h3 class="tit">Banco todo</h3><p class="sua">Faltam 1.310 de 1.500.</p>${barra(13)}${bt('detran', 'play', 'Seguir', '', 'data-v="banco"')}</div></div></section>
  <section><h2 class="tit h2" style="margin-bottom:14px">Acertos por tema</h2>${barrasTema([[TEMAS[1], 41, 52], [TEMAS[2], 17, 31], [TEMAS[3], 22, 28], [TEMAS[4], 13, 17]])}</section>
  <section><h2 class="tit h2">Feitos</h2><ul class="hist">${HDET.map(h => `<li><b>${h.t}</b><span class="sua">${h.d}</span>${h.p ? `<span class="${h.c >= 20 ? 'pass' : 'repr'}">${h.c >= 20 ? 'Passou' : 'Não passou'}</span>` : ''}<span>${h.c} de ${h.n}</span></li>`).join('')}</ul></section>`

// ---------- prova (Detran e cursos) ----------
const embar = (q, n) => ({ ...q, ordem: q.ops ? (q.tipo === 'vf' ? [0, 1] : q.ops.map((_, k) => k).sort((x, y) => ((x * 7 + n * 5 + 3) % 11) - ((y * 7 + n * 5 + 3) % 11))) : null })
function abrirProva(qs, o) { S.pv = { qs: qs.map(embar), i: 0, m: {}, d: {}, fim: o.min ? Date.now() + o.min * 6e4 : 0, ini: Date.now(), ...o }; ir('prova') }
const certaQ = (q, m) => q.tipo === 'aberta' ? m?.auto === true : q.ops ? m === 0 : m != null && String(m).trim() === q.certa
const feitaQ = (q, m) => q.tipo === 'aberta' ? !!m?.x : m != null && m !== ''
function prova() {
  const P = S.pv, q = P.qs[P.i], m = P.m[P.i], mostra = P.gab === 'hora' && feitaQ(q, m) && q.ops
  if (P.res) return resultado(P)
  return `<div class="prova"><header><button class="ic" data-a="sairprova" aria-label="Sair">${i('x')}</button><b>${e(P.t)}</b><span class="tp" id="tp"></span>${bt('entregar', '', P.prova ? 'Entregar' : 'Encerrar')}</header>
  <div class="regua" style="--n:${Math.min(30, P.qs.length)}">${P.qs.map((x, k) => { const f = feitaQ(x, P.m[k]); return `<button data-a="vaiq" data-v="${k}" class="${f ? P.gab === 'hora' && x.ops ? certaQ(x, P.m[k]) ? 'ce' : 'er' : 'f' : ''} ${P.d[k] ? 'd' : ''}" ${k === P.i ? 'aria-current="true"' : ''} aria-label="Questão ${k + 1}">${k + 1}</button>` }).join('')}</div>
  ${q.p ? `<img class="placa" src="placas/${q.p}.png" alt="Placa da questão">` : ''}<p class="sua">${TEMAS[q.m] ?? e(q.tema)}</p><h1 class="enun">${e(q.q)}</h1>
  ${q.ops ? `<div class="ops">${q.ordem.map((o, k) => `<button class="op ${mostra ? (o === 0 ? 'ce' : o === m ? 'er' : '') : o === m ? 'sel' : ''}" data-a="marca" data-v="${o}" ${mostra ? 'disabled' : ''}><i>${'ABCDE'[k]}</i>${e(q.ops[o])}</button>`).join('')}</div>${mostra && q.x ? `<p class="expl">${e(q.x)}</p>` : ''}`
    : q.tipo === 'numerica' ? `<div class="ops"><input class="cx" id="num" inputmode="decimal" placeholder="Sua resposta" value="${e(m)}" style="font-size:24px;max-width:240px"></div>`
      : `<div class="ops"><textarea class="cx" id="aberta" rows="5" placeholder="Sua resposta">${e(m?.x)}</textarea>${m?.v ? `<div class="expl"><b>Resposta esperada</b><p>${e(q.certa)}</p><div class="lin" style="margin-top:10px">${bt('auto', 'ok', 'Acertei', m.auto === true ? 'pri' : '', 'data-v="1"')}${bt('auto', 'x', 'Errei', m.auto === false ? 'pri' : '', 'data-v=""')}</div></div>` : `<div>${bt('comparar', '', 'Comparar com a esperada')}</div>`}</div>`}
  <footer>${bt('vaiq', 'volta', 'Anterior', '', `data-v="${P.i - 1}" ${P.i ? '' : 'disabled'}`)}${bt('duvida', 'duvida', 'Dúvida', P.d[P.i] ? 'pri' : '', `aria-pressed="${!!P.d[P.i]}"`)}<span class="sp"></span>${P.i < P.qs.length - 1 ? bt('vaiq', '', 'Próxima', 'pri', `data-v="${P.i + 1}"`) : bt('entregar', '', P.prova ? 'Entregar a prova' : 'Ver o resultado', 'pri')}</footer></div>`
}
function resultado(P) {
  const R = P.res, tt = {}
  for (const r of R) { const t = TEMAS[r.q.m] ?? r.q.tema; (tt[t] ??= [0, 0])[1]++; if (r.ok) tt[t][0]++ }
  const c = R.filter(r => r.ok).length, er = R.filter(r => !r.ok), txt = r => r.q.ops ? (r.m == null ? 'em branco' : r.q.ops[r.m]) : r.q.tipo === 'aberta' ? r.m?.x || 'em branco' : r.m || 'em branco'
  return `<div class="prova"><header><button class="volta" data-a="${P.volta === 'curso' ? 'simc' : 'ir'}" data-v="${P.volta === 'curso' ? 'saude' : 'detran'}">${i('volta')}Voltar</button></header><div class="placar"><span class="tit">${c}</span><div><h1 class="tit h2">${P.prova ? c >= 20 ? 'Você passaria' : `Faltaram ${20 - c} para passar` : `de ${R.length} certas`}</h1><p class="sua">${P.prova ? `${c} de ${R.length}, ` : ''}em ${rel((P.fimEm - P.ini) / 1000)}</p></div></div>
  ${barrasTema(Object.entries(tt).map(([t, [a, b]]) => [t, a, b]))}<div class="lin" style="margin:22px 0">${er.length ? bt('refazpv', 'troca', er.length === 1 ? 'Refazer o erro' : `Refazer os ${er.length} erros`, 'pri') : ''}${bt('denovo', '', P.prova ? 'Outra prova' : 'Fazer de novo')}</div>
  ${er.length ? `<h2 class="tit h2" style="margin-bottom:12px">O que você errou</h2>${er.map(r => `<div class="rev">${r.q.p ? `<img src="placas/${r.q.p}.png" alt="Placa">` : ''}<b>${e(r.q.q)}</b><span class="repr">Sua resposta: ${e(txt(r))}</span><span class="pass">Certa: ${e(r.q.ops?.[0] ?? r.q.certa)}</span>${r.q.x ? `<p class="sua">${e(r.q.x)}</p>` : ''}</div>`).join('')}` : ''}</div>`
}
function entregar(ja) {
  const P = S.pv, falta = P.qs.filter((q, k) => !feitaQ(q, P.m[k])).length
  if (falta && !ja) return caixa(P.prova ? 'Entregar a prova?' : 'Encerrar?', `<p>${falta === 1 ? 'Falta 1 questão' : `Faltam ${falta} questões`} sem resposta. ${P.prova ? 'Elas contam como erro.' : 'Só entra o que você respondeu.'}</p><div class="lin" style="margin-top:18px">${bt('entregaja', '', P.prova ? 'Entregar' : 'Encerrar', 'pri')}${bt('fecha', '', 'Continuar')}</div>`)
  fechar(); P.fimEm = Date.now()
  P.res = P.qs.map((q, k) => ({ q, m: P.m[k], ok: certaQ(q, P.m[k]) })).filter((r, k) => P.prova || feitaQ(P.qs[k], P.m[k]))
  if (!P.res.length) { S.pv = null; return ir(P.volta === 'curso' ? 'curso' : 'detran', P.volta === 'curso' ? 'saude' : null) }
  ;(P.volta === 'curso' ? HSIM : HDET).unshift({ t: P.t, d: 'hoje', c: P.res.filter(r => r.ok).length, n: P.res.length, p: P.prova })
  pinta(true)
}

// ---------- palavras ----------
function palavras() {
  const T = S.tw, k = T.l[T.i]
  if (!k) return `<div class="prova"><header><button class="ic" data-a="ir" data-v="inicio" aria-label="Fechar">${i('x')}</button></header><div class="carta"><h1 class="tit">${T.ok} de ${T.l.length}</h1><p>${T.l.length - T.ok ? `${T.l.length - T.ok === 1 ? 'Uma volta' : `${T.l.length - T.ok} voltam`} primeiro na próxima rodada.` : 'Sabia todas.'}</p><div class="lin">${bt('palavras', 'troca', 'Outra rodada', 'pri')}${bt('ir', '', 'Voltar', '', 'data-v="inicio"')}</div></div></div>`
  return `<div class="prova"><header><button class="ic" data-a="ir" data-v="inicio" aria-label="Parar">${i('x')}</button><b>Palavras de inglês</b><span class="tp">${T.i + 1} de ${T.l.length}</span></header><div class="carta"><h1 class="tit">${e(k.x)}</h1><button class="ic" data-a="ouvir" data-v="${e(k.x)}" aria-label="Ouvir">${i('som')}</button>${T.v ? `<p><b>${e(k.sig)}</b><br><span class="sua">${e(k.fr)}</span></p><div class="lin">${bt('sabia', 'ok', 'Sabia', 'pri', 'data-v="1"')}${bt('sabia', 'x', 'Não sabia', '', 'data-v=""')}${bt('irk', 'play', 'Ver o trecho', 'txt', `data-v="${k.id}"`)}</div>` : bt('vira', '', 'Ver o significado', 'pri')}</div></div>`
}

// ---------- Progresso e Ponte ----------
const progresso = () => { const sem = [1.2, 0, 2.5, 3.1, 1.8, 4.2, 2.6, 3.4], d = ['9 nov', '16 nov', '23 nov', '30 nov', '7 dez', '14 dez', '21 dez', '28 dez']
  return `${alto('')}<section style="margin-top:14px"><div class="cab"><h1 class="tit h2">Certificados</h1>${bt('faz', 'sobe', 'Guardar certificado', 'pri', 'data-v="Aqui abre o seletor de PDF"')}</div><ul class="cert">${CERT.map(([t, q]) => `<li><span class="tit">${t}</span><small>${q}</small><button class="ic" data-a="faz" data-v="No app, abre o PDF guardado" aria-label="Abrir ${t}">${i('fora')}</button></li>`).join('')}</ul></section>
  <section><h2 class="tit h2" style="margin-bottom:14px">Horas de aula por semana</h2><div class="sem">${sem.map((h, n) => `<div><b>${h ? String(h).replace('.', ',') : ''}</b><i style="height:${h / 4.2 * 130}px"></i><span class="d">${d[n]}</span></div>`).join('')}</div></section>
  <section><h2 class="tit h2" style="margin-bottom:14px">Cursos concluídos</h2><div class="grade">${CURSOS.filter(c => pct(c.id) === 100).map(cartao).join('')}</div></section>` }
const ponte = () => `${alto('')}<section style="margin-top:14px"><div class="cab"><h1 class="tit h2">Ponte ${S.ponte ? 'ligada' : 'desligada'}</h1>${bt('ponte', 'troca', S.ponte ? 'Ver como fica desligada' : 'Testar de novo')}${bt('faz', 'lapis', 'Trocar o código', '', 'data-v="No app, abre o campo do código de ligação"')}</div><p style="max-width:65ch">${S.ponte ? 'O PC está entregando os vídeos do Telegram e os PDFs do depósito.' : 'Os vídeos do Telegram não tocam aqui agora. YouTube, PDFs enviados e notas seguem funcionando.'}</p></section>
  <section><h2 class="tit h2" style="margin-bottom:12px">Canais do Telegram</h2><ul class="hist"><li><b>Cardio Completo</b><button class="bt txt" data-a="curso" data-v="saude">Já é o curso Saúde Completa</button></li><li><b>Farmacologia em Aulas</b>${bt('canal', 'mais', 'Montar curso')}</li></ul></section>
  <section><details><summary><h2 class="tit h2">Como funciona</h2><span class="seta">${i('seta')}</span></summary><ol class="passos" style="margin-top:12px"><li>Copie a pasta da ponte para o PC.</li><li>Instale o Tailscale no PC e no iPhone, com a mesma conta.</li><li>Abra o configurar.bat e depois o iniciar.bat.</li><li>Cole aqui o código de ligação, uma vez só.</li><li>Rode o ligar-automatico.bat para a ponte abrir com o Windows.</li></ol></details></section>`

// ---------- diálogos ----------
let volFoco
function caixa(t, h) { volFoco = document.activeElement; dlg.innerHTML = `<div class="caixa" role="dialog" aria-modal="true" aria-label="${e(t)}"><header><h2 class="tit h2">${e(t)}</h2><button class="ic" data-a="fecha" aria-label="Fechar">${i('x')}</button></header>${h}</div>`; dlg.hidden = false; (dlg.querySelector('input,textarea,.bt') ?? dlg.querySelector('button')).focus() }
function fechar() { dlg.hidden = true; dlg.innerHTML = '' }
const nome = (rot, val, f, v, extra = '') => `<form class="form" data-f="${f}" data-v="${e(v)}"><label>${rot}<input class="cx" id="nome" value="${e(val)}" required></label>${extra}<div><button class="bt pri">Salvar</button></div></form>`
const novoCurso = () => caixa('Novo curso', `<div class="fontes">${[['playlist', 'play', 'Playlist do YouTube', 'Cada vídeo vira uma aula'], ['canal', 'antena', 'Canal do Telegram', 'Pela ponte, com prévia'], ['trilhas', 'sobe', 'Importar do Trilhas', 'Arquivos do app antigo'], ['mao', 'lapis', 'À mão', 'Módulos e aulas do seu jeito']].map(([a, ic, t, d]) => `<button data-a="${a}">${i(ic)}<b>${t}</b><small>${d}</small></button>`).join('')}</div>`)
const formPlay = v => caixa('Playlist do YouTube', nome('Link da playlist', v ?? '', 'playlist', ''))
let av; const avisa = t => { const x = $('#aviso'); x.textContent = t; x.classList.add('on'); clearTimeout(av); av = setTimeout(() => x.classList.remove('on'), 3200) }

// ---------- navegação ----------
const TELAS = { inicio, cursos, curso, aula: telaAula, caderno, detran, prova, palavras, progresso, ponte }
let ant = ''
function pinta(topo) {
  const chave = S.tela + S.id, ro = ['.esq', '.rola', '.fer'].map(s => [s, pag.querySelector(s)?.scrollTop ?? 0, pag.querySelector(s)?.scrollLeft ?? 0]), au = pag.querySelector('.aula')?.scrollTop, y = pag.scrollTop
  app.classList.toggle('foco', ['aula', 'prova', 'palavras'].includes(S.tela))
  pag.innerHTML = TELAS[S.tela]()
  if (topo || chave !== ant) { pag.scrollTop = 0; if (S.tela === 'aula' && S.lado === 'aulas') pag.querySelector('.lado .agora')?.scrollIntoView({ block: 'center' }) }
  else { pag.scrollTop = y; for (const [s, t, l] of ro) { const x = pag.querySelector(s); if (x) { x.scrollTop = t; x.scrollLeft = l } } if (au) pag.querySelector('.aula').scrollTop = au }
  ant = chave; relogio(); for (const k of K) delete k.nova
}
function ir(t, id = null) { S.tela = t; S.id = id; S.menu = null; S.toca = false; S.escr = S.gem = S.edK = null; pinta(true) }
const abrirAula = (id, s) => { const a = aula(id); if (!a) return; if (s != null && a.min) a.s = s; ultima = id; S.filtro = 'tudo'; S.lado = 'notas'; ir('aula', id) }
function tempo() { const a = aula(S.id); if (!a || S.tela !== 'aula') return; const t = $('#tempo'); if (t) { t.textContent = rel(a.s); $('#ja').style.width = `${a.s / a.min / .6}%` } }
function relogio() { const t = $('#tp'), P = S.pv; if (!t || !P || P.res) return; t.textContent = P.fim ? rel(Math.max(0, (P.fim - Date.now()) / 1000)) : ''; if (P.fim && Date.now() > P.fim) entregar(true) }
setInterval(() => { relogio(); if (S.toca && S.tela === 'aula') { const a = aula(S.id); a.s = Math.min(a.min * 60, a.s + S.vel); tempo(); if (a.s >= a.min * 54 && !a.ok) { a.ok = true; avisa('Aula concluída') } if (a.s >= a.min * 60) toca(false) } }, 1000)
function toca(v) { S.toca = v; $('#vid')?.classList.toggle('toca', v); const b = $('#btoca'); if (b) b.innerHTML = i(v ? 'pausa' : 'play') }
const agora = () => { const a = aula(S.id); return a.mid === 'tg' || a.mid === 'yt' ? Math.floor(a.s) : null }
const escrever = p => { const r = S.toca; toca(false); S.lado = 'notas'; S.menu = null; S.escr = { s: agora(), p, r }; pinta(); const x = $(p ? '#px' : '#nx'); x?.focus({ preventScroll: pref.ap === 'pc' }); if (pref.ap === 'cel') x?.scrollIntoView({ block: 'center' }) }
const fimEscr = () => { const r = S.escr?.r; S.escr = null; pinta(); if (r) toca(true) }
const listaDe = (t, v) => t === 'a' ? [AULAS, x => x.m === aula(v).m] : t === 'm' ? [MODS, x => x.f === MODS.find(m => m.id === v).f] : [FASES, x => x.c === FASES.find(f => f.id === v).c]
const move = (t, v, d) => { const [L, f] = listaDe(t, v), g = L.filter(f), a = g.findIndex(x => x.id === v), b = g[a + d]; if (!b) return; const p = L.indexOf(g[a]), q = L.indexOf(b); [L[p], L[q]] = [L[q], L[p]]; pinta() }
const acharAlgo = v => cur(v) ?? aula(v) ?? MODS.find(m => m.id === v) ?? FASES.find(f => f.id === v)
const novoDe = (t, aulas, tipo = 'Videoaulas') => { const id = `c${nid++}`, f = `f${nid++}`, m = `m${nid++}`; CURSOS.push({ id, t, tipo, a: '#2dd2bf', b: '#22585a', arte: 'nome', sobre: '' }); FASES.push({ id: f, c: id, t: null }); MODS.push({ id: m, c: id, f, t: 'Módulo 1' }); for (const [x, n, mid] of aulas) AULAS.push({ id: `a${nid++}`, c: id, m, t: x, min: n, mid, s: 0, txt: '' }); fechar(); S.aba = 'aulas'; S.ed = !aulas.length; ir('curso', id); avisa('Curso criado') }
const sorteia = (l, n) => [...l].sort(() => Math.random() - .5).slice(0, n)
const TX = { video: ['Resumo do vídeo', 'O bloqueio de ramo atrasa um dos ventrículos e alarga o QRS para 0,12 s ou mais. No direito, V1 mostra rsR’ e V6 mostra S larga. No esquerdo, V6 fica com R larga e sem q.'], notas: ['Resumo das notas', 'QRS largo é o primeiro sinal. Depois, V1 e V6 dizem de que lado está o bloqueio.'], questoes: ['2 questões prontas', 'Ficaram como rascunho nos Simulados do curso, para você aprovar.'], explicar: ['Explicação', 'O impulso chega primeiro ao lado sadio e passa pelo músculo até o outro. Esse caminho é mais lento, por isso o traçado fica largo.'], wiki: ['Wikipédia: bloqueio de ramo', 'Defeito na condução elétrica do coração em que um dos ramos do feixe de His conduz com atraso ou não conduz.'] }
const pensar = k => { if (S.tela !== 'aula') return avisa('No app, a resposta abre aqui mesmo, ao lado da nota'); S.menu = null; S.lado = 'notas'; S.gem = { t: k === 'wiki' ? 'Wikipédia' : 'Gemini', x: 'Um instante…', wait: 1 }; pinta(); const id = S.id; setTimeout(() => { if (S.id !== id || !S.gem) return; S.gem = { t: TX[k][0], x: TX[k][1] + (cur(aula(id).c).id !== 'saude' ? ' (Texto de exemplo.)' : ''), q: k === 'questoes' }; pinta() }, 900) }

const A = {
  menu: b => { S.menu = S.menu === b.dataset.v ? null : b.dataset.v; pinta() },
  ir: b => ir(b.dataset.v), curso: b => { S.aba = 'aulas'; S.ed = false; ir('curso', b.dataset.v) }, simc: b => { S.aba = 'simulados'; S.ed = false; ir('curso', b.dataset.v) },
  aula: b => abrirAula(b.dataset.v), aba: b => { S.aba = b.dataset.v; S.ed = false; pinta() }, editar: () => { S.ed = !S.ed; S.aba = 'aulas'; S.menu = null; S.abertos = {}; pinta() },
  subir: b => move(b.dataset.t, b.dataset.v, -1), descer: b => move(b.dataset.t, b.dataset.v, 1),
  renomear: b => { S.menu = null; pinta(); const x = acharAlgo(b.dataset.v), txt = 'sobre' in x ? ['Sobre', x.sobre] : 'txt' in x ? ['Texto da aula', x.txt] : 'pq' in x ? ['Por que esta fase vem aqui', x.pq] : null; caixa('Editar', nome('Nome', x.t, 'renomear', b.dataset.v, txt ? `<label>${txt[0]}<textarea class="cx" id="texto" rows="3">${e(txt[1])}</textarea></label>` : '')) },
  apagar: b => { const v = b.dataset.v, x = acharAlgo(v); S.menu = null; pinta(); caixa(`Apagar ${x.t}?`, `<p>${cur(v) ? 'Vão junto as aulas, as notas e o progresso.' : aula(v) ? 'As notas desta aula também saem.' : 'As aulas de dentro também saem.'} Não dá para desfazer.</p><div class="lin" style="margin-top:18px">${bt('apagaja', 'lixo', 'Apagar', 'pri', `data-v="${v}"`)}${bt('fecha', '', 'Cancelar')}</div>`) },
  apagaja: b => { const v = b.dataset.v, eraC = cur(v), tira = (L, f) => { for (let n = L.length; n--;) if (f(L[n])) L.splice(n, 1) }; tira(CURSOS, x => x.id === v); tira(FASES, x => x.id === v || x.c === v); tira(MODS, x => x.id === v || x.f === v || x.c === v); tira(AULAS, x => x.id === v || x.c === v || !MODS.some(m => m.id === x.m)); tira(K, k => !aula(k.a)); fechar(); eraC ? ir('cursos') : pinta(); avisa('Apagado') },
  novaaula: b => caixa('Nova aula', nome('Título', '', 'novaaula', b.dataset.v, '<label>Link (YouTube, Telegram, PDF ou página)<input class="cx" id="link"></label>')), novomod: () => caixa('Novo módulo', nome('Nome', '', 'novomod', '')), novafase: () => caixa('Nova fase', nome('Nome', '', 'novafase', '', '<label>Por que esta fase vem aqui<textarea class="cx" id="texto" rows="2"></textarea></label>')),
  origem: () => { S.menu = null; pinta(); avisa('No app, abre a playlist ou o canal') }, faz: b => avisa(b.dataset.v),
  novo: () => { S.menu = null; pinta(); novoCurso() }, playlist: () => formPlay(), trilhas: () => caixa('Importar do Trilhas', `<p>Escolha os arquivos exportados do Trilhas. Aulas que já existem não entram de novo.</p><div style="margin-top:16px">${bt('faz', 'sobe', 'Escolher arquivos', 'pri', 'data-v="Aqui abre o seletor de arquivos"')}</div>`),
  mao: () => caixa('Curso à mão', nome('Nome', '', 'mao', '', '<label>Tipo<select class="cx" id="tipo"><option>Videoaulas</option><option>Livro</option><option>Idioma</option></select></label>')),
  canal: () => S.ponte ? caixa('Farmacologia em Aulas', `<p>O canal tem 4 vídeos. O curso ficaria assim:</p><ol class="passos" style="margin:14px 0"><li>Absorção</li><li>Distribuição</li><li>Metabolismo</li><li>Excreção</li></ol><form class="form" data-f="canal"><label>Como ler as legendas<select class="cx"><option>Um título por vídeo</option><option>Módulo e número da aula</option></select></label><div class="lin"><button class="bt pri">Criar o curso</button>${bt('faz', 'brilho', 'Sugerir com o Gemini', '', 'data-v="O Gemini sugeriu: um título por vídeo"')}</div></form>`) : caixa('Ponte desligada', `<p>Para ler os canais, a ponte do PC precisa estar ligada.</p><div style="margin-top:16px">${bt('ponte', 'troca', 'Tentar de novo', 'pri')}</div>`),
  ponte: () => { S.ponte = !S.ponte; fechar(); pinta(); avisa(S.ponte ? 'Ponte ligada' : 'Ponte desligada') }, fecha: () => { fechar(); volFoco?.isConnected && volFoco.focus() },
  toca: () => toca(!S.toca), pula: b => { const a = aula(S.id); a.s = Math.max(0, Math.min(a.min * 60, a.s + +b.dataset.v)); tempo() }, vel: b => { S.vel = { 1: 1.25, 1.25: 1.5, 1.5: 2, 2: 1 }[S.vel]; b.textContent = `${S.vel}×` },
  trilho: (b, ev) => { const a = aula(S.id), r = b.getBoundingClientRect(); if (ev.detail) a.s = Math.max(0, (ev.clientX - r.left) / r.width) * a.min * 60; tempo() },
  anotar: () => escrever(false), palavra: () => escrever(true), fechaescr: fimEscr, lado: b => { S.lado = b.dataset.v; pinta(); if (S.lado === 'aulas') pag.querySelector('.lado .agora')?.scrollIntoView({ block: 'nearest' }) }, filtro: b => { S.filtro = b.dataset.v; pinta() },
  gemini: b => { if (b.dataset.v === 'questoes') { const s = RASCUNHOS.map(q => ({ ...q })); if (!RA.length) RA = s } pensar(b.dataset.v) }, explicar: () => pensar('explicar'), wiki: () => pensar('wiki'), fechagem: () => { S.gem = null; pinta() },
  guardagem: () => { if (S.gem.q) return A.simc({ dataset: { v: aula(S.id).c } }); const a = aula(S.id); K.push({ id: `k${nid++}`, k: 'n', c: a.c, a: a.id, s: agora(), x: S.gem.x, ia: 1, nova: 1 }); S.gem = null; pinta(); avisa('Guardado nas notas') },
  conclui: () => { const a = aula(S.id), l = doCurso(a.c), n = l[l.indexOf(a) + 1]; a.ok = true; if (n) { abrirAula(n.id); avisa(`${a.t}: concluída`) } else { S.aba = 'aulas'; ir('curso', a.c); avisa('Última aula concluída') } }, desfaz: () => { aula(S.id).ok = false; pinta(); avisa('Aula reaberta') },
  fontes: () => { S.menu = null; pinta(); const a = aula(S.id); caixa('Fontes e PDFs', `<ul class="hist">${(a.prof ?? ['Fonte principal']).map(p => `<li><b>${p}</b><span class="sua">${{ tg: 'Telegram', yt: 'YouTube', pdf: 'PDF', livro: 'Livro' }[a.mid]}</span></li>`).join('')}</ul><div class="lin" style="margin-top:16px">${bt('faz', 'mais', 'Outra fonte', '', 'data-v="No app, cole o link de outro professor, PDF ou página"')}${bt('faz', 'sobe', 'Enviar PDF', '', 'data-v="Aqui abre o seletor de PDF, até 50 MB"')}</div>`) },
  fer: b => { S.fer = b.dataset.v; pinta(); if (S.fer === 'area') avisa('No app, arraste um retângulo sobre a figura') }, cor: b => { S.cor = b.dataset.v; pinta() }, zoom: b => { S.z = Math.min(1.45, Math.max(.7, S.z + +b.dataset.v)); pinta() },
  frase: b => { if (S.fer !== 'marca') return; const f = +b.dataset.v, a = aula(S.id), n = K.findIndex(k => k.a === a.id && k.f === f); if (n >= 0 && K[n].cor === S.cor) K.splice(n, 1); else if (n >= 0) K[n].cor = S.cor; else K.push({ id: `k${nid++}`, k: 'g', c: a.c, a: a.id, s: 1, f, cor: S.cor, x: APOSTILA[f], nova: 1 }); pinta() },
  irk: b => { const k = K.find(x => x.id === b.dataset.v); if (!k) return; if (S.tela === 'aula' && S.id === k.a) { if (k.k !== 'g' && k.s != null) { aula(k.a).s = k.s; tempo(); pag.querySelector('.vid')?.scrollIntoView({ block: 'nearest' }) } else pag.querySelector(`.fr[data-v="${k.f}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) } else abrirAula(k.a, k.k === 'g' ? null : k.k === 'p' ? Math.max(0, k.s - 4) : k.s) },
  edk: b => { S.edK = b.dataset.v; S.menu = null; pinta(); $('#edk')?.focus() }, edkfim: () => { S.edK = null; pinta() }, tirark: b => { K.splice(K.findIndex(k => k.id === b.dataset.v), 1); S.menu = null; pinta(); avisa('Apagado do caderno') },
  ouvir: b => { try { const u = new SpeechSynthesisUtterance(b.dataset.v); u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u) } catch { avisa('Sem voz neste aparelho') } },
  cf: b => { S.cf = b.dataset.v; pinta() }, set: b => { S[b.dataset.k] = isNaN(b.dataset.v) ? b.dataset.v : +b.dataset.v; pinta() },
  detran: b => { const v = b.dataset.v, T = { prova: 'Prova', tema: S.tema ? TEMAS[S.tema] : 'Todos os temas', erros: 'Refazer os erros', placas: 'Só placas', banco: 'Banco todo' }; const l = v === 'prova' ? DETRAN : v === 'placas' ? DETRAN.filter(q => q.p) : v === 'erros' ? DETRAN.filter(q => q.m === 2) : sorteia(DETRAN.filter(q => v === 'banco' || !S.tema || q.m === S.tema), S.qtd); abrirProva(l, { t: T[v], prova: v === 'prova', min: v === 'prova' ? 60 : 0, gab: v === 'prova' ? S.gab : 'hora' }) },
  simular: () => { const t = $('#simtema').value; abrirProva(QS.filter(q => !t || q.tema === t), { t: t || 'Saúde Completa', gab: 'fim', min: +$('#simtempo').value, volta: 'curso' }) }, refazer: () => abrirProva(QS.slice(0, 3), { t: 'Refazer os erros', gab: 'hora', volta: 'curso' }),
  vaiq: b => { S.pv.i = +b.dataset.v; pinta(true) }, marca: b => { const P = S.pv; P.m[P.i] = +b.dataset.v; pinta() }, duvida: () => { const P = S.pv; P.d[P.i] = !P.d[P.i]; pinta() }, comparar: () => { const P = S.pv; if (!P.m[P.i]?.x) return avisa('Escreva a sua resposta primeiro'); P.m[P.i].v = 1; pinta() }, auto: b => { S.pv.m[S.pv.i].auto = !!b.dataset.v; pinta() },
  entregar: () => entregar(), entregaja: () => entregar(true), sairprova: () => { const c = S.pv.volta === 'curso'; S.pv = null; c ? (S.aba = 'simulados', ir('curso', 'saude')) : ir('detran') },
  refazpv: () => { const P = S.pv; abrirProva(P.res.filter(r => !r.ok).map(r => r.q), { t: 'Refazer os erros', gab: 'hora', volta: P.volta }) }, denovo: () => { const { qs, t, prova, gab, volta, min } = S.pv; abrirProva(qs, { t, prova, gab, volta, min }) },
  novaq: () => caixa('Nova questão', `<form class="form" data-f="novaq"><label>Tema<input class="cx" id="qtema" required></label><label>Pergunta<textarea class="cx" id="qq" rows="2" required></textarea></label><label>Resposta certa<input class="cx" id="q0" required></label><label>Uma errada<input class="cx" id="q1" required></label><label>Outra errada<input class="cx" id="q2"></label><div><button class="bt pri">Guardar questão</button></div></form>`),
  geraq: () => { RA = RASCUNHOS.map(q => ({ ...q })); pinta(); avisa('2 rascunhos do Gemini para você aprovar') }, aprovar: b => { QS.push(...RA.splice(+b.dataset.v, 1)); pinta(); avisa('Questão aprovada') }, tirarq: b => { (b.dataset.r ? RA : QS).splice(+b.dataset.v, 1); pinta() },
  palavras: () => { S.tw = { l: K.filter(k => k.k === 'p' && k.c === 'ingles').sort((x, y) => (y.er ?? 0) - (x.er ?? 0)).slice(0, 10), i: 0, ok: 0, v: false }; S.tw.l.length ? ir('palavras') : avisa('Guarde palavras numa aula de idioma primeiro') }, vira: () => { S.tw.v = true; pinta() }, sabia: b => { const T = S.tw, k = T.l[T.i]; b.dataset.v ? (T.ok++, k.er = 0) : k.er = (k.er ?? 0) + 1; T.i++; T.v = false; pinta() },
  colar: b => { const v = b.dataset.v; $('#acha').hidden = true; if (/list=/.test(v)) formPlay(v); else caixa('Guardar como aula', `<form class="form" data-f="colar" data-v="${e(v)}"><label>Nome da aula<input class="cx" id="nome" required></label><label>Curso<select class="cx" id="qual">${CURSOS.map(c => `<option value="${c.id}">${e(c.t)}</option>`).join('')}</select></label><div><button class="bt pri">Criar a aula</button></div></form>`) },
}
const F = {
  nota: () => { const x = $('#nx').value.trim(); if (!x) return; const a = aula(S.id); K.push({ id: `k${nid++}`, k: 'n', c: a.c, a: a.id, s: S.escr.s, x, nova: 1 }); fimEscr() },
  palavra: () => { const a = aula(S.id); K.push({ id: `k${nid++}`, k: 'p', c: a.c, a: a.id, s: S.escr.s, x: $('#px').value.trim(), sig: $('#ps').value.trim(), fr: $('#pf').value.trim(), nova: 1 }); fimEscr() },
  edk: f => { K.find(k => k.id === f.dataset.v).x = $('#edk').value.trim(); S.edK = null; pinta() },
  renomear: f => { const x = acharAlgo(f.dataset.v), t = $('#texto'); x.t = $('#nome').value.trim(); if (t) x['sobre' in x ? 'sobre' : 'txt' in x ? 'txt' : 'pq'] = t.value.trim(); fechar(); pinta(); avisa('Salvo') },
  novaaula: f => { const l = $('#link').value; AULAS.push({ id: `a${nid++}`, c: S.id, m: f.dataset.v, t: $('#nome').value.trim(), min: 10, mid: /pdf/i.test(l) ? 'pdf' : /t\.me/.test(l) ? 'tg' : 'yt', s: 0, txt: '' }); fechar(); pinta(); avisa('Aula criada') },
  novomod: () => { const f = FASES.filter(x => x.c === S.id).at(-1); MODS.push({ id: `m${nid++}`, c: S.id, f: f.id, t: $('#nome').value.trim() }); fechar(); pinta(); avisa('Módulo criado') }, novafase: () => { FASES.push({ id: `f${nid++}`, c: S.id, t: $('#nome').value.trim(), pq: $('#texto').value.trim() }); fechar(); pinta(); avisa('Fase criada') },
  playlist: () => novoDe('Playlist nova', [['Vídeo 1', 12, 'yt'], ['Vídeo 2', 18, 'yt'], ['Vídeo 3', 15, 'yt']]), mao: () => novoDe($('#nome').value.trim(), [], $('#tipo').value), canal: () => novoDe('Farmacologia', [['Absorção', 22, 'tg'], ['Distribuição', 19, 'tg'], ['Metabolismo', 25, 'tg'], ['Excreção', 17, 'tg']]),
  colar: () => { const c = $('#qual').value, m = MODS.filter(x => x.c === c).at(-1); AULAS.push({ id: `a${nid++}`, c, m: m.id, t: $('#nome').value.trim(), min: 10, mid: 'yt', s: 0, txt: '' }); fechar(); S.aba = 'aulas'; S.abertos[m.id] = true; ir('curso', c); avisa('Aula criada') },
  novaq: () => { QS.push({ tipo: 'multipla', tema: $('#qtema').value, q: $('#qq').value, ops: [$('#q0').value, $('#q1').value, $('#q2').value].filter(Boolean), x: '' }); fechar(); pinta(); avisa('Questão guardada') },
}

app.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]')
  if (b && !b.disabled) { if (b.closest('summary')) ev.preventDefault(); if (b.tagName !== 'A') return A[b.dataset.a]?.(b, ev) }
  if (ev.target === dlg) return fechar()
  if (S.menu && !ev.target.closest('.mn')) { S.menu = null; pinta() }
  if (!ev.target.closest('.busca')) { const x = $('#acha'); if (x) x.hidden = true }
})
app.addEventListener('toggle', ev => { if (ev.target.dataset?.m) S.abertos[ev.target.dataset.m] = ev.target.open }, true)
app.addEventListener('submit', ev => { ev.preventDefault(); F[ev.target.dataset.f]?.(ev.target) })
app.addEventListener('change', ev => { const t = ev.target; if (t.id === 'cadcurso') { S.cc = t.value; $('#cad').innerHTML = listaCad() } if (t.id === 'dtema') S.tema = +t.value; if (t.id === 'prof') { S.prof = t.selectedIndex; avisa(`Agora com ${t.value}`) } })
app.addEventListener('input', ev => {
  const t = ev.target, v = t.value.trim()
  if (t.id === 'cadbusca') { S.cb = t.value; $('#cad').innerHTML = listaCad() }
  if (t.id === 'num') S.pv.m[S.pv.i] = v
  if (t.id === 'aberta') S.pv.m[S.pv.i] = { ...S.pv.m[S.pv.i], x: t.value }
  if (t.id === 'busca') {
    const x = $('#acha'), q = norm(v); x.hidden = !v; if (!v) return
    if (/^https?:\/\//.test(v)) { const pl = /list=/.test(v); x.innerHTML = `<button data-a="colar" data-v="${e(v)}"><b>${pl ? 'Montar curso com esta playlist' : 'Guardar como aula num curso'}</b><small>${e(v)}</small></button>`; return }
    const r = [...CURSOS.filter(c => norm(c.t).includes(q)).map(c => ['curso', c.id, c.t, 'Curso']), ...AULAS.filter(a => norm(a.t).includes(q)).map(a => ['aula', a.id, a.t, cur(a.c).t]), ...K.filter(k => norm(`${k.x} ${k.sig ?? ''}`).includes(q)).map(k => ['irk', k.id, k.x, `${{ n: 'Nota', p: 'Palavra', g: 'Grifo' }[k.k]} em ${aula(k.a).t}`])].slice(0, 9)
    x.innerHTML = r.map(([a, id, t2, d]) => `<button data-a="${a}" data-v="${id}"><b>${e(t2)}</b><small>${e(d)}</small></button>`).join('') || '<p>Nada encontrado. Cole um link para criar uma aula ou um curso.</p>'
  }
})
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (!dlg.hidden) return A.fecha(); if (S.menu) { S.menu = null; return pinta() } if (S.escr) return fimEscr(); if (S.edK) return A.edkfim() }
  if (ev.target.id === 'nx' && ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); return F.nota() }
  if (ev.target.closest?.('input,textarea,select') || ev.ctrlKey || ev.metaKey || ev.altKey || !dlg.hidden) return
  const k = ev.key.toLowerCase()
  if (S.tela === 'aula') { if (k === 'n') { ev.preventDefault(); escrever(false) } if ($('#vid')) { if (k === 'j' || k === 'l') A.pula({ dataset: { v: k === 'j' ? -10 : 10 } }); if (k === ' ' && !ev.target.closest('button')) { ev.preventDefault(); toca(!S.toca) } } }
  if (S.tela === 'prova' && !S.pv.res) { const P = S.pv, q = P.qs[P.i], n = 'abcde'.indexOf(k); if (n >= 0 && q.ordem?.[n] != null && !(P.gab === 'hora' && P.m[P.i] != null)) { P.m[P.i] = q.ordem[n]; pinta() } if (k === 'arrowright' && P.i < P.qs.length - 1) { P.i++; pinta(true) } if (k === 'arrowleft' && P.i) { P.i--; pinta(true) } }
})

// ---------- moldura ----------
$('#menu').innerHTML = `<div class="marca">N</div>${[['casa', 'Início'], ['cal', 'Agenda'], ['dinheiro', 'Finanças'], ['livro', 'Cultura'], ['capelo', 'Estudos'], ['nota', 'Estúdio']].map(([ic, n]) => `<button ${n === 'Estudos' ? 'aria-current="page" data-a="ir" data-v="inicio"' : `data-a="faz" data-v="${n} fica fora deste protótipo"`} aria-label="${n}">${i(ic)}<span>${n}</span></button>`).join('')}`
$('#nav').innerHTML = [['casa', 'Início'], ['cal', 'Agenda'], ['capelo', 'Estudos'], ['grade', 'Tudo']].map(([ic, n]) => `<button ${n === 'Estudos' ? 'aria-current="page" data-a="ir" data-v="inicio"' : `data-a="faz" data-v="${n} fica fora deste protótipo"`}>${i(ic)}${n}</button>`).join('')
function aplica() {
  document.body.classList.toggle('celular', pref.ap === 'cel'); app.dataset.vis = pref.vis
  if (pref.tema) document.documentElement.dataset.theme = pref.tema
  const escuro = pref.tema ? pref.tema === 'dark' : document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches
  for (const b of document.querySelectorAll('[data-p]')) b.setAttribute('aria-pressed', String(b.dataset.p === 'tema' ? (b.dataset.v === 'dark') === escuro : pref[b.dataset.p] === b.dataset.v))
}
$('.proto').addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (!b) return; pref[b.dataset.p] = b.dataset.v; try { localStorage.setItem('proto-estudos', JSON.stringify(pref)) } catch {} aplica(); pinta() })
aplica(); pinta(true)
}
