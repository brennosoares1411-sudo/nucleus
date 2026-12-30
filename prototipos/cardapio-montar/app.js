{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const I = { x: 'M6 6l12 12M18 6 6 18', copia: 'M9 9h11v11H9zM5 15H4V4h11v1', mais: 'M12 5v14M5 12h14', volta: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', repete: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3', livro: 'M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM4 19a2 2 0 0 1 2-2h14', brilho: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', cesta: 'M4 9h16l-2 11H6zM8 9l4-6 4 6', troca: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' }
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`
// [id, nome, minutos, cor, grupos, desenho]
const R = [['frango', 'Frango assado com legumes', 50, '#e8622c', 'fav'], ['estrog', 'Strogonoff de carne', 30, '#d9742b', 'fav'], ['sopa', 'Sopa de abóbora', 35, '#e98a15', ''], ['omelete', 'Omelete de queijo e tomate', 10, '#b9811a', 'casa cafe'], ['lasanha', 'Lasanha à bolonhesa', 90, '#c8321f', 'fav'], ['macarrao', 'Macarrão à bolonhesa', 30, '#d4452a', 'casa'], ['moqueca', 'Moqueca de peixe', 45, '#d8691b', 'testar'], ['salada', 'Salada de grão-de-bico', 15, '#4c8a37', 'testar casa'], ['carne', 'Carne de panela', 80, '#8a4326', 'fav'], ['granola', 'Iogurte com granola', 5, '#9a6fa8', 'casa cafe fav'], ['panqueca', 'Panqueca de banana e aveia', 15, '#b97b2a', 'testar cafe'], ['paoq', 'Pão de queijo', 40, '#b98a2e', 'cafe'], ['bolo', 'Bolo de cenoura', 60, '#cf6f1e', 'cafe'], ['abobora', 'Abóbora assada', 40, '#df7a17', 'casa']].map(([id, n, min, c, g]) => ({ id, n, min, c, g: g.split(' ') }))
const M = { id: 'marmita', n: 'Marmita: arroz, frango e brócolis', c: '#5d6b78', g: [], total: 5 }
const T = [['cafe', 'Café da manhã', 'Café'], ['manha', 'Lanche da manhã', 'Manhã'], ['almoco', 'Almoço', 'Almoço'], ['tarde', 'Lanche da tarde', 'Tarde'], ['jantar', 'Jantar', 'Jantar']], tn = t => T.find(x => x[0] === t)[1], grande = t => t === 'almoco' || t === 'jantar'
const D = [['Seg', 28, 'segunda'], ['Ter', 29, 'terça'], ['Qua', 30, 'quarta'], ['Qui', 31, 'quinta'], ['Sex', 1, 'sexta'], ['Sáb', 2, 'sábado'], ['Dom', 3, 'domingo']], HOJE = 2
const FIL = [['', 'Todas'], ['testar', 'Quero testar'], ['fav', 'Favoritas'], ['casa', 'Tenho em casa'], ['cafe', 'Café e lanche']]
// Receitas de exemplo no papel das que viriam do TudoGostoso: [nome, min, kcal, proteína, quando serve, porquê]
const NOVAS = [['Frango cremoso de panela de pressão', 35, 410, 38, 'prato fit', 'Muita proteína e pouca louça'], ['Escondidinho de batata-doce', 50, 390, 30, 'prato fit', 'Rende marmita para dois dias'], ['Peixe na airfryer com limão', 20, 280, 34, 'prato fit rapida', 'Leve e pronto em 20 min'], ['Arroz de forno com frango', 45, 480, 27, 'prato casa', 'Usa o frango e o queijo que você tem'], ['Yakisoba caseiro', 30, 430, 24, 'prato rapida casa', 'Aproveita os legumes da geladeira'], ['Salada morna de lentilha', 25, 260, 15, 'junto fit casa', 'Acompanha sem pesar'], ['Farofa de cenoura', 15, 190, 4, 'junto rapida casa', 'Crocante, vai bem com carne'], ['Purê de mandioquinha', 25, 180, 3, 'junto', 'Combina com prato de molho'], ['Vinagrete de feijão-fradinho', 15, 170, 8, 'junto rapida fit', 'Refresca e tem proteína'], ['Crepioca com queijo', 10, 260, 18, 'cafe rapida fit', 'Proteína logo cedo'], ['Bolo de caneca de banana', 5, 240, 9, 'cafe rapida casa', 'Usa a banana madura'], ['Mingau de aveia com maçã', 10, 230, 10, 'cafe casa fit', 'Tem tudo em casa'], ['Muffin de ovo e legumes', 25, 190, 15, 'cafe fit', 'Dá para fazer e congelar']].map(([n, min, kcal, prot, g, pq]) => ({ id: n, n, min, kcal, prot, pq, c: '#2e7d3a', g: g.split(' ') }))
const JEITOS = [['', 'Surpreenda'], ['casa', 'Com o que tenho'], ['rapida', 'Até 20 min'], ['fit', 'Fit'], ['junto', 'Para acompanhar']]
const FIT = ['salada', 'abobora', 'omelete', 'granola', 'frango', 'moqueca', 'panqueca'], JUNTO = ['salada', 'abobora']
const prato = k => k === M.id ? M : R.find(r => r.id === k) ?? NOVAS.find(r => r.id === k) ?? { id: k, n: k, c: '#7a655d', g: [] }
let nid = 1
const S_CURTO = { cafe: 'Café', manha: 'Lanche manhã', almoco: 'Almoço', tarde: 'Lanche tarde', jantar: 'Jantar' }
const it = (d, t, k) => ({ id: nid++, d, t, k })
const S = { itens: [it(0, 'cafe', 'granola'), it(0, 'almoco', 'macarrao'), it(0, 'jantar', 'sopa'), it(1, 'cafe', 'granola'), it(1, 'almoco', 'marmita'), it(1, 'jantar', 'omelete'), it(2, 'cafe', 'granola'), it(2, 'almoco', 'marmita'), it(2, 'jantar', 'carne'), it(2, 'jantar', 'Arroz'), it(2, 'jantar', 'Salada verde'), it(3, 'almoco', 'marmita')],
  mao: null, alvo: null, pop: null, fil: '', cel: false, ia: null, painel: true, baixa: false, ref: 'almoco', hist: [] }
const ANTES = [['cafe', 'paoq'], ['tarde', 'Fruta'], ['jantar', 'sopa'], ['almoco', 'estrog']]
const doDia = (d, t) => S.itens.filter(x => x.d === d && x.t === t), restam = () => M.total - S.itens.filter(x => x.k === M.id).length

// ---------- Mudanças: todas passam por aqui, para o Desfazer valer sempre ----------
function mudar(f, msg) { const a = S.itens; f(); if (S.itens === a) return false; S.hist.push(a); if (msg) avisar(msg); tudo(); return true }
const por = (d, t, ks) => { const l = ks.filter(k => !doDia(d, t).some(x => x.k === k)); let r = restam(); const ok = l.filter(k => k !== M.id || r-- > 0); if (ok.length) S.itens = [...S.itens, ...ok.map(k => it(d, t, k))]; if (ok.length < l.length) avisar('As marmitas acabaram'); return ok.length }
const tirar = ids => { S.itens = S.itens.filter(x => !ids.includes(x.id)) }
let relogio
function avisar(t) { $('aviso').textContent = t; $('aviso').classList.add('v'); clearTimeout(relogio); relogio = setTimeout(() => $('aviso').classList.remove('v'), 2400) }

/** O que está na mão vai para (d, t). Tocar de novo no mesmo prato tira. */
function soltar(m, d, t, arrastou) {
  if (d < HOJE) return avisar('Esse dia já passou')
  if (m.tipo === 'dia') return mudar(() => { if (m.d !== d) for (const [x] of T) por(d, x, doDia(m.d, x).map(i => i.k)) }, `${D[m.d][2]} copiada para ${D[d][2]}`)
  const ja = doDia(d, t).filter(x => m.ks.includes(x.k))
  if (ja.length === m.ks.length) return arrastou ? avisar('Já está aqui') : mudar(() => tirar(ja.map(x => x.id)))
  mudar(() => por(d, t, m.ks), arrastou ? `Copiado para ${tn(t).toLowerCase()} de ${D[d][2]}` : '')
}
function escolher(k) {
  const a = S.alvo
  if (a) {
    // Espaço escolhido primeiro: ele fica aberto, e cada toque junta (ou tira) um prato.
    const ja = doDia(a.d, a.t).find(x => x.k === k)
    if (a.troca) { mudar(() => { tirar([a.troca]); por(a.d, a.t, [k]) }, `Trocado por ${prato(k).n}`); S.alvo = S.ia = null }
    else mudar(() => ja ? tirar([ja.id]) : por(a.d, a.t, [k]))
  } else S.mao = S.mao?.ks?.[0] === k && S.mao.ks.length === 1 ? null : { tipo: 'r', ks: [k] }
  tudo()
}

// ---------- Desenho ----------
const foto = k => { const p = prato(k), s = PRATOS[k === M.id ? 'frango' : k]; return s ? `<img class="ft" src="${s}" alt="" draggable="false">` : `<span class="ft" style="--c:${p.c}">${esc(p.n[0])}</span>` }
const vivo = (d, t) => S.alvo?.d === d && S.alvo.t === t
const chip = (x, g) => `<div class="ch${g ? ' g' : ''}${S.pop?.id === x.id || S.mao?.ks?.includes(x.k) ? ' on' : ''}" data-arr="i:${x.id}"><button data-a="prato" data-id="${x.id}">${foto(x.k)}<span>${esc(x.k === M.id ? 'Marmita de frango' : prato(x.k).n)}</span></button><button class="x" data-a="tirar" data-id="${x.id}" aria-label="Tirar ${esc(prato(x.k).n)}">${ic('x')}</button></div>`
const slot = (d, t) => { const l = doDia(d, t), g = grande(t) && !S.cel; return `<div class="sl${grande(t) ? ' m' : ''}${d < HOJE ? ' foi' : d === HOJE ? ' hj' : ''}${vivo(d, t) ? ' alvo' : ''}" data-sl="${d}:${t}">${l.map((x, i) => chip(x, g && !i)).join('')}${l.length && d >= HOJE ? `<div class="pe"><button class="tudo" data-a="vazio" data-d="${d}" data-t="${t}" aria-label="Juntar outro prato: ${tn(t).toLowerCase()} de ${D[d][2]}">${ic('mais')}${S.cel ? '' : 'Juntar'}</button>` : '<div>'}${l.length > 1 && !S.mao ? `<button class="tudo" data-a="grupo" data-d="${d}" data-t="${t}" data-arr="g:${d}:${t}" title="Copiar os ${l.length} pratos" aria-label="Copiar os ${l.length} pratos">${ic('copia')}${S.cel ? '' : `Os ${l.length}`}</button>` : ''}</div>${!l.length ? `<button class="vz" data-a="vazio" data-d="${d}" data-t="${t}" aria-label="${tn(t)} de ${D[d][2]}: escolher">${ic('mais')}${S.cel ? (vivo(d, t) ? 'Escolha abaixo' : 'Escolher') : ''}</button>` : ''}</div>` }
const cabDia = d => S.cel ? `<button class="dh${d === HOJE ? ' hj' : ''}" data-a="dia" data-d="${d}" data-arr="d:${d}" aria-label="Copiar ${D[d][2]} inteira"><b>${D[d][0]}</b>${D[d][1]}</button>`
  : `<div class="dh${d === HOJE ? ' hj' : ''}" data-dia="${d}" data-arr="d:${d}"><b>${D[d][0]}</b>${D[d][1]}<button class="ic" data-a="dia" data-d="${d}" title="Copiar o dia inteiro" aria-label="Copiar ${D[d][2]} inteira">${ic('copia')}</button></div>`
const podeTodos = () => S.mao && S.mao.tipo !== 'dia'
function semana() {
  const s = $('sem'), y = s.scrollTop, x = s.scrollLeft
  s.innerHTML = S.cel ? `<div class="ref">${T.map(([t, , c]) => `<button data-a="ref" data-t="${t}" aria-pressed="${S.ref === t}">${c}</button>`).join('')}</div>${podeTodos() ? `<button class="bt pri todos" data-a="todos" data-t="${S.ref}">Pôr nos dias vazios</button>` : ''}${D.map((_, d) => `<div class="ln">${cabDia(d)}${slot(d, S.ref)}</div>`).join('')}`
    : `<div class="gr"><span class="rt" style="z-index:4;top:0"></span>${D.map((_, d) => cabDia(d)).join('')}${T.map(([t, n]) => `<div class="rt${podeTodos() ? ' toda' : ''}">${podeTodos() ? `<button data-a="todos" data-t="${t}" title="Pôr em todos os dias vazios" aria-label="${n}: pôr em todos os dias vazios">${S_CURTO[t]}<small>+ vazios</small></button>` : n}</div>${D.map((_, d) => slot(d, t)).join('')}`).join('')}</div>`
  s.scrollTop = y; s.scrollLeft = x
}
function lista() {
  const q = $('busca').value.trim(), n = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), l = R.filter(r => (!S.fil || r.g.includes(S.fil)) && n(r.n).includes(n(q)))
  const op = (k, sub) => `<button class="op${S.mao?.ks?.includes(k) || S.alvo && doDia(S.alvo.d, S.alvo.t).some(x => x.k === k) ? ' on' : ''}" data-a="op" data-k="${esc(k)}" data-arr="r:${esc(k)}">${foto(k)}<span>${esc(prato(k).n)}<small>${sub}</small></span></button>`
  const a = S.alvo, la = a ? doDia(a.d, a.t) : [], temProx = a && !a.troca && D.some((_, d) => d > a.d && !doDia(d, a.t).length)
  $('guia').innerHTML = a ? `<b>${a.troca ? 'Trocar no' : ''} ${tn(a.t)} de ${D[a.d][2]}</b><small>${a.troca ? 'Escolha o novo prato' : la.length ? 'Toque em mais pratos para juntar' : 'Toque em um ou mais pratos'}</small>${!a.troca && la.length ? `<div class="ja">${la.map(x => `<button data-a="tirar" data-id="${x.id}" aria-label="Tirar ${esc(prato(x.k).n)}">${esc(x.k === M.id ? 'Marmita' : prato(x.k).n)}${ic('x')}</button>`).join('')}</div>` : ''}<div class="passo">${temProx ? `<button class="bt" data-a="proximo">Próximo dia vazio</button>` : ''}<button class="bt pri" data-a="feito">Pronto</button></div>${S.ia ? '' : `<button class="bt ia" data-a="ia">${ic('brilho')}Sugestões da IA</button>`}` : S.cel ? 'Toque num prato e depois nos dias, ou segure e arraste' : 'Toque num prato e depois nos dias, ou arraste para a semana'
  $('gaveta').classList.toggle('alta', Boolean(a)); $('gaveta').classList.toggle('comia', Boolean(S.ia && a))
  if (S.ia && a) return sugestoes(a, op)
  $('fil').innerHTML = FIL.map(([f, t]) => `<button data-a="fil" data-f="${f}" aria-pressed="${S.fil === f}">${t}</button>`).join('')
  $('ops').innerHTML = (!q && !S.fil && restam() > 0 ? op(M.id, `Restam ${restam()}, vence sexta`) : '') + l.map(r => op(r.id, `${r.min} min${r.g.includes('casa') ? ', tem tudo em casa' : ''}`)).join('') + (q && !l.some(r => n(r.n) === n(q)) ? op(q, 'Usar só o nome, sem receita') : '')
  $('gaveta').classList.toggle('baixa', S.baixa && !S.alvo)
}
/** Só aparece quando pedida, e só para o espaço aberto. No app, quem escolhe é o Gemini, entre receitas reais. */
function sugestoes(a, op) {
  const { jeito, n, lendo } = S.ia, cafe = !grande(a.t), jeitos = cafe ? JEITOS.slice(0, 4) : JEITOS
  $('fil').innerHTML = jeitos.map(([j, t]) => `<button data-a="jeito" data-j="${j}" aria-pressed="${jeito === j}">${t}</button>`).join('')
  if (lendo) { $('ops').innerHTML = `<p class="gr-t">Pensando no ${tn(a.t).toLowerCase()} de ${D[a.d][2]}…</p>${'<div class="op fan"></div>'.repeat(5)}`; return }
  const roda = (l, q) => l.length <= q ? l : Array.from({ length: q }, (_, i) => l[(i + n * q) % l.length])
  const minhas = roda(R.filter(r => !r.nova && r.g.includes('cafe') === cafe && (!jeito || (jeito === 'casa' ? r.g.includes('casa') : jeito === 'rapida' ? r.min <= 20 : jeito === 'fit' ? FIT.includes(r.id) : JUNTO.includes(r.id)))), 3)
  const novas = roda(NOVAS.filter(r => r.g.includes(cafe ? 'cafe' : jeito === 'junto' ? 'junto' : 'prato') && (!jeito || r.g.includes(jeito))), 3)
  const pq = r => r.g.includes('casa') ? 'Tem tudo em casa' : r.g.includes('testar') ? 'Está em Quero testar' : r.g.includes('fav') ? 'Uma das suas favoritas' : 'Faz tempo que não aparece'
  $('ops').innerHTML = `${minhas.length ? `<p class="gr-t">Do seu caderno</p>${minhas.map(r => op(r.id, `${pq(r)}, ${r.min} min`)).join('')}` : ''}${novas.length ? `<p class="gr-t">Novas, do TudoGostoso</p>${novas.map(r => op(r.id, `${r.pq}. ≈ ${r.kcal} kcal, ${r.prot} g prot.`)).join('')}` : ''}<div class="passo"><button class="bt" data-a="outras">${ic('repete')}Outras</button><button class="bt" data-a="semia">Voltar à lista</button></div>`
}
let pensa
const pensar = m => { S.ia = { jeito: '', n: 0, ...S.ia, ...m, lendo: true }; tudo(); $('ops').scrollTop = 0; clearTimeout(pensa); pensa = setTimeout(() => { if (S.ia) { S.ia.lendo = false; lista() } }, 700) }
function barra() {
  $('ferr').innerHTML = `<h1>28 dez a 3 jan</h1><button class="bt" data-a="desfazer" ${S.hist.length ? '' : 'disabled'} aria-label="Desfazer">${ic('volta')}${S.cel ? '' : 'Desfazer'}</button>${S.cel ? '' : `<button class="bt" data-a="painel" aria-pressed="${S.painel}">${ic('livro')}${S.painel ? 'Esconder receitas' : 'Montar semana'}</button>`}<button class="bt" data-a="repetir">${ic('repete')}Repetir a passada</button><button class="bt" data-a="sugerir">${ic('brilho')}Completar com IA</button><button class="bt" data-a="compras">${ic('cesta')}Compras</button>`
}
function mao() {
  const m = S.mao; $('app').classList.toggle('maos', Boolean(m)); $('mao').hidden = !m; if (!m) return
  const nome = m.tipo === 'dia' ? `${D[m.d][2][0].toUpperCase() + D[m.d][2].slice(1)} inteira` : m.ks.length > 1 ? `${m.ks.length} pratos` : prato(m.ks[0]).n, n = m.tipo === 'dia' ? 0 : D.filter((_, d) => d >= HOJE && T.some(([t]) => m.ks.every(k => doDia(d, t).some(x => x.k === k)))).length
  $('mao').innerHTML = `${m.tipo === 'dia' ? '' : foto(m.ks[0])}<span><b>${esc(nome)}</b><small>${m.tipo === 'dia' ? 'Toque no dia que recebe a cópia' : n ? `Em ${n} ${n > 1 ? 'dias' : 'dia'}. Toque para pôr ou tirar` : 'Toque nos dias'}</small></span><button class="bt" data-a="pronto">Pronto</button>`
}
function pop() {
  const x = S.itens.find(i => i.id === S.pop?.id); $('pop').hidden = $('veu').hidden = !x; if (!x) { S.pop = null; return }
  const p = prato(x.k), t = S.pop.t
  $('pop').innerHTML = `<h2>${foto(x.k)}<span>${esc(p.n)}<small>${tn(x.t)}, ${D[x.d][2]}${x.k === M.id ? `. Restam ${restam()}` : ''}</small></span></h2><p>Repetir em</p><div class="dias">${D.map(([n, k], d) => `<button data-a="rep" data-d="${d}" aria-pressed="${doDia(d, t).some(i => i.k === x.k)}" ${d < HOJE ? 'disabled' : ''}>${n}<small>${k}</small></button>`).join('')}</div><div class="seg">${T.map(([k, , c]) => `<button data-a="rept" data-t="${k}" aria-pressed="${t === k}">${c}</button>`).join('')}</div><div class="g2"><button class="bt" data-a="trocar">${ic('troca')}Trocar</button><button class="bt" data-a="tirar" data-id="${x.id}">${ic('lixo')}Tirar</button><button class="bt" data-a="juntar">${ic('mais')}Juntar outro prato</button><button class="bt" data-a="receita">${ic('livro')}Abrir a receita</button><button class="bt larga" data-a="sugpop">${ic('brilho')}IA: o que combina com isto</button></div>`
  if (S.cel) return
  const c = document.querySelector(`[data-arr="i:${x.id}"]`)?.getBoundingClientRect(), a = $('app').getBoundingClientRect(), e = $('pop'); if (!c) return
  const l = c.right + 8 + 330 < a.right ? c.right + 8 : c.left - 338
  e.style.left = `${Math.max(8, l - a.left)}px`; e.style.top = `${Math.max(8, Math.min(c.top - a.top, a.height - e.offsetHeight - 12))}px`
}
function tudo() { $('app').classList.toggle('semlista', !S.cel && !S.painel); barra(); semana(); lista(); mao(); pop(); if (S.cel && S.alvo) { const e = document.querySelector('.sl.alvo'), r = $('sem'); if (e) r.scrollTop += e.getBoundingClientRect().top - r.getBoundingClientRect().top - 62 } }

// ---------- Toques ----------
const A = {
  op: b => { const k = b.dataset.k, nova = NOVAS.find(r => r.id === k); if (nova && !R.includes(nova)) { nova.nova = true; nova.g = [...nova.g, 'testar']; R.push(nova); escolher(k); return avisar('Entrou no cardápio e em Quero testar') } escolher(k) },
  proximo: () => { const a = S.alvo; for (let d = a.d + 1; d < 7; d++) if (!doDia(d, a.t).length) { S.alvo = { d, t: a.t }; break } if (S.ia) return pensar({ n: S.ia.n + 1 }); tudo() },
  feito: () => { S.alvo = S.ia = null; tudo() }, ia: () => pensar({}), jeito: b => pensar({ jeito: b.dataset.j, n: 0 }), outras: () => pensar({ n: S.ia.n + 1 }), semia: () => { S.ia = null; tudo() },
  sugpop: () => { const x = S.itens.find(i => i.id === S.pop.id); S.alvo = { d: x.d, t: x.t }; S.pop = null; S.painel = true; pensar({ jeito: grande(x.t) ? 'junto' : '' }) }, fil: b => { S.fil = b.dataset.f; lista() }, ref: b => { S.ref = b.dataset.t; S.alvo = S.ia = null; tudo() },
  vazio: b => { const d = +b.dataset.d, t = b.dataset.t; if (d < HOJE) return avisar('Esse dia já passou'); S.alvo = vivo(d, t) ? null : { d, t }; S.ia = null; S.painel = true; S.baixa = false; tudo(); if (!S.cel && S.alvo) $('busca').focus({ preventScroll: true }) },
  prato: b => { const x = S.itens.find(i => i.id === +b.dataset.id); S.alvo = null; S.pop = { id: x.id, t: x.t }; tudo() },
  tirar: b => { const x = S.itens.find(i => i.id === +b.dataset.id); S.pop = null; mudar(() => tirar([x.id]), `${prato(x.k).n} saiu de ${D[x.d][2]}`) },
  grupo: b => { S.mao = { tipo: 'g', ks: doDia(+b.dataset.d, b.dataset.t).map(x => x.k) }; S.alvo = null; tudo() },
  dia: b => { const d = +b.dataset.d; if (S.mao) return soltar(S.mao, d, S.cel ? S.ref : 'almoco'); if (!S.itens.some(x => x.d === d)) return avisar('Esse dia está vazio'); S.mao = { tipo: 'dia', d }; S.alvo = null; tudo() },
  todos: b => mudar(() => { for (let d = HOJE; d < 7; d++) if (!doDia(d, b.dataset.t).length) por(d, b.dataset.t, S.mao.ks) }, `${tn(b.dataset.t)}: dias vazios preenchidos`) || avisar('Não há dia vazio'),
  rep: b => { const x = S.itens.find(i => i.id === S.pop.id), d = +b.dataset.d, t = S.pop.t, ja = doDia(d, t).find(i => i.k === x.k); if (ja === x) return avisar('Este é o próprio prato. Use Tirar'); mudar(() => ja ? tirar([ja.id]) : por(d, t, [x.k])) },
  rept: b => { S.pop.t = b.dataset.t; pop() },
  trocar: () => { const x = S.itens.find(i => i.id === S.pop.id); S.alvo = { d: x.d, t: x.t, troca: x.id }; S.pop = null; S.painel = true; S.baixa = false; tudo() },
  juntar: () => { const x = S.itens.find(i => i.id === S.pop.id); S.alvo = { d: x.d, t: x.t }; S.pop = null; S.painel = true; S.baixa = false; tudo() },
  receita: () => avisar('No app, abre a receita ao lado'), compras: () => avisar('No app, abre a lista de compras de hoje'),
  pronto: () => { S.mao = null; tudo() }, fechar: () => { S.pop = null; tudo() }, gaveta: () => { S.baixa = !S.baixa; S.alvo = null; tudo() }, painel: () => { S.painel = !S.painel; S.alvo = null; tudo() },
  desfazer: () => { if (!S.hist.length) return; S.itens = S.hist.pop(); S.pop = null; avisar('Desfeito'); tudo() },
  repetir: () => mudar(() => { for (const [t, k] of ANTES) for (let d = HOJE; d < 7; d++) if (!doDia(d, t).length) por(d, t, [k]) }, 'Espaços vazios preenchidos com a semana passada') || avisar('Não há espaço vazio'),
  sugerir: () => mudar(() => { const l = R.filter(r => !r.g.includes('cafe')); let n = 0; for (let d = HOJE; d < 7; d++) for (const t of ['almoco', 'jantar']) if (!doDia(d, t).length) por(d, t, [l[(n++ * 5 + 6) % l.length].id]) }, 'Almoços e jantares vazios completados') || avisar('Não há espaço vazio'),
}
let engole = false
$('app').addEventListener('click', e => {
  if (engole) { engole = false; return }
  const b = e.target.closest('[data-a]'), s = e.target.closest('[data-sl]')
  if (S.mao && s && b?.dataset.a !== 'tirar') { const [d, t] = s.dataset.sl.split(':'); return soltar(S.mao, +d, t) }
  if (b && !b.disabled) A[b.dataset.a](b)
})
$('busca').addEventListener('input', lista)
$('busca').addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.value.trim()) return; const k = $('ops').querySelector('.op')?.dataset.k; if (k) { e.target.value = ''; escolher(k) } })
addEventListener('keydown', e => { if (e.key === 'Escape') { S.mao = S.alvo = S.ia = S.pop = null; tudo() } else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.target.id !== 'busca') { e.preventDefault(); A.desfazer() } })

// ---------- Arrastar: mouse na hora, dedo segurando um instante; sempre copia ----------
let g = null
const doQue = v => { const [q, ...r] = v.split(':'); return q === 'r' ? { tipo: 'r', ks: [r.join(':')] } : q === 'i' ? { tipo: 'r', ks: [S.itens.find(x => x.id === +r[0]).k] } : q === 'g' ? { tipo: 'g', ks: doDia(+r[0], r[1]).map(x => x.k) } : { tipo: 'dia', d: +r[0] } }
const comecar = () => { const m = g.m = doQue(g.v); g.f = document.createElement('div'); g.f.className = 'fant'; g.f.innerHTML = m.tipo === 'dia' ? `&nbsp;${D[m.d][2]} inteira` : `${foto(m.ks[0])}${esc(m.ks.length > 1 ? `${m.ks.length} pratos` : prato(m.ks[0]).n)}`; document.body.append(g.f); navigator.vibrate?.(12); if (S.cel && g.v[0] === 'r') $('gaveta').classList.add('baixa'); mexer(g.x, g.y) }
const mexer = (x, y) => { g.f.style.left = `${x}px`; g.f.style.top = `${y}px`; const s = document.elementFromPoint(x, y)?.closest('[data-sl],.ln'), a = s?.matches('.ln') ? s.querySelector('[data-sl]') : s; if (a !== g.s) { g.s?.classList.remove('sobre'); a?.classList.add('sobre'); g.s = a }
  const r = $('sem').getBoundingClientRect(); if (x > r.left) { if (y > r.bottom - 40) $('sem').scrollTop += 10; else if (y < r.top + 40 && y > r.top) $('sem').scrollTop -= 10 } }
const largar = ok => { if (!g) return; clearTimeout(g.tm); const { m, s, f } = g; f?.remove(); s?.classList.remove('sobre'); g = null; if (!m) return; engole = true; setTimeout(() => { engole = false }, 60); if (ok && s) { const [d, t] = s.dataset.sl.split(':'); soltar(m, +d, t, true) } lista() }
$('app').addEventListener('pointerdown', e => {
  const o = e.target.closest('[data-arr]'); if (!o || e.button || S.mao || e.target.closest('.x')) return
  g = { v: o.dataset.arr, x: e.clientX, y: e.clientY, toque: e.pointerType !== 'mouse', id: e.pointerId }
  if (g.toque) g.tm = setTimeout(comecar, 260)
})
addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; if (g.m) return mexer(e.clientX, e.clientY); const longe = Math.hypot(e.clientX - g.x, e.clientY - g.y) > 7; if (!longe) return; if (g.toque) { clearTimeout(g.tm); g = null } else { g.x = e.clientX; g.y = e.clientY; comecar() } })
addEventListener('pointerup', e => { if (g && e.pointerId === g.id) largar(true) }); addEventListener('pointercancel', () => largar(false))
document.addEventListener('touchmove', e => { if (g?.m) e.preventDefault() }, { passive: false })
$('app').addEventListener('contextmenu', e => { if (e.target.closest('[data-arr]')) e.preventDefault() })

// ---------- PC ou iPhone ----------
let quer = 'pc'
const ajustar = () => { const real = innerWidth < 760; S.cel = real || quer === 'cel'; document.body.classList.toggle('cel', S.cel); document.body.classList.toggle('real', real); for (const b of document.querySelectorAll('[data-ap]')) b.setAttribute('aria-pressed', (b.dataset.ap === 'cel') === S.cel); document.querySelector('.grupo').hidden = real; S.pop = null; tudo() }
for (const b of document.querySelectorAll('[data-ap]')) b.onclick = () => { quer = b.dataset.ap; ajustar() }
let larg = innerWidth; addEventListener('resize', () => { if (innerWidth !== larg) { larg = innerWidth; ajustar() } })
ajustar()
}
