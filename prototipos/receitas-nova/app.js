{
const $ = s => document.querySelector(s), app = $('#app'), pag = $('#pag'), painel = $('#painel')
const IC = { chef: '<path d="M6 18h12M6 21h12M6 18v-6a4 4 0 1 1 1.5-7.7 5 5 0 0 1 9 0A4 4 0 1 1 18 12v6"/>', mais: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', troca: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', cor: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>', esq: '<path d="m15 5-7 7 7 7"/>', dir: '<path d="m9 5 7 7-7 7"/>', cesta: '<path d="M3 9h18l-2 11H5zM8 9l3-6M16 9l-3-6"/>', rep: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>', ia: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4"/>', lista: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>', marm: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M12 6v13M12 12.5h9"/>', check: '<path d="m5 12 5 5 9-11"/>', expd: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', copia: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>', mover: '<path d="M5 12h14M13 6l6 6-6 6"/>', est: '<path d="m12 3 2.700 6 6.300.600-4.800 4.300 1.400 6.300L12 17l-5.600 3.200 1.400-6.300L3 9.600 9.300 9z"/>', tempo: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', foto: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="4"/>', lapis: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', salvo: '<path d="M6 3h12v18l-6-4-6 4z"/>', talher: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 9h4"/>', moto: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-9h4M5 11h6"/>', casa: '<path d="M4 11l8-7 8 7v9H4z"/>', cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', menos: '<path d="M5 12h14"/>', mao: '<path d="M8 13V6a1.500 1.500 0 0 1 3 0v5V4a1.500 1.500 0 0 1 3 0v7V6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7s-5-3-7-7c0-2 2-2 4-1z"/>', dinh: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/>' }
const i = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const TIPOS = [['cafe', 'Café', '08:00', 'Café da manhã'], ['almoco', 'Almoço', '12:30', 'Almoço'], ['lanche', 'Lanche', '16:00', 'Lanche'], ['jantar', 'Jantar', '20:00', 'Jantar']]
const TP = Object.fromEntries(TIPOS.map(x => [x[0], x])), nomeTipo = x => TP[x]?.[3] ?? 'Extra'
const DS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], DL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const dt = d => new Date(d + 'T12:00:00Z'), som = (d, n) => { const x = dt(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const ds = d => dt(d).getUTCDay(), dm = d => `${d.slice(8)}/${d.slice(5, 7)}`, seg = d => som(d, -((ds(d) + 6) % 7)), num = d => +d.slice(8)
const mc = d => MES[+d.slice(5, 7) - 1].slice(0, 3)
const AGORA = '11:40'
let HOJE = '2026-12-29', nid = 0
const S = { tela: 'cardapio', ini: seg(HOJE), mes: HOJE.slice(0, 7), selMes: HOJE, busca: '', filtro: 'todas', cole: '', dest: 0, sug: {}, pega: null, pn: null, cheia: false, menuMais: false, riscos: {}, porc: {}, trocas: {}, timers: {}, combos: [] }
const pref = { ap: innerWidth < 700 ? 'cel' : 'pc', pal: 'tomate', tema: '' }
try { Object.assign(pref, JSON.parse(localStorage.getItem('proto-receitas') || '{}')) } catch {}

// ---------- dados ----------
const rec = id => R.find(x => x.id === id), nomeI = x => x.r ? rec(x.r)?.nome ?? 'Receita apagada' : x.t
const princ = x => x.itens.find(y => y.r && rec(y.r)?.parte !== 'legume' && rec(y.r)) ?? x.itens.find(y => y.r && rec(y.r)) ?? x.itens[0]
const restoI = x => x.itens.filter(y => y !== princ(x)).map(nomeI).join(', ')
const doDia = (d, t) => REF.filter(x => x.d === d && (!t || x.tipo === t))
const comido = x => !x.nc && (x.ok || x.d < HOJE || (x.d === HOJE && (x.hora ?? TP[x.tipo]?.[2] ?? '23:59') < AGORA))
const restam = m => Math.max(0, m.n + m.aj - REF.filter(x => x.mar === m.id && comido(x)).length)
const falta = q => q.ing.filter(g => !(g.n in EST)).map(g => g.n)
const vence = q => q.ing.filter(g => EST[g.n]).map(g => g.n)
const ultima = id => REF.filter(x => x.d <= HOJE && x.itens.some(y => y.r === id)).map(x => x.d).sort().at(-1)
const semana = () => Array.from({ length: 7 }, (_, k) => som(S.ini, k))
const ideias = () => R.filter(q => !q.rasc && !['Doces', 'Lanches', 'Café da manhã'].includes(q.col) && !q.parte.includes('legume'))
  .map(q => ({ q, v: vence(q), f: falta(q) })).sort((a, b) => b.v.length * 3 - b.f.length - (a.v.length * 3 - a.f.length) || a.q.tempo - b.q.tempo)
const rapidas = () => ideias().filter(x => x.q.tempo <= 35)
const fq = (q, u) => q == null ? '' : u === 'g' && q >= 1000 ? `${(q / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg` : u === 'ml' && q >= 1000 ? `${(q / 1000).toLocaleString('pt-BR')} litros` : `${(Math.round(q * 10) / 10).toLocaleString('pt-BR')}${u === 'un' ? '' : ' ' + u}`

// ---------- mudanças com desfazer ----------
let volta = null, tAviso
const avisar = (msg, bt, fn) => { const a = $('#aviso'); a.innerHTML = `<span>${e(msg)}</span>${bt ? `<button>${e(bt)}</button>` : ''}`; if (bt) a.querySelector('button').onclick = () => { a.classList.remove('on'); fn() }; else a.style.paddingRight = ''; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 6000) }
const desfazer = () => { if (!volta) return; const v = JSON.parse(volta); REF.splice(0, 1e6, ...v.a); MARM.splice(0, 1e6, ...v.b); R.splice(0, 1e6, ...v.c); volta = null; if (S.pn?.t === 'prato' && !REF.some(x => x.id === S.pn.id)) S.pn = null; tudo() }
const fazer = (msg, fn) => { volta = JSON.stringify({ a: REF, b: MARM, c: R }); fn(); tudo(); if (msg) avisar(msg, 'Desfazer', desfazer) }
const por = (d, tipo, itens, mais = {}) => REF.push({ id: 'n' + ++nid, d, tipo, itens, esp: 'receita', ...mais })

// ---------- peças ----------
const temFoto = q => FOTOS.has(q.id) || q.id in PRATOS
const foto = (q, txt = '') => q && temFoto(q) ? `<span class="ft"><img src="${FOTOS.has(q.id) ? `fotos/${q.id}.jpg` : PRATOS[q.id]}" alt="" loading="lazy" draggable="false"></span>`
  : q ? `<span class="ft let" style="--c:${q.cor}">${txt === 'nada' ? '' : txt === 'ic' ? i('chef') : `<b class="${q.nome.split(' ')[0].length > 7 ? 'lg' : ''}">${e(q.nome.split(' ')[0])}</b>`}</span>` : `<span class="ft let" style="--c:var(--ac)">${i(txt || 'talher')}</span>`
const fotoRef = (x, txt) => { const p = princ(x); return p?.r ? foto(rec(p.r), txt) : foto(null, { fora: 'talher', delivery: 'moto' }[x.esp] ?? 'talher') }
const corRef = x => { const p = princ(x); return p?.r ? rec(p.r).cor : x.esp === 'fora' ? '#4a7fd6' : x.esp === 'delivery' ? '#d9508a' : '#8a7a70' }
const bt = (a, ic, tx, c = '') => `<button class="bt ${c}" data-a="${a}">${ic ? i(ic) : ''}<span>${tx}</span></button>`
const red = (a, ic, rot, c = '') => `<button class="red ${c}" data-a="${a}" aria-label="${rot}" title="${rot}">${i(ic)}</button>`
const seguinte = () => { for (const [t, , h] of TIPOS) if (h > AGORA) return t }

const alto = () => `<header class="alto" role="tablist">${[['cardapio', 'Cardápio'], ['mes', 'Mês'], ['receitas', 'Receitas']].map(([k, n]) => `<button class="tit" role="tab" aria-selected="${S.tela === k}" data-a="tela|${k}">${n}</button>`).join('')}</header>`

const marmHoje = () => MARM.filter(m => restam(m) > 0 && m.vence >= HOJE)
function hoje() {
  const l = marmHoje()
  if (ds(HOJE) === 6) {
    const itens = S.combos[0] ?? MARM[0].itens
    return `<section class="hoje marmdia"><div><h2 class="tit">Dia de marmita</h2><p>${l.length ? `Ainda restam ${l.reduce((a, m) => a + restam(m), 0)}. ` : 'As marmitas acabaram. '}Monte as próximas, confira as compras e cozinhe as partes.</p>
      <div class="passosm">${bt('marmita', 'marm', 'Montar marmitas', 'pri')}${bt('compras', 'cesta', 'Ver compras')}${bt('partes', 'chef', 'Cozinhar as partes')}</div></div>${caixa(itens, null, 'marmita')}</section>`
  }
  return `<section class="hoje"><header><h2 class="tit">Hoje, ${DL[ds(HOJE)].toLowerCase()}</h2><p>${num(HOJE)} de ${MES[+HOJE.slice(5, 7) - 1].toLowerCase()}</p>
    ${l.map(m => `<div class="restam"><span><b>${restam(m) > 1 ? `Restam ${restam(m)} marmitas` : 'Resta 1 marmita'}</b><small>${e(nomeI(princ(m)))}, vence ${DL[ds(m.vence)].toLowerCase()}</small></span><span class="cont"><button data-a="aj|${m.id}|-1" aria-label="Uma marmita a menos">−</button><button data-a="aj|${m.id}|1" aria-label="Uma marmita a mais">+</button></span></div>`).join('')}</header>
    <div class="pratos4">${TIPOS.map(([t, n, h]) => {
      const l = doDia(HOJE, t), x = l[0], p2 = t === 'cafe' || t === 'lanche' ? ' peq2' : ''
      if (!x) return `<div class="ph vazio${p2}">${foto(null)}<span class="rot">${n} ${h}</span><button class="abre" data-a="escolher|${HOJE}|${t}"><b>Nada ainda</b><span>Toque para escolher</span></button><footer>${bt(`escolher|${HOJE}|${t}`, 'mais', 'Escolher')}</footer></div>`
      const foi = comido(x), nomes = l.map(y => nomeI(princ(y))).join(' e '), extra = l.map(restoI).filter(Boolean).join(', ')
      return `<div class="ph${foi ? ' foi' : ''}${p2}">${fotoRef(x)}<span class="rot">${n} ${h}</span><button class="abre" data-a="prato|${x.id}"><b>${e(nomes)}</b><span>${foi ? 'Já comeu' : e(extra ? 'com ' + extra.toLowerCase() : x.mar ? 'Marmita pronta' : t === seguinte() ? 'A próxima refeição' : '')}</span></button>
        <footer>${foi ? bt(`naocomi|${x.id}`, '', 'Não comi', 'sec') : bt(`trocar|${x.id}`, 'troca', 'Trocar')}</footer></div>` }).join('')}</div></section>`
}

const cartao = (x, grande) => {
  const p = princ(x), q = p?.r && rec(p.r), sub = x.esp === 'fora' ? 'Comer fora' : x.esp === 'delivery' ? 'Delivery' : x.esp === 'sobra' ? 'Sobra' : x.mar ? '' : q ? `${q.tempo} min` : ''
  const at = `draggable="true" data-ref="${x.id}" data-a="${S.pega ? '' : 'prato|' + x.id}" style="--c:${corRef(x)}"`
  if (!grande) return `<button class="cp mini" ${at}><b>${e(nomeI(p))}</b>${x.mar ? i('marm') : ''}</button>`
  const s = [restoI(x) && 'com ' + restoI(x).toLowerCase(), sub].filter(Boolean).join(', ')
  return `<button class="cp${q ? '' : ' simples'}${s ? '' : ' so'}" ${at}>${q ? foto(q) : ''}<b>${e(nomeI(p))}</b>${s ? `<span>${e(s)}</span>` : ''}</button>`
}
function colunas() {
  const vistos = new Set(); let livres = 0
  return semana().map(d => `<section class="dia${d === HOJE ? ' hj' : ''}${d < HOJE ? ' foi' : ''}" id="d${d}"><header><b class="tit">${DS[ds(d)]}</b><span>${num(d)}</span>${red(`extra|${d}`, 'mais', `Refeição extra em ${DL[ds(d)]}`)}</header>
    ${TIPOS.map(([t, n]) => { const l = doDia(d, t)
      let c = l.map(x => { const k = x.mar ?? princ(x)?.r, g = !vistos.has(k) && (t === 'almoco' || t === 'jantar'); if (k && g) vistos.add(k); return cartao(x, g || (!k && (t === 'almoco' || t === 'jantar'))) }).join('')
      if (!l.length && !S.pega && d >= HOJE && (t === 'almoco' || t === 'jantar') && livres < 2) { livres++; const o = rapidas(), q = o[((S.sug[d + t] ?? livres - 1)) % o.length]?.q; if (q) c = `<div class="sug"><b>${e(q.nome)}</b><span>${q.tempo} min${vence(q).length ? `, usa ${vence(q)[0].toLowerCase()} que vence` : falta(q).length ? '' : ', tem tudo'}</span><div><button data-a="aceitar|${d}|${t}|${q.id}">Pôr</button><button data-a="outra|${d + t}">Outra</button><button data-a="escolher|${d}|${t}">Buscar</button></div></div>` }
      else if (!l.length || S.pega) c += `<button class="mais1" data-a="escolher|${d}|${t}" aria-label="${n} de ${DL[ds(d)]}: escolher prato">${i('mais')}</button>`
      return `<div class="sl" data-alvo="${d}|${t}"><small>${n}</small>${c}</div>` }).join('')}
    ${doDia(d, 'extra').map(x => `<div class="sl nao"><small>${e(x.nome)}${x.hora ? ' ' + x.hora : ''}</small>${cartao(x)}</div>`).join('')}</section>`).join('')
}
function cardapio() {
  const w = semana(), n = REF.filter(x => w.includes(x.d) && TP[x.tipo]).length, atual = S.ini === seg(HOJE)
  return (atual ? hoje() : '') + `<div class="acoes">${bt('marmita', 'marm', 'Marmitas', 'pri')}${bt('compras', 'cesta', 'Compras')}${bt('repetir', 'rep', 'Repetir semana')}${bt('ia', 'ia', 'Sugerir semana')}${bt('lista', 'lista', 'Adicionar pratos')}</div>
  <div class="cabsem"><h2 class="tit">${num(w[0])} ${mc(w[0])} a ${num(w[6])} ${mc(w[6])}<small>${n} de 28</small></h2>${atual ? '' : bt('estasem', '', 'Esta semana')}${red('sem|-7', 'esq', 'Semana anterior')}${red('sem|7', 'dir', 'Próxima semana')}</div>
  <div class="tira">${w.map(d => `<button class="${d === HOJE ? 'hj' : ''}" data-a="pular|${d}">${DS[ds(d)]}<b class="tit">${num(d)}</b></button>`).join('')}</div>
  ${S.pega?.ref ? `<div class="linha pondo"><b>${S.pega.copia ? 'Copiar' : 'Mover'} ${e(nomeI(princ(REF.find(x => x.id === S.pega.ref))))}: toque no espaço</b>${bt('largar', '', 'Cancelar')}</div>` : ''}
  <div class="semana${S.pega ? ' pegando' : ''}">${colunas()}</div>`
}

function mes() {
  const p = S.mes + '-01', ini = seg(p), dias = Array.from({ length: 42 }, (_, k) => som(ini, k)).filter((d, k, l) => k < 35 || l[35].slice(0, 7) === S.mes)
  return `<div class="cabsem"><h2 class="tit">${MES[+S.mes.slice(5) - 1]}</h2>${bt('compras|mes', 'cesta', 'Compras')}${red('mes|-1', 'esq', 'Mês anterior')}${red('mes|1', 'dir', 'Próximo mês')}</div>
  ${S.pega?.ref ? `<div class="linha pondo"><b>Toque no dia de destino</b>${bt('largar', '', 'Cancelar')}</div>` : ''}
  <div class="mesg">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<small>${x}</small>`).join('')}${dias.map(d => { const l = doDia(d).filter(x => x.tipo !== 'cafe' && x.tipo !== 'lanche')
    return `<button class="md${d.slice(0, 7) !== S.mes ? ' fora' : ''}${d === HOJE ? ' hj' : ''}${d < HOJE ? ' foi' : ''}${d === S.selMes ? ' sel' : ''}" data-a="diames|${d}" data-alvo="${d}|" aria-label="${DL[ds(d)]} ${dm(d)}, ${doDia(d).length} refeições"><b class="tit">${num(d)}</b>${l.map(x => `<span style="--c:${corRef(x)}" draggable="true" data-ref="${x.id}">${e(nomeI(princ(x)))}</span>`).join('')}<div class="bol">${l.map(x => `<i style="--c:${corRef(x)}"></i>`).join('')}</div></button>` }).join('')}</div>
  <section class="lisdia">${diaLista(S.selMes)}</section>`
}
const diaLista = d => `<h3>${DL[ds(d)]}, ${dm(d)}</h3>` + TIPOS.map(([t, n, , nn]) => { const l = doDia(d, t); return l.map(x => `<button class="op" data-a="prato|${x.id}">${fotoRef(x)}<span class="tx"><small>${nn}</small><b>${e(nomeI(princ(x)))}</b></span></button>`).join('') || `<button class="op" data-a="escolher|${d}|${t}"><span class="ic">${i('mais')}</span><span class="tx"><small>${nn}</small><b>Escolher</b></span></button>` }).join('')

function faixa() {
  const g = S.pega?.rid && S.pega
  return `<div class="faixa">${g ? `<div class="pondo"><b>${e(rec(g.rid).nome)}: toque nos dias</b><div class="seg">${TIPOS.map(([t, n]) => `<button aria-pressed="${g.tipo === t}" data-a="ptipo|${t}">${n}</button>`).join('')}</div>${bt('largar', '', 'Cancelar')}${bt('concluir', 'check', g.dias.length ? `Pôr em ${g.dias.length} ${g.dias.length > 1 ? 'dias' : 'dia'}` : 'Pôr', 'pri')}</div>` : ''}
  <div class="f7${g ? ' larga' : ''}">${semana().map(d => { const l = [...new Map(doDia(d).filter(x => x.tipo !== 'cafe').map(x => [nomeI(princ(x)), x])).values()]
    return `<button class="${d === HOJE ? 'hj' : ''}${g?.dias.includes(d) ? ' on' : ''}" data-a="faixad|${d}" data-alvo="${d}|"><b class="tit">${DS[ds(d)]}<small>${num(d)}</small></b><i>${l.slice(0, 3).map(x => fotoRef(x, 'nada')).join('')}</i></button>` }).join('')}</div></div>`
}
const cartaoR = q => { const f = falta(q).length, p = temFoto(q); return `<article class="rc${p ? '' : ' sem'}${S.pega?.rid === q.id ? ' pondoeste' : ''}" style="--c:${q.cor}" draggable="true" data-rec="${q.id}">${p ? foto(q) : ''}<button class="abre" data-a="${q.rasc ? 'revisar' : 'rec'}|${q.id}"><b>${e(q.nome)}</b><span>${q.tempo} min${q.rasc ? ', para revisar' : f ? `, ${f > 1 ? 'faltam' : 'falta'} ${f}` : ', <i>tem tudo</i>'}</span></button>
  <div class="topo"><button class="${q.fav ? 'on' : ''}" data-a="fav|${q.id}" aria-pressed="${q.fav}" aria-label="Favorita">${i('cor')}</button>${q.rasc ? '' : `<button data-a="pegar|${q.id}" aria-label="Pôr ${e(q.nome)} no cardápio" title="Pôr no cardápio">${i('mais')}</button>`}</div></article>` }
function receitas() {
  const url = /^https?:\/\//.test(S.busca.trim()), b = norm(S.busca).split(/\s+/).filter(Boolean), limpo = !S.busca && S.filtro === 'todas' && !S.cole
  const ok = R.filter(q => (S.filtro === 'rever' ? q.rasc : !q.rasc) && (S.filtro === 'fav' ? q.fav : S.filtro === 'testar' ? q.testar : S.filtro === 'feitas' ? ultima(q.id) : true) && (!S.cole || q.col === S.cole) && b.every(w => norm(q.nome + ' ' + q.col).includes(w)))
  if (S.filtro === 'feitas') ok.sort((x, y) => ultima(y.id).localeCompare(ultima(x.id)))
  const o = ideias(), h = o[S.dest % o.length], fil = (t, l, f) => l.length ? `<section class="fil"><header><h2 class="tit">${t}</h2>${f ? bt('filtro|' + f, '', 'Ver todas', 'txt') : ''}</header><div class="desl">${l.map(cartaoR).join('')}</div></section>` : ''
  return faixa() + `<div class="campo"><label>${i('busca')}<input id="busca" value="${e(S.busca)}" placeholder="Buscar, colar um link ou escrever" aria-label="Buscar ou adicionar receita" autocomplete="off"></label>${bt('nova', 'mais', 'Nova receita', 'pri')}</div>
  <div class="chips">${[['todas', 'Todas'], ['fav', 'Favoritas'], ['testar', 'Quero testar'], ['feitas', 'Já fiz'], ['rever', 'Para revisar']].map(([k, n]) => `<button class="chip" aria-pressed="${S.filtro === k}" data-a="filtro|${k}">${n}</button>`).join('')}
    <select class="chip" id="cole" aria-label="Coleção"><option value="">Coleção</option>${[...new Set(R.map(q => q.col))].sort().map(c => `<option ${S.cole === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
  ${limpo && h ? `<section class="dest">${foto(h.q)}<div><span class="mot">${h.v.length ? `Usa ${h.v.map(x => x.toLowerCase()).join(' e ')}, que ${h.v.length > 1 ? 'vencem' : 'vence'} logo` : 'Tempo e clima bons para hoje'}</span><h2>${e(h.q.nome)}</h2><small>${h.q.tempo} min. ${h.f.length ? 'Falta ' + h.f.join(', ').toLowerCase() : 'Você tem tudo em casa'}.</small>
    <div class="linha">${bt(`rec|${h.q.id}`, 'chef', 'Cozinhar')}${bt(`porhoje|${h.q.id}`, 'cal', 'Pôr hoje')}${bt('destoutra', 'troca', 'Outra', 'sec')}${bt('ideiasia', 'ia', 'Ideia nova', 'sec')}</div></div></section>
    ${fil('Dá para fazer', o.filter(x => x.f.length <= 1).map(x => x.q))}${fil('Favoritas', R.filter(q => q.fav), 'fav')}${fil('Quero testar', R.filter(q => q.testar), 'testar')}` : ''}
  <section class="fil tds"><header><h2 class="tit">${limpo ? 'Todas as receitas' : `${ok.length} ${ok.length === 1 ? 'receita' : 'receitas'}`}</h2></header>
  ${S.busca.trim() ? `<div class="linha" style="margin-bottom:14px">${url ? bt('lerlink', 'link', 'Ler receita deste link', 'pri') : bt('criar', 'mais', `Criar “${e(S.busca.trim())}”`)}</div>` : ''}
  <div class="grade">${ok.map(cartaoR).join('')}</div><p class="sua peq" style="margin:-40px 0 50px">Pratos desenhados no lugar das suas fotos. Feijoada: foto de Bradleyzm, <a href="https://commons.wikimedia.org/wiki/File:Feijoada_%C3%A0_brasileira_-02.jpg" style="color:inherit">Wikimedia Commons</a>, CC BY-SA 4.0.</p></section>`
}

// ---------- painel ----------
const caixa = (itens, on, abre) => `<div class="marmita">${itens.map((x, k) => { const q = x?.r && rec(x.r); return `<button class="lug${q ? ' tem' : ''}${on === k ? ' on' : ''}" data-a="${abre || 'lug|' + k}">${q ? foto(q, 'nada') : ''}<span>${['Base', 'Proteína', 'Legume'][k] ?? 'Mais um'}</span><b>${x ? e(nomeI(x)) : 'Escolher'}</b></button>` }).join('')}</div>`
const opR = (q, a, dir = '') => `<div class="op"><button class="op" style="flex:1;padding:0;min-height:52px" data-a="${a}">${foto(q)}<span class="tx"><b>${e(q.nome)}</b><small>${q.tempo} min${vence(q).length ? `, usa ${vence(q)[0].toLowerCase()} que vence` : falta(q).length ? `, falta ${falta(q).slice(0, 2).join(', ').toLowerCase()}` : ', tem tudo'}</small></span></button>${dir}</div>`
const P = {
  prato(p) {
    const x = REF.find(y => y.id === p.id); if (!x) return
    const q = princ(x)?.r && rec(princ(x).r), m = MARM.find(y => y.id === x.mar)
    return [nomeTipo(x.tipo), `<div class="heroi" style="overflow:hidden;display:grid">${fotoRef(x)}</div><div><b style="font-size:23px;line-height:1.15;display:block">${e(nomeI(princ(x)))}</b><span class="sua">${DL[ds(x.d)]}, ${dm(x.d)}${restoI(x) ? `. Com ${e(restoI(x).toLowerCase())}` : ''}${m ? `. Restam ${restam(m)} marmitas` : ''}</span></div>
      ${q ? bt('rec|' + q.id, 'chef', 'Abrir a receita', 'pri') : ''}<div class="g2">${bt('trocar|' + x.id, 'troca', 'Trocar')}${bt('parecido|' + x.id, 'rep', 'Um parecido')}${bt('mover|' + x.id, 'mover', 'Mover')}${bt('copiar|' + x.id, 'copia', 'Copiar')}${bt(`escolher|${x.d}|${x.tipo}`, 'mais', 'Pôr mais um')}${comido(x) ? bt('naocomi|' + x.id, 'x', 'Não comi') : bt('comi|' + x.id, 'check', 'Já comi')}</div>${bt('tirar|' + x.id, 'lixo', 'Tirar do cardápio', 'txt')}`]
  },
  escolher(p) {
    const b = norm(p.q ?? '').split(/\s+/).filter(Boolean), l = (p.esp === 'receita' || p.esp === 'sobra') ? R.filter(q => !q.rasc && b.every(w => norm(q.nome + q.col).includes(w))) : []
    const pref = { cafe: 'Café da manhã', lanche: 'Lanches' }[p.tipo]; l.sort((a, c) => (c.col === pref) - (a.col === pref) || vence(c).length - vence(a).length || c.fav - a.fav)
    const combos = p.esp === 'receita' && !b.length && (p.tipo === 'almoco' || p.tipo === 'jantar') ? marmHoje() : []
    return [`${nomeTipo(p.tipo)}, ${DS[ds(p.d)].toLowerCase()} ${num(p.d)}`, `<div class="seg">${[['receita', 'Receita'], ['sobra', 'Sobra'], ['delivery', 'Delivery'], ['fora', 'Comer fora']].map(([k, n]) => `<button aria-pressed="${p.esp === k}" data-a="esp|${k}">${n}</button>`).join('')}</div>
      ${p.tipo === 'extra' ? `<div class="g2"><input class="cx" id="exnome" placeholder="Ex.: pré-treino" aria-label="Nome da refeição extra" value="${e(p.nome)}"><input class="cx" id="exhora" type="time" aria-label="Hora" value="${e(p.hora)}"></div>` : ''}
      ${p.sel.length ? `<div class="linha">${p.sel.map((x, k) => `<button class="chip" aria-pressed="true" data-a="selx|${k}" aria-label="Tirar ${e(nomeI(x))}">${e(nomeI(x))} ×</button>`).join('')}</div>` : ''}
      <input class="cx" id="pq" value="${e(p.q)}" placeholder="${{ delivery: 'Ex.: pizza', fora: 'Ex.: almoço na mãe' }[p.esp] ?? 'Buscar ou escrever uma comida'}" aria-label="Buscar comida" autocomplete="off">
      <div>${(p.q ?? '').trim() ? `<button class="op" data-a="porlivre"><span class="ic">${i('mais')}</span><span class="tx"><b>Usar “${e(p.q.trim())}”</b><small>Sem receita</small></span></button>` : ''}
      ${combos.map(m => `<button class="op" data-a="pormarm|${m.id}">${foto(rec(princ(m).r))}<span class="tx"><b>Marmita pronta</b><small>${e(m.itens.map(nomeI).join(', '))}. Restam ${restam(m)}</small></span></button>`).join('')}
      ${l.map(q => opR(q, 'porrec|' + q.id, red('selmais|' + q.id, p.sel.some(x => x.r === q.id) ? 'check' : 'mais', 'Juntar este e continuar', p.sel.some(x => x.r === q.id) ? 'on' : ''))).join('')}</div>`, p.sel.length ? bt('porsel', 'check', `Salvar ${p.sel.length} ${p.sel.length > 1 ? 'pratos' : 'prato'}`, 'pri') : '']
  },
  marmita(p) {
    const w = p.dias, usados = p.cel.length, k = p.on, q = norm(p.q ?? ''), parte = ['', 'proteina', 'legume'][k]
    const ops = k == null ? [] : R.filter(x => !x.rasc && (q ? norm(x.nome).includes(q) : parte ? x.parte === parte : false))
    const guard = [...MARM.map(m => m.itens), ...S.combos]
    return ['Marmitas', `${guard.length ? `<div class="chips" style="margin:0!important">${guard.map((g, n) => `<button class="chip" data-a="combo|${n}">${e(nomeI(princ({ itens: g })))}</button>`).join('')}</div>` : ''}${caixa(p.itens, k)}
      <div class="linha">${bt('maislug', 'mais', 'Mais um lugar', 'txt')}${p.itens.length > 3 ? bt('menoslug', 'menos', 'Tirar o último', 'txt') : ''}</div>
      ${k != null ? `<div style="background:var(--fun);border-radius:16px;padding:12px"><input class="cx" id="mq" value="${e(p.q)}" placeholder="Buscar receita ou escrever, ex.: arroz" aria-label="O que vai nesta parte" autocomplete="off"><div style="max-height:250px;overflow:auto;margin-top:6px">${q ? `<button class="op" data-a="lugt|${e(p.q.trim())}"><span class="ic">${i('mais')}</span><span class="tx"><b>Usar “${e(p.q.trim())}”</b><small>Só o nome</small></span></button>` : k === 0 ? ['Arroz e feijão', 'Arroz integral', 'Purê de batata', 'Macarrão'].map(n => `<button class="op" data-a="lugt|${n}"><span class="ic">${i('marm')}</span><span class="tx"><b>${n}</b><small>Só o nome</small></span></button>`).join('') : ''}${ops.map(x => opR(x, 'lugr|' + x.id)).join('')}${p.itens[k] ? bt('lugx', 'x', 'Deixar vazio', 'txt') : ''}</div></div>` : ''}
      <div class="linha" style="justify-content:space-between"><b style="font-size:18px">Quantas vai fazer</b><span class="cont"><button data-a="mn|-1" aria-label="Menos">−</button><b>${p.n}</b><button data-a="mn|1" aria-label="Mais">+</button></span></div>
      <div class="grd"><span></span>${w.map(d => `<span>${DS[ds(d)]}<br>${num(d)}</span>`).join('')}${[['almoco', 'Almoço'], ['jantar', 'Jantar']].map(([t, n]) => `<span class="rt">${n}</span>` + w.map(d => { const o = doDia(d, t).length, on = p.cel.includes(d + '|' + t); return `<button class="${on ? 'on' : o ? 'oc' : ''}" data-a="cel|${d}|${t}" aria-pressed="${on}" aria-label="${n} de ${DL[ds(d)]}${o ? ', já tem prato' : ''}">${on ? i('check') : o ? 'tem' : ''}</button>` }).join('')).join('')}</div>
      <p class="sua peq">${usados < p.n ? `Sobram ${p.n - usados} sem dia. Toque num espaço para usar.` : usados > p.n ? `Faltam ${usados - p.n}: faça mais ou tire um dia.` : 'Todas têm dia.'} Na geladeira, valem até ${DL[ds(som(w[0], 4))].toLowerCase()} (${dm(som(w[0], 4))}).</p>`, bt('marmsalvar', 'check', 'Pôr no cardápio', 'pri') + bt('marmsalvar|compras', 'cesta', 'Pôr e ver compras')]
  },
  compras(p) {
    const itens = {}, soltos = new Set()
    for (const x of REF) if (x.d >= p.de && x.d <= p.ate && !comido(x) && x.esp === 'receita') for (const y of x.itens) { const q = y.r && rec(y.r); if (!q) { soltos.add(y.t); continue }
      if (x.mar && REF.some(z => z.mar === x.mar && comido(z))) continue // marmita que já foi cozinhada
      for (const g of q.ing) { const o = itens[g.n + g.u] ??= { ...g, q: 0, de: new Set() }; o.q += (g.q ?? 0) * (x.mar ? 1 : Math.min(2, q.porc)) / q.porc; o.de.add(q.nome) } }
    const l = Object.values(itens), P7 = [['sem', 'Esta semana', HOJE, som(seg(HOJE), 6)], ['prox', 'Próxima', som(seg(HOJE), 7), som(seg(HOJE), 13)], ['q15', '15 dias', HOJE, som(HOJE, 14)], ['mes', 'Um mês', HOJE, som(HOJE, 30)]]
    const arred = g => g.u === 'g' || g.u === 'ml' ? Math.ceil(g.q / 10) * 10 : Math.ceil(g.q)
    p.lista = l.map(g => g.n)
    const vai = l.filter(g => !(p.fora[g.n] ?? (g.n in EST))).length + p.epoca.length
    return ['Lista de compras', `<div class="seg">${P7.map(([k, n, a, b]) => `<button aria-pressed="${p.de === a && p.ate === b}" data-a="per|${a}|${b}">${n}</button>`).join('')}</div><div class="g2"><label class="peq">De<input class="cx" type="date" id="cde" value="${p.de}"></label><label class="peq">Até<input class="cx" type="date" id="cate" value="${p.ate}"></label></div>
      <p class="sua peq">O que você já tem vem desmarcado.</p>
      ${Object.entries(SEC).map(([c, n]) => { const s = l.filter(g => g.c === c); return s.length ? `<div><h3>${n}</h3>${s.map(g => `<label class="ck"><input type="checkbox" data-c="${e(g.n)}" ${(p.fora[g.n] ?? (g.n in EST)) ? '' : 'checked'}><span class="tx">${e(g.n)}<small>${e([...g.de].join(', '))}${g.n in EST ? '. Você tem em casa' : ''}</small></span><b>${fq(arred(g), g.u)}</b></label>`).join('')}</div>` : '' }).join('') || '<p>Nenhuma receita planejada neste período.</p>'}
      ${soltos.size ? `<h3>Sem receita<small>confira se precisa de algo</small></h3><p>${e([...soltos].join(', '))}</p>` : ''}
      <h3>Na época em ${MES[+HOJE.slice(5, 7) - 1].toLowerCase()}<small>toque para juntar à lista</small></h3><div class="linha">${EPOCA.map(n => `<button class="chip" aria-pressed="${p.epoca.includes(n)}" data-a="epoca|${n}">${n}</button>`).join('')}</div>`, bt('compraok', 'cesta', `Mandar ${vai} para a lista do mercado`, 'pri')]
  },
  ia(p) { return ['Sugestão para a semana', `<p>Só com receitas suas, nos espaços vazios, começando pelo que está vencendo. Desmarque o que não quiser.</p><div>${p.l.map((x, k) => `<label class="ck"><input type="checkbox" data-ia="${k}" ${x.sim ? 'checked' : ''}><span class="tx"><b>${e(rec(x.r).nome)}</b><small>${nomeTipo(x.t)} de ${DL[ds(x.d)].toLowerCase()}</small></span></label>`).join('') || 'A semana já está cheia.'}</div>`, bt('iaok', 'check', 'Pôr no cardápio', 'pri')] },
  lista(p) { return ['Adicionar pratos', p.l ? `<p>Confira e salve todos de uma vez.</p>${p.l.map(n => `<label class="ck"><input type="checkbox" checked><span class="tx"><b>${e(n)}</b><small>Dia a dia, 30 min, 4 porções (exemplo da IA)</small></span></label>`).join('')}` : `<p>Um prato por linha, só o nome. A IA preenche coleção, tempo, ingredientes e preparo.</p><textarea class="cx" id="ltx" rows="7" aria-label="Pratos" placeholder="Frango xadrez&#10;Purê de mandioquinha&#10;Torta de limão">${e(p.tx)}</textarea>`, p.l ? bt('listaok', 'check', 'Salvar no caderno', 'pri') : bt('listaler', 'ia', 'Preencher', 'pri')] },
  nova() { return ['Nova receita', `<input class="cx" id="nlink" inputmode="url" placeholder="Cole o link do site, YouTube ou Instagram" aria-label="Link">${bt('nlinkok', 'link', 'Ler o link', 'pri')}<div>${[['foto', 'Foto ou prints', 'Livro, caderno ou tela'], ['lista', 'Texto', 'Colar de qualquer lugar'], ['lapis', 'Escrever do zero', 'Sem IA'], ['ia', 'Lista de pratos', 'Só os nomes, a IA preenche', 'lista'], ['salvo', 'Salvos do Instagram', 'Uma coleção inteira']].map(([ic, n, d, a]) => `<button class="op" data-a="${a || (ic === 'lapis' ? 'editar|' : 'demo|' + n)}"><span class="ic">${i(ic)}</span><span class="tx"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>`] },
  editar(p) { const q = rec(p.id) ?? { nome: p.nome ?? '', tempo: '', porc: 2, col: '', ing: [], pas: [] }; return [p.rev ? 'Revisar' : p.id ? 'Editar' : 'Escrever receita', `<input class="cx" id="enome" value="${e(p.copia ? q.nome + ' (minha versão)' : q.nome)}" placeholder="Nome" aria-label="Nome"><div class="g2"><label class="peq">Minutos<input class="cx" id="etempo" type="number" value="${q.tempo}"></label><label class="peq">Porções<input class="cx" id="eporc" type="number" value="${q.porc}"></label></div><label class="peq" style="display:block">Coleção<input class="cx" id="ecol" value="${e(q.col)}"></label><label class="peq" style="display:block">Ingredientes, um por linha<textarea class="cx" id="eing" rows="6">${e(q.ing.map(g => `${fq(g.q, g.u)} ${g.n}`.trim()).join('\n'))}</textarea></label><label class="peq" style="display:block">Preparo, um passo por linha<textarea class="cx" id="epas" rows="6">${e(q.pas.map(x => x.t).join('\n'))}</textarea></label><div class="linha">${bt('demo|Foto do prato', 'foto', 'Foto do prato')}${bt('demo|Colar print', 'copia', 'Colar print')}</div>`, bt('editok', 'check', 'Salvar no caderno', 'pri')] },
  ideiasia(p) { return ['Ideia nova', `<p>A IA lê só os nomes do que está no estoque e cria três ideias.</p><input class="cx" id="iap" placeholder="Pedido, se quiser: rápido, sem forno, leve" aria-label="Pedido">${p.ok ? [['Crepioca de queijo com tomate', 12, 'tem tudo'], ['Creme de abóbora com gengibre e ovo', 25, 'tem tudo'], ['Espaguete ao alho com abóbora', 20, 'tem tudo']].map(([n, m, f]) => `<div class="op"><span class="ic">${i('ia')}</span><span class="tx"><b>${n}</b><small>${m} min, ${f}</small></span>${bt('ideiaok|' + n, '', 'Guardar')}</div>`).join('') : ''}`, bt('ideiasgo', 'ia', p.ok ? 'Pedir outras' : 'Sugerir', 'pri')] },
  partes() { const it = (S.ultimaMarm ?? MARM.at(-1).itens).filter(x => x.r); return ['Cozinhar as partes', `<p>Comece pela mais demorada.</p>${it.map(x => rec(x.r)).sort((a, b) => b.tempo - a.tempo).map(q => opR(q, 'cozinhar|' + q.id, i('dir'))).join('')}`] },
  cozinhei(p) { const q = rec(p.id); return ['Cozinhei', `<b style="font-size:20px">${e(q.nome)}</b><h3>O que sai do estoque</h3>${q.ing.map(g => `<label class="ck"><input type="checkbox" ${g.n in EST ? 'checked' : 'disabled'}><span class="tx">${g.n}<small>${g.n in EST ? 'usa ' + fq(g.q, g.u) : 'não está no estoque'}</small></span></label>`).join('')}<p class="sua peq">O que zerar vai para a lista do mercado.</p><div class="linha" style="justify-content:space-between"><b style="font-size:18px">Sobraram porções</b><span class="cont"><button data-a="sob|-1" aria-label="Menos">−</button><b>${p.s}</b><button data-a="sob|1" aria-label="Mais">+</button></span></div>${p.s ? `<div class="seg"><button aria-pressed="${!p.cg}" data-a="cg|">Geladeira</button><button aria-pressed="${!!p.cg}" data-a="cg|1">Congelador</button></div><p class="sua peq">Viram marmitas nos próximos espaços vazios.</p>` : ''}`, bt('cozok', 'check', 'Anotar', 'pri')] },
  adaptar(p) { const q = rec(p.id); return ['Adaptar', `<p>${e(q.nome)}</p><h3>Tenho uma quantidade diferente</h3><div class="linha">${[.5, 1, 1.5, 2].map(f => bt(`fator|${q.id}|${f}`, '', f === .5 ? 'Metade' : f === 1 ? 'Original' : f === 2 ? 'Dobro' : 'Uma e meia')).join('')}</div><h3>Pedir uma mudança</h3><textarea class="cx" aria-label="Pedido" placeholder="Ex.: sem lactose, na air fryer"></textarea>`, bt('demo|Adaptação pela IA', 'ia', 'Adaptar', 'pri')] },
  rec(p) {
    const q = rec(p.id), n = S.porc[q.id] ?? q.porc, fa = falta(q), ri = S.riscos[q.id] ??= [], vz = REF.filter(x => x.itens.some(y => y.r === q.id) && comido(x)).length
    return ['', `<div class="rece"><div class="top"><div class="heroi" style="overflow:hidden;display:grid">${foto(q)}</div><h1>${e(q.nome)}</h1><p class="sua">${e(q.col)}${q.testar ? '. Quero testar' : ''}${vz ? `. Feita ${vz} ${vz > 1 ? 'vezes' : 'vez'}, última em ${dm(ultima(q.id))}` : ''}</p>
      <div class="plac"><div><b>${q.tempo} min</b>tempo</div><div><span class="cont"><button data-a="porc|${q.id}|-1" aria-label="Menos porções">−</button><b>${n}</b><button data-a="porc|${q.id}|1" aria-label="Mais porções">+</button></span>porções</div><div><b>${q.ing.length - fa.length} de ${q.ing.length}</b>em casa</div></div>
      <div class="linha">${bt('cozinhar|' + q.id, 'chef', 'Cozinhar', 'pri')}${bt('pegar|' + q.id, 'cal', 'Pôr no cardápio')}${bt('mais', 'lista', 'Mais')}</div>
      ${S.menuMais ? `<div class="troca">${[['cozinhei|' + q.id, 'check', 'Cozinhei, dar baixa'], ['adaptar|' + q.id, 'troca', 'Adaptar'], ['editar|' + q.id, 'lapis', 'Editar'], ['editar|' + q.id + '|copia', 'copia', 'Salvar minha versão'], ['testar|' + q.id, 'est', q.testar ? 'Tirar de quero testar' : 'Quero testar'], ['demo|Compartilhar', 'expd', 'Compartilhar'], ['demo|Post original', 'link', 'Ver o post original'], ['apagar|' + q.id, 'lixo', 'Apagar']].map(([a, ic, t]) => bt(a, ic, t, 'txt')).join('')}</div>` : ''}
      <div class="nt" aria-label="Nota">${[1, 2, 3, 4, 5].map(k => `<button class="${q.nota >= k ? 'on' : ''}" data-a="nota|${q.id}|${k}" aria-label="${k} estrelas">${i('est')}</button>`).join('')}</div></div>
      <div><h3>Ingredientes<small>toque para riscar</small></h3><ul class="ing">${q.ing.map((g, k) => { const st = !(g.n in EST) ? 'falta' : EST[g.n] ? 'vence' : 'tem'; return `<li><button class="${ri.includes(k) ? 'riscado' : ''}" data-a="risca|${q.id}|${k}"><i class="dot ${st}"></i>${e(g.n)}, <b>${fq(g.q == null ? null : g.q * n / q.porc, g.u)}</b></button>${st === 'falta' ? bt('subst|' + g.n, '', 'Trocar', 'txt') : st === 'vence' ? '<small class="sua">vence logo</small>' : ''}</li>${S.trocas[g.n] ? `<li style="border:0"><div class="troca" style="flex:1"><b>No lugar:</b> ${(TROCAS[g.n] ?? TROCAS.padrao).join(' ou ').toLowerCase()}.</div></li>` : ''}` }).join('')}</ul>${fa.length ? `<div style="margin-top:12px">${bt('faltantes|' + q.id, 'cesta', `Pôr ${fa.length > 1 ? `os ${fa.length} que faltam` : 'o que falta'} na lista`)}</div>` : ''}</div>
      <div><h3>Preparo</h3><ol class="pas">${q.pas.map((x, k) => `<li><b>${k + 1}</b><div>${e(x.t)}${x.timer ? `<br>${bt(`timer|${q.id}${k}|${x.timer}`, 'tempo', `<span data-tm="${q.id}${k}">${x.timer} min</span>`)}` : ''}</div></li>`).join('')}</ol><h3>Minhas observações</h3><textarea class="cx" id="obs" data-id="${q.id}" placeholder="Ex.: menos sal, dobrar o alho">${e(q.obs)}</textarea></div></div>`]
  },
}
function desenhaPainel() {
  const p = S.pn
  if (!p) { painel.hidden = $('#veu').hidden = true; painel.innerHTML = ''; return }
  const r = P[p.t](p); if (!r) { S.pn = null; return desenhaPainel() }
  const novo = painel.hidden || painel.dataset.k !== p.t + (p.id ?? ''), rol = novo ? 0 : painel.querySelector('.corpo')?.scrollTop, foco = document.activeElement?.id, pos = document.activeElement?.selectionStart
  painel.hidden = $('#veu').hidden = false; painel.dataset.k = p.t + (p.id ?? '')
  painel.className = 'painel' + (p.t === 'rec' && S.cheia ? ' tela' : '')
  painel.innerHTML = `<div class="bar">${p.de0 ? red('volta', 'esq', 'Voltar') : ''}<h2 class="tit">${e(r[0])}</h2>${p.t === 'rec' ? red('fav|' + p.id, 'cor', 'Favorita') + red('cheia', 'expd', S.cheia ? 'Voltar ao painel' : 'Tela cheia') : ''}${red('fechar', 'x', 'Fechar')}</div><div class="corpo">${r[1]}</div>${r[2] ? `<div class="pe">${r[2]}</div>` : ''}`
  if (p.t === 'rec' && rec(p.id).fav) painel.querySelector('[data-a^=fav] .i').style.fill = 'var(--ac)'
  painel.querySelector('.corpo').scrollTop = rol
  if (foco && painel.querySelector('#' + foco)) { const f = painel.querySelector('#' + foco); f.focus({ preventScroll: true }); try { f.setSelectionRange(pos, pos) } catch {} }
  else if (novo && pref.ap === 'pc') (painel.querySelector('.corpo input:not([type=checkbox]):not([type=date]):not([type=number])') ?? painel.querySelector('.bar button:last-child')).focus({ preventScroll: true })
}
const abrir = (t, x = {}, guarda) => { const de0 = guarda && S.pn && S.pn.t !== t ? S.pn : null; S.menuMais = false; S.pn = { t, ...x, de0 }; desenhaPainel() }

function tudo() {
  const fb = document.activeElement?.id === 'busca', pos = document.activeElement?.selectionStart, y = pag.scrollTop, ly = [...pag.querySelectorAll('.desl')].map(x => x.scrollLeft)
  pag.innerHTML = alto() + { cardapio, mes, receitas }[S.tela]()
  pag.scrollTop = y; pag.querySelectorAll('.desl').forEach((x, k) => x.scrollLeft = ly[k] ?? 0)
  if (fb) { const b = $('#busca'); b?.focus(); b?.setSelectionRange(pos, pos) }
  desenhaPainel()
}

// ---------- modo cozinha ----------
let cz = null
function cozinha() {
  const c = $('#cozinha'); c.hidden = !cz; if (!cz) return
  const q = rec(cz.id), s = q.pas[cz.k], us = q.ing.filter(g => norm(s.t).includes(norm(g.n).split(' ')[0])), id = q.id + cz.k
  c.innerHTML = `<header><b>${e(q.nome)}</b>${red('maos', 'mao', 'Mãos livres: acene ou fale')}${red('sair', 'x', 'Sair do modo cozinha')}</header><div class="bars">${q.pas.map((_, k) => `<i class="${k <= cz.k ? 'on' : ''}"></i>`).join('')}</div><div class="num tit">${cz.k + 1}</div><p class="tx">${e(s.t)}</p>${us.length ? `<div class="us">${us.map(g => `<span>${e(g.n)}: ${fq(g.q, g.u)}</span>`).join('')}</div>` : ''}${s.timer ? `<div style="margin-top:20px">${bt(`timer|${id}|${s.timer}`, 'tempo', `<span data-tm="${id}">${s.timer} min</span>`)}</div>` : ''}<footer>${cz.k ? bt('passo|-1', 'esq', 'Anterior') : ''}${cz.k < q.pas.length - 1 ? bt('passo|1', 'dir', 'Próximo', 'pri') : bt('cozinhei|' + q.id, 'check', 'Cozinhei', 'pri')}</footer>`
}
setInterval(() => { for (const [k, f] of Object.entries(S.timers)) for (const x of document.querySelectorAll(`[data-tm="${k}"]`)) { const s = Math.max(0, Math.round((f - Date.now()) / 1000)); x.textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} parar` : 'Pronto!' } }, 500)

// ---------- ações ----------
const vazios = (de, n, tipos = ['almoco', 'jantar']) => { const l = []; for (let d = de; l.length < n && d < som(de, 40); d = som(d, 1)) for (const t of tipos) if (l.length < n && !doDia(d, t).length && !(d === HOJE && TP[t][2] < AGORA)) l.push([d, t]); return l }
const soltar = (d, t, copia) => { const g = S.pega; S.pega = null
  const x = REF.find(y => y.id === g.ref); if (!x) return tudo()
  t ||= x.tipo
  fazer(`${nomeI(princ(x))}: ${nomeTipo(t).toLowerCase()} de ${DL[ds(d)].toLowerCase()}`, () => { if (copia ?? g.copia) por(d, t, x.itens, { esp: x.esp, mar: x.mar }); else Object.assign(x, { d, tipo: t, nc: false, ok: false }) }) }
const confirmaPrato = (itens, mais = {}) => { const p = S.pn, d = p.d, t = p.tipo; if (t === 'extra') mais = { ...mais, nome: p.nome || 'Extra', hora: p.hora || undefined }
  S.pn = null; fazer(`${nomeTipo(t)} de ${DL[ds(d)].toLowerCase()} salvo`, () => { if (p.troca) { const k = REF.findIndex(x => x.id === p.troca); if (k >= 0) REF.splice(k, 1) } for (const y of mais.mar ? [itens] : itens.map(z => [z])) por(d, t, y, { esp: p.esp, ...mais }) }) }
const novaMarm = () => { const l = vazios(HOJE, 5); return { itens: [{ t: 'Arroz e feijão' }, null, null], n: 4, on: 1, q: '', dias: Array.from({ length: 7 }, (_, k) => som(HOJE, k)), cel: l.slice(0, 4).filter(([d]) => d < som(HOJE, 7)).map(x => x.join('|')) } }
const addR = (nome, mais = {}) => { const id = 'novo' + ++nid; R.unshift({ id, nome, tempo: 30, porc: 4, col: 'Dia a dia', cor: ['#c8321f', '#1f8a70', '#b04a7a', '#2f64c2', '#d9742b'][nid % 5], ing: [], pas: [{ t: 'Preparo de exemplo.', timer: null }], fav: false, nota: null, parte: '', obs: '', testar: true, rasc: false, ...mais }); return id }
const A = {
  tela(k) { S.tela = k; S.pega = null; S.pn = null; tudo(); pag.scrollTop = 0 },
  fechar() { S.pn = null; S.cheia = false; desenhaPainel() }, volta() { S.pn = S.pn.de0; S.cheia = false; desenhaPainel() }, cheia() { S.cheia = !S.cheia; desenhaPainel() },
  sem(n) { S.ini = som(S.ini, +n); tudo() }, estasem() { S.ini = seg(HOJE); tudo() }, pular(d) { $('#d' + d).scrollIntoView({ block: 'start', behavior: 'smooth' }) },
  mes(n) { const x = dt(S.mes + '-01'); x.setUTCMonth(x.getUTCMonth() + +n); S.mes = x.toISOString().slice(0, 7); tudo() },
  diames(d) { if (S.pega?.ref) return soltar(d); S.selMes = d; tudo(); if (pref.ap === 'pc' && app.clientWidth > 760) abrir('dia', { id: d }) },
  prato(id) { if (id) abrir('prato', { id }) },
  aj(id, n) { fazer('', () => { MARM.find(m => m.id === id).aj += +n }) },
  escolher(d, t) { if (S.pega?.ref) return soltar(d, t); abrir('escolher', { d, tipo: t, esp: 'receita', q: '', sel: [] }) }, extra(d) { abrir('escolher', { d, tipo: 'extra', esp: 'receita', q: '', sel: [], nome: '', hora: '' }) },
  trocar(id) { const x = REF.find(y => y.id === id); abrir('escolher', { d: x.d, tipo: x.tipo, esp: 'receita', q: '', sel: [], troca: id, nome: x.nome, hora: x.hora }) },
  esp(k) { S.pn.esp = k; desenhaPainel() }, selx(k) { S.pn.sel.splice(k, 1); desenhaPainel() },
  selmais(id) { const s = S.pn.sel, k = s.findIndex(x => x.r === id); k < 0 ? s.push({ r: id }) : s.splice(k, 1); desenhaPainel() },
  porrec(id) { confirmaPrato([...S.pn.sel, { r: id }].filter((x, k, l) => l.findIndex(y => y.r && y.r === x.r) === k || x.t)) }, porlivre() { confirmaPrato([...S.pn.sel, { t: S.pn.q.trim() }]) }, porsel() { confirmaPrato(S.pn.sel) }, pormarm(id) { confirmaPrato(MARM.find(m => m.id === id).itens, { mar: id }) },
  aceitar(d, t, id) { fazer(`${rec(id).nome} no cardápio`, () => por(d, t, [{ r: id }])) }, outra(k) { S.sug[k] = (S.sug[k] ?? 0) + 1; tudo() },
  naocomi(id) { const x = REF.find(y => y.id === id); fazer('', () => { x.nc = true; x.ok = false }); avisar(x.mar ? 'A marmita voltou para a conta' : 'Anotado', 'Pôr em outro dia', () => { S.tela = 'cardapio'; S.pn = null; S.pega = { ref: id, copia: true }; tudo(); $('.semana').scrollIntoView({ block: 'center' }) }) }, comi(id) { fazer('Marcado', () => { const x = REF.find(y => y.id === id); x.ok = true; x.nc = false }) },
  parecido(id) { const x = REF.find(y => y.id === id), p = princ(x), q = p.r && rec(p.r), l = R.filter(y => !y.rasc && y.id !== q?.id && (q ? (q.parte && y.parte === q.parte) || y.col === q.col : y.tempo <= 35 && y.col !== 'Doces')); const n = l[Math.floor(Math.random() * l.length)] ?? ideias()[0].q
    fazer(`Trocado por ${n.nome}`, () => { const y = REF.find(z => z.id === id); y.itens = y.itens.map(z => z === princ(x) || (z.r && z.r === p.r) ? { r: n.id } : z); y.mar = undefined }) },
  mover(id) { S.pn = null; if (S.tela === 'receitas') S.tela = 'cardapio'; S.pega = { ref: id }; tudo() }, copiar(id) { A.mover(id); S.pega.copia = true; tudo() }, largar() { S.pega = null; tudo() },
  tirar(id) { S.pn = null; fazer('Tirado do cardápio', () => REF.splice(REF.findIndex(x => x.id === id), 1)) },
  repetir() { const l = REF.filter(x => x.d >= som(S.ini, -7) && x.d < S.ini && x.esp !== 'fora').filter(x => som(x.d, 7) >= HOJE && !doDia(som(x.d, 7), x.tipo).length); if (!l.length) return avisar('Não há espaço vazio para repetir'); fazer(`${l.length} refeições copiadas da semana anterior`, () => l.forEach(x => por(som(x.d, 7), x.tipo, x.itens, { esp: x.esp }))) },
  ia() { const v = semana().filter(d => d >= HOJE).flatMap(d => ['almoco', 'jantar'].filter(t => !doDia(d, t).length).map(t => [d, t])), o = ideias(); abrir('ia', { l: v.map(([d, t], k) => ({ d, t, r: o[k % o.length].q.id, sim: true })) }) },
  iaok() { const l = S.pn.l.filter(x => x.sim); S.pn = null; fazer(`${l.length} pratos no cardápio`, () => l.forEach(x => por(x.d, x.t, [{ r: x.r }]))) },
  marmita() { abrir('marmita', novaMarm()) }, partes() { abrir('partes') },
  combo(n) { const g = [...MARM.map(m => m.itens), ...S.combos][n]; S.pn.itens = g.map(x => ({ ...x })); while (S.pn.itens.length < 3) S.pn.itens.push(null); S.pn.on = null; desenhaPainel() },
  lug(k) { S.pn.on = S.pn.on === +k ? null : +k; S.pn.q = ''; desenhaPainel() }, lugt(n) { A.lugp({ t: n }) }, lugr(id) { A.lugp({ r: id }) }, lugx() { A.lugp(null) },
  lugp(x) { const p = S.pn; p.itens[p.on] = x; p.q = ''; const v = p.itens.findIndex(y => !y); p.on = x && v >= 0 ? v : null; desenhaPainel() },
  maislug() { S.pn.itens.push(null); S.pn.on = S.pn.itens.length - 1; desenhaPainel() }, menoslug() { S.pn.itens.pop(); S.pn.on = null; desenhaPainel() },
  mn(k) { const p = S.pn; p.n = Math.max(1, Math.min(14, p.n + +k)); const l = vazios(HOJE, 20).filter(([d]) => d < som(HOJE, 7)).map(x => x.join('|')); if (p.cel.length > p.n) p.cel.length = p.n; for (const c of l) if (p.cel.length < p.n && !p.cel.includes(c)) p.cel.push(c); desenhaPainel() },
  cel(d, t) { const p = S.pn, c = d + '|' + t, k = p.cel.indexOf(c); k < 0 ? p.cel.push(c) : p.cel.splice(k, 1); if (p.cel.length > p.n) p.n = p.cel.length; desenhaPainel() },
  marmsalvar(dep) { const p = S.pn, itens = p.itens.filter(Boolean); if (!itens.length) return avisar('Escolha pelo menos uma parte'); S.pn = null; S.ultimaMarm = itens
    fazer(`${p.n} marmitas no cardápio`, () => { const id = 'mm' + ++nid; MARM.push({ id, itens, n: p.n, aj: 0, vence: som(HOJE, 4) }); for (const c of p.cel) { const [d, t] = c.split('|'); for (const x of doDia(d, t)) REF.splice(REF.indexOf(x), 1); por(d, t, itens, { mar: id }) } }); if (dep) A.compras() },
  compras(m) { abrir('compras', { de: HOJE, ate: m ? som(HOJE, 30) : som(seg(HOJE), 6), fora: {}, epoca: [] }) }, per(a, b) { Object.assign(S.pn, { de: a, ate: b }); desenhaPainel() },
  epoca(n) { const l = S.pn.epoca, k = l.indexOf(n); k < 0 ? l.push(n) : l.splice(k, 1); desenhaPainel() }, compraok() { S.pn = null; desenhaPainel(); avisar('Foi para a lista do mercado, em Casa') },
  lista() { abrir('lista', { tx: '' }) }, listaler() { const l = S.pn.tx.split('\n').map(x => x.trim()).filter(Boolean); if (!l.length) return avisar('Escreva pelo menos um prato'); S.pn.l = l; desenhaPainel() }, listaok() { const l = S.pn.l; S.pn = null; fazer(`${l.length} pratos no caderno`, () => l.forEach(n => addR(n))) },
  nova() { abrir('nova') }, nlinkok() { A.lido() }, lerlink() { S.busca = ''; A.lido() }, lido() { const id = addR('Torta de frango cremosa', { rasc: true, tempo: 45, col: 'Lanches', ing: ING('Peito de frango:500:g:C|Farinha de trigo:300:g:M|Requeijão:200:g:L') }); tudo(); abrir('editar', { id, rev: true }); avisar('Receita lida (exemplo). Confira e salve.') },
  criar() { abrir('editar', { nome: S.busca.trim() }) }, revisar(id) { abrir('editar', { id, rev: true }) }, editar(id, c) { abrir('editar', { id, copia: !!c }, true) },
  editok() { const p = S.pn, v = x => $('#' + x).value.trim(), nome = v('enome'); if (!nome) return avisar('Falta o nome')
    const ant = !p.copia && rec(p.id), m = { nome, tempo: +v('etempo') || 30, porc: +v('eporc') || 2, col: v('ecol') || 'Sem coleção', rasc: false }, ing = v('eing').split('\n').filter(Boolean).map(l => (rec(p.id)?.ing ?? []).find(g => l.endsWith(g.n)) ?? { n: l, q: null, u: '', c: 'M' }), pas = v('epas').split('\n').filter(Boolean).map(t => ({ t, timer: +(t.match(/(\d+) minutos/) || [])[1] || null }))
    S.busca = ''; if (S.filtro === 'rever') S.filtro = 'todas'; S.pn = null; fazer('Salva no caderno', () => { ant ? Object.assign(ant, m, { ing, pas }) : addR(nome, { ...m, ing, pas }) }) },
  demo(n) { avisar(`${n}: continua como é hoje no app`) }, ideiasia() { abrir('ideiasia') }, ideiasgo() { S.pn.ok = 1; desenhaPainel() }, ideiaok(n) { fazer('Guardada no caderno', () => addR(n, { col: 'Ideias da IA' })) },
  filtro(k) { S.filtro = k; tudo(); $('.chips').scrollIntoView({ block: 'center' }) }, destoutra() { S.dest++; tudo() }, porhoje(id) { const t = doDia(HOJE, 'jantar').length && !doDia(HOJE, 'almoco').length ? 'almoco' : 'jantar'; const a = doDia(HOJE, t); fazer(`${rec(id).nome} no ${nomeTipo(t).toLowerCase()} de hoje`, () => { a.forEach(x => REF.splice(REF.indexOf(x), 1)); por(HOJE, t, [{ r: id }]) }) },
  fav(id) { rec(id).fav = !rec(id).fav; tudo() }, testar(id) { rec(id).testar = !rec(id).testar; tudo() }, nota(id, n) { const q = rec(id); q.nota = q.nota === +n ? null : +n; desenhaPainel() },
  rec(id) { S.cheia = false; abrir('rec', { id }, true) }, mais() { S.menuMais = !S.menuMais; desenhaPainel() }, porc(id, n) { S.porc[id] = Math.max(1, (S.porc[id] ?? rec(id).porc) + +n); desenhaPainel() }, fator(id, f) { S.porc[id] = Math.max(1, Math.round(rec(id).porc * f)); abrir('rec', { id }) },
  risca(id, k) { const l = S.riscos[id], n = l.indexOf(+k); n < 0 ? l.push(+k) : l.splice(n, 1); desenhaPainel() }, subst(n) { S.trocas[n] = !S.trocas[n]; desenhaPainel() }, faltantes(id) { avisar(`${falta(rec(id)).length} na lista do mercado`) }, adaptar(id) { abrir('adaptar', { id }, true) },
  apagar(id) { S.pn = null; fazer('Receita apagada', () => { R.splice(R.findIndex(x => x.id === id), 1); for (const x of REF) x.itens = x.itens.map(y => y.r === id ? { t: 'Receita apagada' } : y) }) },
  timer(k, m) { if (S.timers[k]) { delete S.timers[k]; document.querySelectorAll(`[data-tm="${k}"]`).forEach(x => x.textContent = m + ' min') } else S.timers[k] = Date.now() + m * 60000 },
  cozinhar(id) { cz = { id, k: 0 }; cozinha() }, passo(n) { cz.k += +n; cozinha() }, sair() { cz = null; cozinha() }, maos() { avisar('Mãos livres: acene para a câmera ou fale “próximo”, como hoje') },
  cozinhei(id) { cz = null; cozinha(); abrir('cozinhei', { id, s: 0 }) }, sob(n) { S.pn.s = Math.max(0, S.pn.s + +n); desenhaPainel() }, cg(v) { S.pn.cg = v; desenhaPainel() },
  cozok() { const { id, s, cg } = S.pn; S.pn = null; fazer(s ? `Anotado. ${s} ${s > 1 ? 'marmitas' : 'marmita'} no cardápio` : 'Anotado no histórico', () => { if (!s) return; const m = 'mm' + ++nid; MARM.push({ id: m, itens: [{ r: id }], n: s, aj: 0, vence: som(HOJE, cg ? 60 : 4) }); vazios(som(HOJE, 1), s).forEach(([d, t]) => por(d, t, [{ r: id }], { mar: m })) }) },
  pegar(id) { S.pn = null; S.cheia = false; S.tela = 'receitas'; S.pega = { rid: id, tipo: 'jantar', dias: [] }; tudo() }, ptipo(t) { S.pega.tipo = t; tudo() },
  faixad(d) { const g = S.pega; if (g?.rid) { const k = g.dias.indexOf(d); k < 0 ? g.dias.push(d) : g.dias.splice(k, 1); return tudo() } abrir('dia', { id: d }) },
  concluir() { const g = S.pega; if (!g.dias.length) return avisar('Toque em pelo menos um dia'); S.pega = null; fazer(`${rec(g.rid).nome} em ${g.dias.length} ${g.dias.length > 1 ? 'dias' : 'dia'}`, () => g.dias.forEach(d => por(d, g.tipo, [{ r: g.rid }]))) },
}
P.dia = p => ['O dia', diaLista(p.id)]
app.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return
  if (S.pega?.ref && !b.dataset.a) { const s = b.closest('[data-alvo]'); if (s) return soltar(...s.dataset.alvo.split('|')) }
  $('#aviso').classList.remove('on')
  const [n, ...a] = b.dataset.a.split('|'); A[n]?.(...a)
})
app.addEventListener('input', ev => {
  const t = ev.target, p = S.pn
  if (t.id === 'busca') { S.busca = t.value; tudo() } else if (t.id === 'cole') { S.cole = t.value; tudo() }
  else if (t.id === 'pq' || t.id === 'mq') { p.q = t.value; desenhaPainel() } else if (t.id === 'ltx') p.tx = t.value; else if (t.id === 'exnome') p.nome = t.value; else if (t.id === 'exhora') p.hora = t.value
  else if (t.id === 'obs') rec(t.dataset.id).obs = t.value
  else if (t.dataset.c) { p.fora[t.dataset.c] = !t.checked; desenhaPainel() } else if (t.dataset.ia) p.l[t.dataset.ia].sim = t.checked
})
app.addEventListener('change', ev => { const t = ev.target; if (t.id === 'cde' && t.value) { S.pn.de = t.value; desenhaPainel() } if (t.id === 'cate' && t.value) { S.pn.ate = t.value; desenhaPainel() } })
app.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'pq' && S.pn.q.trim()) A.porlivre(); if (ev.key === 'Enter' && ev.target.id === 'mq' && S.pn.q.trim()) A.lugt(S.pn.q.trim()) })
addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (cz) A.sair(); else if (S.pn) A.fechar(); else if (S.pega) A.largar() })
// arrastar: entre dias, do caderno para a faixa e no mês (Alt copia)
let arr = null
app.addEventListener('dragstart', ev => { const a = ev.target.closest('[data-ref],[data-rec]'); if (!a) return; arr = a.dataset; ev.dataTransfer.setData('text/plain', ''); ev.dataTransfer.effectAllowed = 'copyMove' })
app.addEventListener('dragover', ev => { const s = arr && ev.target.closest('[data-alvo]'); app.querySelectorAll('.sl.larga,.md.larga,.f7 button.larga').forEach(x => x !== s && x.classList.remove('larga')); if (s) { ev.preventDefault(); s.classList.add('larga') } })
app.addEventListener('drop', ev => { const s = arr && ev.target.closest('[data-alvo]'); if (!s) return; ev.preventDefault(); const [d, t] = s.dataset.alvo.split('|'), a = arr; arr = null
  if (a.ref) { S.pega = { ref: a.ref }; soltar(d, t, ev.altKey) } else { const tt = t || (doDia(d, 'almoco').length && !doDia(d, 'jantar').length ? 'jantar' : 'almoco'); fazer(`${rec(a.rec).nome}: ${nomeTipo(tt).toLowerCase()} de ${DL[ds(d)].toLowerCase()}`, () => por(d, tt, [{ r: a.rec }])) } })
app.addEventListener('dragend', () => { arr = null; app.querySelectorAll('.larga').forEach(x => !x.matches('.f7') && x.classList.remove('larga')) })

// ---------- moldura do protótipo ----------
$('#menu').innerHTML = '<div class="tit">Nucleus</div>' + [['casa', 'Início'], ['cal', 'Agenda'], ['chef', 'Receitas', 1], ['cesta', 'Casa'], ['dinh', 'Finanças']].map(([ic, n, on]) => `<button ${on ? 'aria-current="page"' : ''}>${i(ic)}<span>${n}</span></button>`).join('')
$('#nav').innerHTML = [['casa', 'Início'], ['cal', 'Agenda'], ['mais', 'Criar'], ['dinh', 'Finanças'], ['lista', 'Tudo', 1]].map(([ic, n, on]) => `<button ${on ? 'aria-current="page"' : ''}>${i(ic)}${n}</button>`).join('')
const aplicar = () => { document.body.className = pref.ap === 'cel' ? 'celular' : ''; app.dataset.pal = pref.pal; if (pref.tema) document.documentElement.dataset.theme = pref.tema
  const escuro = pref.tema ? pref.tema === 'dark' : document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches
  for (const b of document.querySelectorAll('.proto button')) b.setAttribute('aria-pressed', b.dataset.v === { ...pref, tema: escuro ? 'dark' : 'light', dia: HOJE }[b.dataset.p])
  try { localStorage.setItem('proto-receitas', JSON.stringify(pref)) } catch {} }
document.querySelector('.proto').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const { p, v } = b.dataset
  if (p === 'dia') { HOJE = v; S.ini = seg(v); S.mes = v.slice(0, 7); S.selMes = v; S.pn = null; S.pega = null; S.tela = 'cardapio' } else pref[p] = v
  aplicar(); tudo(); if (p === 'dia') pag.scrollTop = 0 })
aplicar(); tudo()
}
