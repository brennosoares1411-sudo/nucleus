// M18 · telas comuns às três direções: casco (barra do protótipo, trilho, abas do iPhone), música aberta
// (vistas, reprodução, mãos, loop, andamento, aula), metrônomo, prática, gravações, exercícios, montar e calibrar.
// Cada direção define window.DIRECAO = { letra, nome, rolo: 'v'|'h', sala(el), repertorio(el), ... } antes.
;(() => {
  const html = document.documentElement, q = new URLSearchParams(location.search)
  html.dataset.tema = q.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro')
  if (q.has('embed')) html.classList.add('embutido')
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const aviso = t => { let e = $('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; document.body.append(e) }
    e.textContent = t; e.classList.remove('v'); void e.offsetWidth; e.classList.add('v'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('v'), 2600) }
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  const P = {
    sala: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
    lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    teclado: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 5v9M12 5v9M17 5v9M2 14h20"/>',
    metro: '<path d="M9 3h6l4 18H5z"/><path d="M12 15l5-9"/>', alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    rec: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>', fita: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.2"/><circle cx="16" cy="12" r="2.2"/><path d="M6 19l2-3h8l2 3"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', pausa: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
    loop: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
    mao: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
    spotify: '<circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.6 10 1M7.5 12.8c3-.8 5.8-.4 8.4.9M8 16c2.4-.6 4.6-.3 6.6.7"/>',
    ia: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
    girar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    voz: '<path d="M2 12h2M6 8v8M10 5v14M14 8v8M18 10v4M22 12h0"/>', fogo: '<path d="M12 2c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z"/>',
    seta: '<path d="M5 12h14M13 6l6 6-6 6"/>', estrela: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    livro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>', relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    colar: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    toque: '<path d="M9 11V5a2 2 0 0 1 4 0v6M13 9a2 2 0 0 1 4 0v3M17 11a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L4.5 15a2 2 0 0 1 3.4-2L9 14"/>',
    drive: '<path d="M8 3h8l6 11-4 7H6l-4-7z"/><path d="M8 3l6 11M16 3 10 14M2 14h20"/>',
  }
  const icone = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`
  const estrelas = (n, max = 5) => `<span class="estrelas" aria-label="${n} de ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`

  // ---------- estado de prática (minutos de hoje contam de verdade) ----------
  const PR = { hoje: 0, meta: 10, bom: 25, seq: 6, ouvintes: new Set() }
  setInterval(() => { if (TK.som.estado.tocando || AULA.ativa) { PR.hoje += 1; PR.ouvintes.forEach(f => f()) } }, 1000)
  const minHoje = () => Math.floor(PR.hoje / 60)
  function chipPratica() {
    const s = PR.hoje, pct = Math.min(1, s / (PR.meta * 60))
    return `<span class="chip-pr${s >= PR.meta * 60 ? ' ok' : ''}" title="Prática de hoje"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="t"/><circle cx="18" cy="18" r="15" class="v" style="stroke-dasharray:${pct * 94.2} 94.2"/></svg><b class="num">${mmss(s)}</b><small>meta ${PR.meta} min</small></span>`
  }

  // ================= MÚSICA ABERTA =================
  const O = { modo: 'acordes', vista: 'cifra', nivel: 2, arpejo: false, comAcordes: true, facil: false, transp: 0, tempo: 0.8, contagem: true, metronomo: false, loop: 't2', ab: null, subir: false, vol: { e: 0.8, d: 1 }, mudo: { e: false, d: false }, nomes: true, todas: false, aula: 'seguir' }
  const AULA = { ativa: false, passos: [], i: 0, acertos: 0, erros: 0, raf: 0, ouvindo: false }
  let M = TK.brilha, vis = {}, tocando = false

  const trecho = () => O.ab ? { ini: O.ab[0], fim: O.ab[1], nome: 'A–B' } : M.trechos.find(t => t.id === O.loop) || { ini: 0, fim: M.total, nome: 'Música inteira' }
  const evAtual = () => TK.som.eventos(M, O)

  function telaMusica(el) {
    const D = window.DIRECAO
    el.innerHTML = `
      <div class="mu ${D.rolo === 'h' ? 'rolo-h' : 'rolo-v'}">
        <header class="mu-topo">
          <button class="voltar" data-ir="repertorio" aria-label="Voltar">←</button>
          <div class="mu-tit"><span class="rot">${esc(M.artista)} · ${TK.tomPT(M.tom)} · ${M.bpm} bpm</span><h1 class="titulo">${esc(M.titulo)}</h1></div>
          <div class="mu-acoes">
            <span class="estado-chip" style="--ec:${TK.COR_ESTADO[M.estado]}">${TK.ESTADOS[M.estado]}</span>
            <span data-pr>${chipPratica()}</span>
            <button class="btn s peq" data-ir="montar">${icone('colar')}Montar</button>
            <button class="btn s peq" data-karaoke>${icone('spotify')}Tocar com a original</button>
          </div>
        </header>
        <div class="mu-modo">
          <div class="modo-grande" role="tablist">
            <button data-modo="acordes" class="${O.modo === 'acordes' ? 'on' : ''}"><b>Só acordes</b><small>você canta a melodia</small></button>
            <button data-modo="melodia" class="${O.modo === 'melodia' ? 'on' : ''}"><b>Acordes + melodia</b><small>a melodia toca também</small></button>
          </div>
          <div class="seg vistas">${[['cifra', 'Cifra'], ['rolo', 'Rolo'], ['partitura', 'Partitura']].map(([v, n]) => `<button data-vista="${v}" class="${O.vista === v ? 'on' : ''}">${n}</button>`).join('')}</div>
        </div>
        <div class="palco">
          <div class="vista-area">
            <div class="v-cifra cifra-folha" ${O.vista !== 'cifra' ? 'hidden' : ''}></div>
            <canvas class="v-rolo" ${O.vista !== 'rolo' ? 'hidden' : ''}></canvas>
            <div class="v-part" ${O.vista !== 'partitura' ? 'hidden' : ''}><div class="part-ops lin"><label class="chk"><input type="checkbox" data-nomes ${O.nomes ? 'checked' : ''}> nome das notas embaixo</label><span class="suave peq">Só a melodia na clave de sol, com a cifra em cima. Duas pautas vêm depois.</span></div><div class="part-svg"></div></div>
            <div class="contagem" hidden></div>
            <div class="aula-camada" hidden></div>
            <button class="tk-61 chip" data-todas>${O.todas ? 'Janela do trecho' : 'Ver as 61 teclas'}</button>
          </div>
          <div class="teclado-area"><div class="tk"></div></div>
        </div>
        <div class="transporte">
          <button class="play" data-play aria-label="Tocar">${icone('play')}</button>
          <div class="tr-bloco"><span class="rot">Andamento</span><div class="lin"><input type="range" min="40" max="100" step="5" value="${O.tempo * 100}" data-tempo><b class="num" data-tempo-v>${Math.round(O.tempo * 100)}%</b><span class="suave peq num" data-bpm>${Math.round(M.bpm * O.tempo)} bpm</span></div></div>
          <div class="tr-bloco"><span class="rot">${icone('loop')} Loop</span><div class="lin loops">${M.trechos.map(t => `<button class="chip ${O.loop === t.id && !O.ab ? 'on' : ''}" data-loop="${t.id}">${t.nome} ${estrelas(t.nota)}</button>`).join('')}<button class="chip ${O.loop === 'tudo' && !O.ab ? 'on' : ''}" data-loop="tudo">Inteira</button><button class="chip ${O.ab ? 'on' : ''}" data-ab>${O.ab ? `A–B ${O.ab[0] / 4 + 1}–${O.ab[1] / 4}` : 'A–B'}</button></div></div>
          <div class="tr-bloco subir"><label class="chk"><input type="checkbox" data-subir ${O.subir ? 'checked' : ''}> Subir aos poucos</label><button class="btn peq cor" data-limpa ${O.subir ? '' : 'hidden'}>${icone('check')}Volta limpa · +5%</button></div>
          <div class="tr-bloco"><label class="chk"><input type="checkbox" data-contagem ${O.contagem ? 'checked' : ''}> Contagem</label><label class="chk"><input type="checkbox" data-metro ${O.metronomo ? 'checked' : ''}> Metrônomo</label></div>
        </div>
        <div class="ajustes">
          <section class="aj"><h3>${icone('mao')} Mãos</h3><div class="aj-maos"></div>
            <div class="vols"><label>Esquerda <input type="range" min="0" max="1" step="0.05" value="${O.vol.e}" data-vol="e"></label><button class="chip ${O.mudo.e ? 'on' : ''}" data-mudo="e">${O.mudo.e ? 'muda' : 'mudo'}</button>
            <label>Direita <input type="range" min="0" max="1" step="0.05" value="${O.vol.d}" data-vol="d"></label><button class="chip ${O.mudo.d ? 'on' : ''}" data-mudo="d">${O.mudo.d ? 'muda' : 'mudo'}</button></div>
            <p class="suave peq">"Mudo" na mão que você está tocando: o Nucleus toca só a outra.</p></section>
          <section class="aj"><h3>Tom e versão</h3>
            <div class="lin"><button class="btn s peq" data-transp="-1">${icone('menos')}</button><b class="num tom-v">${TK.tomPT(TK.transporTom(M.tom, O.transp))}${O.transp ? ` <small class="suave">(${O.transp > 0 ? '+' : ''}${O.transp})</small>` : ''}</b><button class="btn s peq" data-transp="1">${icone('mais')}</button><button class="btn s peq" data-tomfacil>${icone('voz')}Tom da minha voz</button></div>
            <div class="lin" style="margin-top:8px"><div class="seg">${[[false, 'Original'], [true, 'Fácil']].map(([v, n]) => `<button data-facil="${v}" class="${O.facil === v ? 'on' : ''}">${n}</button>`).join('')}</div><span class="suave peq">${O.facil ? 'C7M → C, G7sus4 → G: tríades, sem baixo trocado.' : 'Como está na cifra.'}</span></div></section>
          <section class="aj"><h3>${icone('alvo')} Modo aula</h3>
            <div class="seg aula-seg">${[['seguir', 'Seguir o andamento'], ['esperar', 'Esperar e confirmar'], ['mic', 'Microfone']].map(([v, n]) => `<button data-aula="${v}" class="${O.aula === v ? 'on' : ''}">${n}</button>`).join('')}</div>
            <p class="suave peq aula-exp"></p><button class="btn cor" data-aula-ir>${icone('alvo')}Começar a aula</button></section>
        </div>
      </div>`
    if (D.minimo) {
      const aj = $('.ajustes', el), ac = $('.mu-acoes', el)
      aj.hidden = true
      aj.insertAdjacentHTML('afterbegin', `<section class="aj aj-tocar"><h3>Tocar</h3><div class="aj-lin"></div><div class="lin" style="margin-top:10px"><button class="btn s peq" data-ir="montar">${icone('colar')}Editar acordes</button><button class="btn s peq" data-karaoke>${icone('spotify')}Com a original</button></div></section>`)
      const lin = $('.aj-tocar .aj-lin', aj)
      el.querySelectorAll('.transporte .subir, .transporte .tr-bloco:last-child').forEach(x => lin.append(x))
      lin.append($('.tk-61', el))
      ac.innerHTML = `<span data-pr>${chipPratica()}</span><button class="btn s peq" data-gaveta aria-expanded="false">${icone('mais')}Ajustes</button>`
    }
    montarMaos(el); explicarAula(el)
    vis.tk = TK.vistas.teclado($('.tk', el), { vertical: D.rolo === 'h' && O.vista === 'rolo' })
    vis.rolo = TK.vistas.rolo($('.v-rolo', el), { dir: D.rolo, batidas: D.rolo === 'h' ? 10 : 7 })
    refazerVistas(el)
    loopVisual(el)
  }
  function montarMaos(el) {
    $('.aj-maos', el).innerHTML = O.modo === 'acordes'
      ? `<div class="niveis">${[[1, 'Nível 1', 'acorde na direita'], [2, 'Nível 2', 'baixo na esquerda + acorde'], [3, 'Nível 3', 'acorde no ritmo']].map(([n, t, d]) => `<button data-nivel="${n}" class="${O.nivel === n && !O.arpejo ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}<button data-arpejo class="${O.arpejo ? 'on' : ''}"><b>Arpejo</b><small>notas uma a uma</small></button></div>`
      : `<div class="niveis">${[[false, 'Só a melodia', 'mão direita'], [true, 'Melodia + acordes', 'direita e esquerda']].map(([v, t, d]) => `<button data-com="${v}" class="${O.comAcordes === v ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>`
  }
  function explicarAula(el) {
    const t = { seguir: 'O Nucleus toca no andamento e você acompanha, com o loop e o andamento mais lento.', esperar: 'Ele mostra o próximo acorde ou nota e espera. Toque em qualquer lugar da tela para avançar.', mic: 'Ele ouve pelo microfone e avança quando você acerta. Melodia nota a nota; acordes como experimental. O Nucleus fica mudo enquanto ouve.' }
    $('.aula-exp', el).textContent = t[O.aula]
  }
  function refazerVistas(el) {
    const ev = evAtual(), t = trecho()
    const [lo, hi] = O.todas ? [36, 96] : TK.vistas.janela(ev, t.ini, t.fim)
    const vertTk = window.DIRECAO.rolo === 'h' && O.vista === 'rolo'
    el.querySelector('.palco').classList.toggle('tk-em-pe', vertTk)
    if (vis.tk.vertical !== vertTk) { vis.tk.vertical = vertTk }
    vis.tk.faixa(lo, hi)
    Object.assign(vis.rolo, { ev, m: M, lo, hi, ini: t.ini, fim: t.fim, o: O })
    vis.cifra = TK.vistas.cifra($('.v-cifra', el), M, O)
    if (O.vista === 'partitura') vis.part = TK.vistas.partitura($('.part-svg', el), M, O, O.nomes)
    else vis.part = null
    vis.ev = ev
  }
  function loopVisual(el) {
    cancelAnimationFrame(vis.raf)
    const passo = () => {
      if (!el.isConnected || !$('.v-rolo', el)) return
      const p = AULA.ativa ? AULA.pos : TK.som.posicao()
      const cont = TK.som.contagemEm(), cEl = $('.contagem', el)
      cEl.hidden = !cont; if (cont) cEl.textContent = cont
      const mapa = TK.vistas.acesas(vis.ev, p != null && p >= 0 ? p : null)
      vis.tk.marcar(mapa, AULA.ativa ? AULA.alvos : null)
      if (O.vista === 'rolo') vis.rolo.desenhar(p != null ? Math.max(p, trecho().ini - 1) : trecho().ini)
      vis.cifra?.marcar(p)
      vis.part?.marcar(p)
      vis.raf = requestAnimationFrame(passo)
    }
    passo()
  }
  async function play(el) {
    if (tocando) { parar(el); return }
    const t = trecho()
    try {
      await TK.som.tocar(M, { ...O, ini: t.ini, fim: t.fim, loop: true, aoVolta: () => voltou(el) })
      tocando = true; $('[data-play]', el).innerHTML = icone('pausa'); $('[data-play]', el).classList.add('on')
    } catch (e) { aviso('Não deu para tocar: ' + e.message) }
  }
  function parar(el) { TK.som.parar(); tocando = false; const b = el && $('[data-play]', el); if (b) { b.innerHTML = icone('play'); b.classList.remove('on') } }
  function voltou(el) {
    const t = M.trechos.find(x => x.id === O.loop)
    if (t) t.melhor = Math.max(t.melhor || 0, Math.round(O.tempo * 100))
  }
  async function reiniciarSeTocando(el) { if (tocando) { parar(el); await play(el) } }

  // ---------- aula: esperar e confirmar / microfone ----------
  function passosAula() {
    const t = trecho(), ev = evAtual().filter(e => e.b >= t.ini && e.b < t.fim)
    const grupos = new Map()
    for (const e of ev) {
      if (O.modo === 'melodia' ? e.tipo !== 'melodia' : e.tipo === 'baixo' || e.fraco) continue
      if (O.arpejo && O.modo === 'acordes') continue
      const k = e.b; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(e)
    }
    if (O.modo === 'acordes' && O.arpejo) for (const c of M.acordes.filter(c => c.b >= t.ini && c.b < t.fim)) grupos.set(c.b, ev.filter(e => e.b >= c.b && e.b < c.b + 1))
    return [...grupos.entries()].sort((a, b) => a[0] - b[0]).map(([b, es]) => ({ b, notas: es.map(e => e.n), ac: es[0].ac, tipo: es[0].tipo }))
  }
  function comecarAula(el) {
    if (O.aula === 'seguir') { if (!tocando) play(el); aviso('Toque junto. Ligue "subir aos poucos" para acelerar a cada volta limpa.'); return }
    parar(el)
    Object.assign(AULA, { ativa: true, passos: passosAula(), i: 0, acertos: 0, erros: 0, t0: Date.now() })
    const cam = $('.aula-camada', el); cam.hidden = false
    mostrarPasso(el)
    if (O.aula === 'mic') ouvirAula(el)
  }
  function mostrarPasso(el) {
    const cam = $('.aula-camada', el), p = AULA.passos[AULA.i]
    if (!p) { terminarAula(el); return }
    AULA.pos = p.b + 0.01; AULA.alvos = p.notas
    const nomes = p.notas.map(TK.notaPT).join(' · ')
    cam.innerHTML = `<div class="aula-cartao"><span class="rot">${O.aula === 'mic' ? 'Ouvindo…' : 'Toque e confirme'} · ${AULA.i + 1} de ${AULA.passos.length}</span>
      <b class="aula-alvo">${p.tipo === 'melodia' ? TK.notaPT(p.notas[0]) : esc(p.ac || '')}</b><span class="suave">${nomes}</span>
      ${O.aula === 'mic' ? `<div class="medidor-mic"><i></i></div><span class="ouvido suave peq">—</span>` : '<span class="toque-dica">toque em qualquer lugar para avançar</span>'}
      <div class="lin"><button class="btn s peq" data-aula-volta>← voltar</button><button class="btn s peq" data-aula-sair>Sair</button></div></div>`
  }
  function avancarAula(el, acertou = true) {
    if (!AULA.ativa) return
    acertou ? AULA.acertos++ : AULA.erros++
    const p = AULA.passos[AULA.i]; if (p && O.aula === 'esperar') TK.som.notas(p.notas, 0.6)
    AULA.i++; mostrarPasso(el)
  }
  function terminarAula(el) {
    const s = Math.round((Date.now() - AULA.t0) / 1000), total = AULA.acertos + AULA.erros
    const cam = $('.aula-camada', el)
    cam.innerHTML = `<div class="aula-cartao fim"><span class="rot">Trecho completo</span><b class="aula-alvo">${trecho().nome}</b>
      <span>${total} passos em ${mmss(s)}${O.aula === 'mic' ? ` · ${AULA.acertos} de primeira` : ''}</span>
      <div class="lin">${[1, 2, 3, 4, 5].map(n => `<button class="chip" data-nota-trecho="${n}">${n} ${icone('estrela')}</button>`).join('')}</div><span class="suave peq">Como foi? A nota do trecho fica no repertório.</span>
      <div class="lin"><button class="btn cor peq" data-aula-de-novo>De novo</button><button class="btn s peq" data-aula-sair>Sair</button></div></div>`
    AULA.alvos = []; pararOuvir()
  }
  function sairAula(el) { AULA.ativa = false; AULA.alvos = []; pararOuvir(); const c = $('.aula-camada', el); if (c) { c.hidden = true; c.innerHTML = '' } }
  async function ouvirAula(el) {
    try { await TK.som.abrirMic() } catch (e) { aviso('Sem microfone: ' + e.message); O.aula = 'esperar'; mostrarPasso(el); return }
    AULA.ouvindo = true
    let firme = 0, ultimo = null
    const loop = () => {
      if (!AULA.ativa || !AULA.ouvindo) return
      const p = AULA.passos[AULA.i]; if (!p) return
      const r = TK.som.ouvirNota(), cam = $('.aula-camada', el)
      const med = cam?.querySelector('.medidor-mic i'); if (med) med.style.width = Math.min(100, (r?.rms || 0) * 900) + '%'
      let ok = false
      if (p.tipo === 'melodia') {
        if (r?.midi != null) { cam.querySelector('.ouvido').textContent = `ouvi ${TK.nomePT(r.midi)} ${r.cents > 0 ? '+' : ''}${r.cents}¢`; ok = TK.mod(r.midi) === TK.mod(p.notas[0]) }
      } else { const cr = TK.som.ouvirCroma(); ok = TK.som.acordeBate(cr, p.ac); if (cr && r?.rms > 0.02) cam.querySelector('.ouvido').textContent = ok ? 'acorde reconhecido' : 'ouvindo o acorde… (experimental)' }
      if (ok) firme++; else firme = Math.max(0, firme - 1)
      if (firme >= 6 && ultimo !== AULA.i) { ultimo = AULA.i; firme = 0; avancarAula(el, true) }
      AULA.raf = requestAnimationFrame(loop)
    }
    loop()
  }
  function pararOuvir() { AULA.ouvindo = false; cancelAnimationFrame(AULA.raf) }

  // ---------- eventos da música ----------
  function ligarMusica(el) {
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'), cam = e.target.closest('.aula-camada')
      if (cam && AULA.ativa && O.aula === 'esperar' && !b) { avancarAula(el); return }
      if (!b) return
      const d = b.dataset
      if (d.gaveta != null) { const aj = $('.ajustes', el); aj.hidden = !aj.hidden; b.setAttribute('aria-expanded', !aj.hidden); b.classList.toggle('on', !aj.hidden); if (!aj.hidden) aj.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }
      if (d.play != null) play(el)
      if (d.modo) { O.modo = d.modo; O.vista = d.modo === 'acordes' ? 'cifra' : 'rolo'; await reiniciar(el) }
      if (d.vista) { O.vista = d.vista; await reiniciar(el) }
      if (d.nivel) { O.nivel = +d.nivel; O.arpejo = false; await reiniciar(el) }
      if (d.arpejo != null) { O.arpejo = !O.arpejo; await reiniciar(el) }
      if (d.com) { O.comAcordes = d.com === 'true'; await reiniciar(el) }
      if (d.loop) { O.loop = d.loop; O.ab = null; await reiniciar(el) }
      if (d.ab != null) { marcarAB(el); return }
      if (d.limpa != null) { O.tempo = Math.min(1, +(O.tempo + 0.05).toFixed(2)); TK.som.mudarTempo(M, O.tempo); atualizarTempo(el); aviso(O.tempo >= 1 ? 'Chegou no andamento original!' : `Subiu para ${Math.round(O.tempo * 100)}%`) }
      if (d.mudo) { O.mudo[d.mudo] = !O.mudo[d.mudo]; await reiniciar(el) }
      if (d.transp) { O.transp += +d.transp; await reiniciar(el) }
      if (d.tomfacil != null) { const r = TK.tomFacil(M.melodia.map(n => n.n), TK.voz, M.tom); if (r) { O.transp = r.s; await reiniciar(el); aviso(`Na sua voz (${TK.voz.texto}): ${TK.tomPT(r.tom)}${r.oit ? ', uma oitava abaixo' : ''}`) } }
      if (d.facil) { O.facil = d.facil === 'true'; await reiniciar(el) }
      if (d.todas != null) { O.todas = !O.todas; await reiniciar(el) }
      if (d.aula) { O.aula = d.aula; $$('[data-aula]', el).forEach(x => x.classList.toggle('on', x === b)); explicarAula(el) }
      if (d.aulaIr != null) comecarAula(el)
      if (d.aulaSair != null) sairAula(el)
      if (d.aulaVolta != null) { AULA.i = Math.max(0, AULA.i - 1); mostrarPasso(el) }
      if (d.aulaDeNovo != null) { sairAula(el); comecarAula(el) }
      if (d.notaTrecho) { const t = M.trechos.find(x => x.id === O.loop); if (t) t.nota = +d.notaTrecho; aviso(`${trecho().nome}: ${d.notaTrecho} de 5`); sairAula(el); await reiniciar(el) }
      if (d.karaoke != null) aviso('No app: a faixa toca no Spotify e a cifra rola junto pela posição dela. No iPhone, com ~1 s de atraso.')
    })
    el.addEventListener('input', async e => {
      const t = e.target
      if (t.dataset.tempo != null) { O.tempo = +t.value / 100; TK.som.mudarTempo(M, O.tempo); atualizarTempo(el) }
      if (t.dataset.vol) { O.vol[t.dataset.vol] = +t.value }
    })
    el.addEventListener('change', async e => {
      const t = e.target
      if (t.dataset.vol) await reiniciarSeTocando(el)
      if (t.dataset.subir != null) { O.subir = t.checked; $('[data-limpa]', el).hidden = !O.subir }
      if (t.dataset.contagem != null) O.contagem = t.checked
      if (t.dataset.metro != null) { O.metronomo = t.checked; await reiniciarSeTocando(el) }
      if (t.dataset.nomes != null) { O.nomes = t.checked; refazerVistas(el) }
    })
  }
  function atualizarTempo(el) { $('[data-tempo-v]', el).textContent = Math.round(O.tempo * 100) + '%'; $('[data-bpm]', el).textContent = Math.round(M.bpm * O.tempo) + ' bpm'; $('[data-tempo]', el).value = O.tempo * 100 }
  let abMarca = null
  function marcarAB(el) {
    const p = TK.som.posicao()
    const b = p == null ? null : Math.floor(Math.max(0, p) / M.porCompasso) * M.porCompasso
    if (b == null) { aviso('Toque A–B durante a música: o primeiro toque marca o começo, o segundo o fim (por compasso).'); return }
    if (abMarca == null) { abMarca = b; aviso(`A no compasso ${b / 4 + 1}. Toque de novo para marcar o B.`) }
    else { const ini = Math.min(abMarca, b), fim = Math.max(abMarca, b) + M.porCompasso; O.ab = [ini, fim]; abMarca = null; reiniciar(el) }
  }
  async function reiniciar(el) {
    const estava = tocando
    parar(el); sairAula(el)
    telaMusica(el)
    if (estava) await play(el)
  }

  // ================= METRÔNOMO =================
  function telaMetronomo(el) {
    let bpm = 80, por = 4, ligado = false, toques = []
    el.innerHTML = `<div class="pagina metro-pg"><div class="faixa-cor"><h1 class="titulo">Metrônomo</h1><div class="nums"><div><b class="num" data-mb>${bpm}</b><span>bpm</span></div><div><b data-mp>${por}/4</b><span>compasso</span></div></div></div>
      <div class="metro"><div class="pendulo"><i></i></div><div class="luzes">${Array.from({ length: por }, (_, i) => `<span data-l="${i}"></span>`).join('')}</div>
      <div class="lin" style="justify-content:center"><button class="btn s" data-d="-5">−5</button><input type="range" min="40" max="200" value="${bpm}" data-r><button class="btn s" data-d="5">+5</button></div>
      <div class="lin" style="justify-content:center"><div class="seg">${[2, 3, 4, 6].map(n => `<button data-por="${n}" class="${n === por ? 'on' : ''}">${n}/4</button>`).join('')}</div><button class="btn s" data-tap>${icone('toque')}Toque no ritmo</button><button class="btn cor" data-liga>${icone('play')}Começar</button></div>
      <p class="suave peq" style="text-align:center">O metrônomo também existe dentro de cada música, junto do loop.</p></div></div>`
    const atualizar = () => { $('[data-mb]', el).textContent = bpm; $('[data-r]', el).value = bpm; $('[data-mp]', el).textContent = por + '/4'; $('.luzes', el).innerHTML = Array.from({ length: por }, (_, i) => `<span data-l="${i}"></span>`).join(''); if (TK.som.metroAtual) TK.som.metroAtual.bpm = bpm }
    const bater = j => { $$('.luzes span', el).forEach((s, i) => s.classList.toggle('on', i === j)); const p = $('.pendulo', el); p.classList.toggle('dir'); p.style.setProperty('--dur', 60 / bpm + 's'); $('.luzes', el).classList.toggle('forte', j === 0) }
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.d) { bpm = Math.max(40, Math.min(200, bpm + +b.dataset.d)); atualizar() }
      if (b.dataset.por) { por = +b.dataset.por; $$('[data-por]', el).forEach(x => x.classList.toggle('on', x === b)); atualizar(); if (ligado) TK.som.metroAtual.porCompasso = por }
      if (b.dataset.tap != null) { const t = performance.now(); toques = [...toques.filter(x => t - x < 2500), t]; if (toques.length > 1) { const ds = toques.slice(1).map((x, i) => x - toques[i]); bpm = Math.round(60000 / (ds.reduce((s, x) => s + x) / ds.length)); bpm = Math.max(40, Math.min(200, bpm)); atualizar() } }
      if (b.dataset.liga != null) {
        ligado = !ligado
        if (ligado) { TK.som.parar(); TK.som.metroAtual = await TK.som.metronomo(bpm, por, bater); b.innerHTML = icone('pausa') + 'Parar' }
        else { TK.som.pararMetronomo(); TK.som.metroAtual = null; b.innerHTML = icone('play') + 'Começar' }
      }
    })
    el.addEventListener('input', e => { if (e.target.dataset.r != null) { bpm = +e.target.value; atualizar() } })
  }

  // ================= PRÁTICA =================
  function sugestaoDia() {
    const fraco = [...TK.brilha.trechos].sort((a, b) => a.nota - b.nota)[0]
    return [
      { tipo: 'trecho', t: `${TK.brilha.titulo} · ${fraco.nome}`, d: `o trecho mais fraco (${fraco.nota} de 5, chegou a ${fraco.melhor}%)`, ir: 'musica' },
      { tipo: 'parada', t: 'Neon na Garoa', d: 'sua, do Estúdio · não toca há 6 dias', ir: 'repertorio' },
      { tipo: 'exercicio', t: 'Inversões de Dó, Fá e Sol', d: 'exercício curto · 3 min', ir: 'exercicios' },
    ]
  }
  function calendario(hist) {
    const hoje = minHoje(), dias = [...hist, hoje]
    return `<div class="cal">${dias.map((m, i) => `<i class="${m >= PR.bom ? 'bom' : m >= PR.meta ? 'ok' : m > 0 ? 'pouco' : ''}${i === dias.length - 1 ? ' hoje' : ''}" title="${m} min"></i>`).join('')}</div>`
  }
  function telaPratica(el) {
    const desenhar = () => {
      const h = minHoje(), sem = TK.hist.slice(-6).reduce((s, x) => s + x, 0) + h
      el.innerHTML = `<div class="pagina">
        <div class="faixa-cor"><h1 class="titulo">Prática</h1><div class="nums"><div><b class="num">${mmss(PR.hoje)}</b><span>hoje</span></div><div><b class="num">${PR.seq + (h >= PR.meta ? 1 : 0)}</b><span>dias seguidos</span></div><div><b class="num">${sem}</b><span>min na semana</span></div></div></div>
        <div class="pr-grade">
          <section class="cartao"><h3 class="rot">Meta de hoje</h3>
            <div class="meta-barra"><i style="width:${Math.min(100, PR.hoje / (PR.bom * 60) * 100)}%"></i><span class="m1" style="left:${PR.meta / PR.bom * 100}%">10 min · mantém a sequência</span><span class="m2">25 · dia bom</span></div>
            <p class="suave peq">O cronômetro conta sozinho enquanto a música toca ou a aula está aberta, e pausa depois de 2 minutos parado. Errou? <button class="link" data-corrigir>corrigir os minutos</button></p></section>
          <section class="cartao"><h3 class="rot">Para hoje</h3><ol class="sug">${sugestaoDia().map(s => `<li><button data-ir="${s.ir}"><b>${esc(s.t)}</b><small>${esc(s.d)}</small></button></li>`).join('')}</ol></section>
          <section class="cartao"><h3 class="rot">Últimas 5 semanas</h3>${calendario(TK.hist)}<div class="leg suave peq"><i class="pouco"></i> pouco <i class="ok"></i> meta <i class="bom"></i> dia bom</div></section>
          <section class="cartao"><h3 class="rot">Como cada trecho evolui</h3>${TK.brilha.trechos.map(t => `<div class="evo"><span>${t.nome}</span>${estrelas(t.nota)}<div class="barra"><i style="width:${t.melhor}%"></i></div><b class="num">${t.melhor}%</b></div>`).join('')}<p class="suave peq">A porcentagem é o maior andamento em que você tocou o trecho limpo.</p></section>
          <section class="cartao largo"><h3 class="rot">Registro</h3><table class="reg"><tr><th>Quando</th><th>O quê</th><th>Modo</th><th>Andamento</th><th>Min</th></tr>
            ${h ? `<tr><td>Hoje</td><td>Brilha, brilha · ${trecho().nome}</td><td>${O.aula === 'seguir' ? 'seguir' : O.aula}</td><td>${Math.round(O.tempo * 100)}%</td><td>${h}</td></tr>` : ''}
            <tr><td>Ontem</td><td>Brilha, brilha · Parte B</td><td>esperar</td><td>60%</td><td>14</td></tr><tr><td>Ontem</td><td>Inversões</td><td>exercício</td><td>—</td><td>4</td></tr>
            <tr><td>Ter</td><td>Neon na Garoa · Refrão</td><td>seguir</td><td>75%</td><td>26</td></tr><tr><td>Seg</td><td>Cecília · Verso</td><td>só acordes</td><td>70%</td><td>11</td></tr></table></section>
        </div></div>`
    }
    desenhar()
    const f = () => el.isConnected && desenhar(); PR.ouvintes.add(f)
    el.addEventListener('click', e => { if (e.target.closest('[data-corrigir]')) { const v = prompt('Minutos de hoje', minHoje()); if (v != null && !isNaN(+v)) { PR.hoje = +v * 60; desenhar() } } })
  }

  // ================= GRAVAÇÕES =================
  function telaGravacoes(el) {
    const m = TK.brilha, gs = TK.gravacoes
    let lado = 'b', pos = 0, real = null
    el.innerHTML = `<div class="pagina"><div class="faixa-cor"><h1 class="titulo">Gravações</h1><div class="nums"><div><b class="num">2</b><span>meses</span></div><div><b class="num">+16%</b><span>andamento</span></div><div><b class="num">−10</b><span>erros</span></div></div></div>
      <div class="aviso-mes">${icone('rec')}<div><b>Falta a gravação de dezembro</b><span class="suave peq">Uma por música por mês. Vai para o Google Drive, pasta "Nucleus Teclado".</span></div><button class="btn cor" data-gravar>${icone('mic')}Gravar agora</button></div>
      <section class="cartao"><div class="entre"><h3 class="rot">${esc(m.titulo)} · comparar</h3><span class="suave peq">A primeira contra a mais recente, trocando no mesmo ponto (tecla X)</span></div>
        <div class="ab"><button data-lado="a"><span class="rot">A</span><b>Outubro</b><small>${gs[0].duracao} · ${gs[0].nota}</small></button><button data-lado="b" class="on"><span class="rot">B</span><b>Novembro</b><small>${gs[1].duracao} · ${gs[1].nota}</small></button></div>
        <div class="onda"><div class="onda-p"></div><i class="cab"></i></div>
        <div class="lin"><button class="play peq" data-ouvir>${icone('play')}</button><span class="suave peq">No protótipo, "suas gravações" são simuladas: outubro mais lenta e com notas erradas, novembro mais limpa.</span></div></section>
      <section class="cartao"><h3 class="rot">Todas</h3><ul class="meses">${gs.map(g => `<li class="${g.tempo ? '' : 'falta'}"><b>${g.mes} ${g.ano}</b><span>${g.tempo ? `${g.duracao} · ${Math.round(g.tempo * 100)}% do andamento` : 'falta gravar'}</span>${g.tempo ? icone('drive') : ''}</li>`).join('')}</ul><div class="gravada"></div></section></div>`
    const ondas = $('.onda-p', el)
    ondas.innerHTML = Array.from({ length: 90 }, (_, i) => `<i style="height:${18 + Math.abs(Math.sin(i * 0.7) * 50 + Math.sin(i * 0.23) * 30)}%"></i>`).join('')
    const tocarLado = async () => { const g = lado === 'a' ? gs[0] : gs[1]; await TK.som.tocarGravacao(g, m, pos, b => { pos = b; $('.cab', el).style.left = (b / m.total * 100) + '%' }) }
    let ouvindo = false
    const trocar = async l => { lado = l; $$('[data-lado]', el).forEach(x => x.classList.toggle('on', x.dataset.lado === l)); if (ouvindo) await tocarLado() }
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.lado) trocar(b.dataset.lado)
      if (b.dataset.ouvir != null) { ouvindo = !ouvindo; b.innerHTML = icone(ouvindo ? 'pausa' : 'play'); if (ouvindo) { if (pos >= m.total - 0.5) pos = 0; await tocarLado() } else TK.som.pararGravacao() }
      if (b.dataset.gravar != null) {
        if (!real) { try { real = await TK.som.gravar(); b.innerHTML = icone('x') + 'Parar e guardar'; b.classList.add('gravando'); aviso('Gravando pelo microfone. Toque a música no teclado.') } catch (err) { aviso('Sem microfone: ' + err.message) } }
        else { const r = await TK.som.pararGravar(); real = null; b.innerHTML = icone('mic') + 'Gravar de novo'; b.classList.remove('gravando'); $('.gravada', el).innerHTML = `<p><b>Dezembro (agora)</b> · ${mmss(r.s)} · no app sobe para o Drive</p><audio controls src="${r.url}"></audio>` }
      }
    })
    addEventListener('keydown', e => { if (e.key.toLowerCase() === 'x' && el.isConnected && el.classList.contains('on')) trocar(lado === 'a' ? 'b' : 'a') })
  }

  // ================= EXERCÍCIOS =================
  function telaExercicios(el) {
    let ex = 'leitura', alvo = null, pts = 0, n = 0
    const NOTAS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77]
    const desenhar = () => {
      const e = TK.exercicios.find(x => x.id === ex)
      el.innerHTML = `<div class="pagina"><div class="faixa-cor"><h1 class="titulo">Exercícios</h1><div class="nums"><div><b class="num">4</b><span>tipos</span></div><div><b class="num">${pts}/${n}</b><span>acertos agora</span></div></div></div>
        <div class="ex-grade"><nav class="ex-lista">${TK.exercicios.map(x => `<button data-ex="${x.id}" class="${x.id === ex ? 'on' : ''}"><b>${x.nome}</b><small>${x.desc}</small></button>`).join('')}</nav>
        <section class="cartao ex-palco"><div class="ex-teoria">${icone('livro')}<p>${e.teoria}</p></div><div class="ex-area"></div><div class="tk ex-tk"></div><p class="suave peq">Usa o modo aula: no iPhone você toca no teclado de verdade e confirma com um toque (ou pelo microfone); aqui dá para tocar no teclado da tela.</p></section></div></div>`
      const area = $('.ex-area', el)
      if (ex === 'leitura') {
        alvo = NOTAS[Math.floor(Math.random() * NOTAS.length)]
        area.innerHTML = `<div class="ex-nota"></div><p class="ex-p">Que nota é essa? Toque no teclado.</p>`
        if (window.ABCJS) { const nm = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B'][alvo % 12]; const ab = (alvo >= 72 ? nm.toLowerCase() : nm); window.ABCJS.renderAbc($('.ex-nota', area), `X:1\nL:1/1\nK:C\n${ab}|`, { scale: 2.2, staffwidth: 160, paddingleft: 0 }) }
        TK.vistas.teclado($('.ex-tk', el), { lo: 60, hi: 77, aoTocar: k => { TK.som.nota(k); n++; if (k === alvo) { pts++; aviso(`Isso! ${TK.nomePT(k)}`); setTimeout(desenhar, 500) } else aviso(`Essa é ${TK.notaPT(k)}. Tente de novo.`) } })
      } else {
        const seqs = { campo: [['C', 'I'], ['F', 'IV'], ['G', 'V'], ['Am', 'vi']], inversoes: [['C', 'fundamental'], ['C/E', '1ª inversão'], ['C/G', '2ª inversão']], escalas: [] }
        if (ex === 'escalas') {
          const esc_ = [[60, 1], [62, 2], [64, 3], [65, 1], [67, 2], [69, 3], [71, 4], [72, 5]]
          area.innerHTML = `<p class="ex-p">Dó maior, mão direita. O polegar passa por baixo no Fá.</p><div class="lin">${esc_.map(([k, d]) => `<span class="ex-passo" data-k="${k}"><b>${TK.notaPT(k)}</b><small>dedo ${d}</small></span>`).join('')}</div><button class="btn cor" data-tocar-ex>${icone('play')}Ouvir e ver</button>`
          const tk = TK.vistas.teclado($('.ex-tk', el), { lo: 60, hi: 76 })
          area.querySelector('[data-tocar-ex]').onclick = async () => { for (const [k, d] of esc_) { tk.marcar(new Map([[k, { mao: 'd', dedo: d }]])); TK.som.nota(k, 'd', 0.5); await new Promise(r => setTimeout(r, 450)) } tk.marcar(new Map()) }
        } else {
          const s = seqs[ex], vs = []; let ant = null
          for (const [a] of s) { const inv = ex === 'inversoes'; const base = TK.voicing(a.split('/')[0], null, 60, 76); let v = base.mao; if (inv) { const r = a.split('/')[1]; if (r === 'E') v = [64, 67, 72]; if (r === 'G') v = [67, 72, 76]; if (!r) v = [60, 64, 67] } else { v = TK.voicing(a, ant, 57, 72).mao; ant = v } vs.push(v) }
          area.innerHTML = `<p class="ex-p">${ex === 'campo' ? 'Toque cada acorde e confirme. Repare que a mão quase não sai do lugar.' : 'O mesmo Dó maior em três posições.'}</p><div class="lin">${s.map(([a, g], i) => `<button class="ex-passo" data-i="${i}"><b>${a}</b><small>${g}</small></button>`).join('')}</div><button class="btn cor" data-tocar-ex>${icone('play')}Tocar em sequência</button>`
          const tk = TK.vistas.teclado($('.ex-tk', el), { lo: 55, hi: 79 })
          const mostrar = i => { const v = vs[i], ds = TK.dedos(v, TK.lerAcorde(s[i][0]).raiz, 'd'); tk.marcar(new Map(v.map((k, j) => [k, { mao: 'd', dedo: ds[j] }]))); TK.som.notas(v); $$('.ex-passo', area).forEach((x, j) => x.classList.toggle('on', j === i)) }
          area.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (b) mostrar(+b.dataset.i) })
          area.querySelector('[data-tocar-ex]').onclick = async () => { for (let i = 0; i < vs.length; i++) { mostrar(i); await new Promise(r => setTimeout(r, 1100)) } }
        }
      }
    }
    el.addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) { ex = b.dataset.ex; desenhar() } })
    desenhar()
  }

  // ================= MONTAR (colar cifra, sincronizar, cantar a melodia, IA) =================
  const EXEMPLO_COLADO = `C7M         F6     C/E
Brilha, brilha, estrelinha,
F7M      C/E   G7sus4  C7M
Quero ver você brilhar.`
  function lerColado(txt) {
    const ls = txt.replace(/\r/g, '').split('\n'), out = []
    const ehAc = l => l.trim() && l.trim().split(/\s+/).every(t => TK.lerAcorde(t))
    for (let i = 0; i < ls.length; i++) {
      if (ehAc(ls[i])) { const acs = []; ls[i].replace(/\S+/g, (t, p) => acs.push({ t, p })); const letra = ls[i + 1] && !ehAc(ls[i + 1]) ? ls[++i] : ''; out.push({ acs, letra }) }
      else if (ls[i].trim()) out.push({ acs: [], letra: ls[i] })
    }
    return out
  }
  function telaMontar(el) {
    el.innerHTML = `<div class="pagina"><div class="faixa-cor"><h1 class="titulo">Montar</h1><div class="nums"><div><b>1</b><span>acordes</span></div><div><b>2</b><span>tempo</span></div><div><b>3</b><span>melodia</span></div></div></div>
      <div class="mt-grade">
        <section class="cartao"><h3 class="rot">1 · Acordes: colar ou digitar</h3>
          <textarea class="colar" rows="7" spellcheck="false">${EXEMPLO_COLADO}</textarea>
          <div class="lin"><button class="btn cor peq" data-converter>${icone('colar')}Converter</button><button class="btn s peq" data-ia>${icone('ia')}Rascunho pela IA (título)</button></div>
          <div class="conv"></div><div class="ia-out"></div>
          <p class="suave peq">Cifra de site: só colar, para você. O Nucleus nunca busca sozinho no site.</p></section>
        <section class="cartao"><h3 class="rot">2 · Tempo: bata a cada troca de acorde</h3>
          <p class="suave peq">Cada acorde começa com 1 compasso. Ouça a música (Spotify, no PC dentro do Nucleus) e toque o botão (ou a barra de espaço) sempre que o acorde trocar. Depois ajuste arrastando no rolo.</p>
          <div class="bater"><button class="bater-b" data-bater>${icone('toque')}<b>Bater</b><small>espaço</small></button><div class="bater-l"></div></div>
          <div class="lin"><button class="btn s peq" data-ref>${icone('play')}Tocar a referência</button><button class="btn s peq" data-zerar>Recomeçar</button></div></section>
        <section class="cartao"><h3 class="rot">3 · Melodia: cante ou toque</h3>
          <p class="suave peq">Cante a melodia sozinho (sem a música por trás). O Nucleus tira as notas, encaixa no tempo e você corrige no rolo. Ou toque nota a nota no teclado da tela.</p>
          <div class="lin"><button class="btn cor peq" data-cantar>${icone('mic')}Cantar</button><span class="ouvindo-m suave peq"></span></div>
          <div class="notas-tiradas"></div><div class="tk mt-tk"></div></section>
      </div></div>`
    let batidas = [], t0 = 0, cantando = false, raf = 0, tiradas = []
    const conv = () => {
      const r = lerColado($('.colar', el).value)
      $('.conv', el).innerHTML = `<div class="cifra-folha mini">${r.map(l => { let s = ''; const acs = l.acs; let last = 0; const letra = l.letra || ''; for (const a of acs) { s += `<span class="cf-s"><b>${esc(letra.slice(last, a.p))}</b></span>`; last = a.p; } let out = ''; let pos = 0; const pedacos = []; const pts = [0, ...acs.map(a => a.p)].filter((v, i, x) => x.indexOf(v) === i).sort((a, b) => a - b); for (let i = 0; i < pts.length; i++) { const a = acs.find(x => x.p === pts[i]); pedacos.push(`<span class="cf-s"><i class="cf-a">${a ? esc(a.t) : '&nbsp;'}</i><b>${esc(letra.slice(pts[i], pts[i + 1] ?? letra.length) || ' ')}</b></span>`) } return `<div class="cf-l">${pedacos.join('')}</div>` }).join('')}</div>
        <p class="peq">${r.flatMap(l => l.acs).length} acordes · versão fácil: ${[...new Set(r.flatMap(l => l.acs.map(a => TK.facil(a.t))))].join(' ')}</p>`
    }
    conv()
    const bater = () => {
      const t = performance.now(); if (!t0) t0 = t
      batidas.push((t - t0) / 1000)
      const acs = lerColado($('.colar', el).value).flatMap(l => l.acs.map(a => a.t))
      $('.bater-l', el).innerHTML = batidas.map((s, i) => `<span class="chip">${esc(acs[i] || '?')} <small class="num">${s.toFixed(1)}s</small></span>`).join('')
      $('[data-bater]', el).classList.add('bate'); setTimeout(() => $('[data-bater]', el)?.classList.remove('bate'), 120)
    }
    const tk = TK.vistas.teclado($('.mt-tk', el), { lo: 57, hi: 76, aoTocar: k => { TK.som.nota(k); tiradas.push({ n: k, dur: 1 }); mostrarTiradas() } })
    const mostrarTiradas = () => { $('.notas-tiradas', el).innerHTML = tiradas.map((x, i) => `<span class="chip">${TK.nomePT(x.n)}${x.dur !== 1 ? ` <small>${x.dur}</small>` : ''}</span>`).join('') || '<span class="suave peq">nenhuma nota ainda</span>' }
    mostrarTiradas()
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.converter != null) conv()
      if (b.dataset.ia != null) $('.ia-out', el).innerHTML = `<div class="rascunho-ia"><span class="rot">${icone('ia')} Rascunho da IA · não conferido</span>Cecília (Anavitória), tom provável G: <b>G · D/F# · Em7 · C9</b> no verso, <b>C · G/B · Am7 · D</b> no refrão.<p class="suave peq">A IA acerta parte dos acordes de músicas famosas e erra o resto. Compare com uma cifra antes de usar. A melodia nunca vem da IA.</p><div class="lin"><button class="btn peq cor">Usar como rascunho</button><button class="btn peq s">Descartar</button></div></div>`
      if (b.dataset.bater != null) bater()
      if (b.dataset.zerar != null) { batidas = []; t0 = 0; $('.bater-l', el).innerHTML = '' }
      if (b.dataset.ref != null) { O.modo = 'melodia'; O.comAcordes = true; await TK.som.tocar(TK.brilha, { ...O, ini: 0, fim: 16, loop: false, contagem: false, tempo: 0.8 }); aviso('Referência tocando (no app: a faixa do Spotify). Bata a cada troca.'); t0 = performance.now(); batidas = [] }
      if (b.dataset.cantar != null) {
        if (!cantando) {
          try { await TK.som.abrirMic() } catch (err) { aviso('Sem microfone: ' + err.message); return }
          cantando = true; b.innerHTML = icone('x') + 'Parar'; tiradas = []
          let atual = null, desde = 0
          const loop = () => {
            if (!cantando) return
            const r = TK.som.ouvirNota(), agora = performance.now()
            $('.ouvindo-m', el).textContent = r?.midi != null ? `ouvindo ${TK.nomePT(r.midi)}` : 'cante…'
            const n = r?.midi != null && r.clareza > 0.6 ? r.midi : null
            if (n !== atual) { if (atual != null && agora - desde > 180) { const bt = (agora - desde) / (60000 / 96); tiradas.push({ n: atual, dur: Math.max(0.5, Math.round(bt * 2) / 2) }); mostrarTiradas() } atual = n; desde = agora }
            raf = requestAnimationFrame(loop)
          }
          loop()
        } else { cantando = false; cancelAnimationFrame(raf); b.innerHTML = icone('mic') + 'Cantar'; aviso(`${tiradas.length} notas tiradas. No app elas vão para o rolo, encaixadas no tempo.`) }
      }
    })
    addEventListener('keydown', e => { if (e.code === 'Space' && el.isConnected && el.classList.contains('on') && !e.target.closest('textarea')) { e.preventDefault(); bater() } })
  }

  // ================= CALIBRAR (microfone, latência, voz) =================
  function telaCalibrar(el) {
    el.innerHTML = `<div class="pagina"><div class="faixa-cor"><h1 class="titulo">Microfone</h1><div class="nums"><div><b class="num" data-lat>—</b><span>ms de latência</span></div><div><b data-voz>${TK.voz.texto}</b><span>sua voz</span></div></div></div>
      <div class="mt-grade">
        <section class="cartao"><h3 class="rot">Ouvir uma nota</h3><p class="suave peq">Toque uma nota no teclado (ou cante). Serve para ver se o microfone do seu iPhone escuta bem.</p>
          <div class="afinador"><b class="af-nota">—</b><div class="af-agulha"><i></i></div><span class="af-c suave">—</span></div>
          <button class="btn cor" data-ouvir-mic>${icone('mic')}Ouvir</button></section>
        <section class="cartao"><h3 class="rot">Medir a latência</h3><p class="suave peq">O Nucleus toca 5 cliques e mede quanto tempo o microfone leva para escutar. Coloque o iPhone perto, sem fone, num lugar quieto. Acima de ~150 ms o modo microfone fica desconfortável.</p>
          <div class="lat-res"></div><button class="btn cor" data-medir>${icone('relogio')}Medir agora</button></section>
        <section class="cartao"><h3 class="rot">Sua extensão vocal</h3><p class="suave peq">Cante a nota mais grave e a mais aguda que sai confortável. O Nucleus usa isso para o "Tom da minha voz".</p>
          <div class="lin"><button class="btn s" data-voz-lo>Cantar a mais grave</button><button class="btn s" data-voz-hi>Cantar a mais aguda</button></div><p class="voz-res peq"></p></section>
      </div></div>`
    let ouvindo = false, raf = 0
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.ouvirMic != null) {
        if (ouvindo) { ouvindo = false; cancelAnimationFrame(raf); b.innerHTML = icone('mic') + 'Ouvir'; return }
        try { await TK.som.abrirMic() } catch (err) { aviso('Sem microfone: ' + err.message); return }
        ouvindo = true; b.innerHTML = icone('x') + 'Parar'
        const loop = () => { if (!ouvindo) return; const r = TK.som.ouvirNota(); if (r?.midi != null) { $('.af-nota', el).textContent = TK.nomePT(r.midi); $('.af-c', el).textContent = `${r.cents > 0 ? '+' : ''}${r.cents} cents · ${r.f.toFixed(1)} Hz`; $('.af-agulha i', el).style.left = (50 + r.cents) + '%' } raf = requestAnimationFrame(loop) }
        loop()
      }
      if (b.dataset.medir != null) {
        b.disabled = true; $('.lat-res', el).innerHTML = '<span class="suave">medindo…</span>'
        try { const ms = await TK.som.medirLatencia(rs => { $('.lat-res', el).innerHTML = rs.map(x => `<span class="chip num">${Math.round(x)} ms</span>`).join('') }); $('[data-lat]', el).textContent = ms ?? '?'; if (ms == null) aviso('O microfone não escutou os cliques. Aumente o volume.') }
        catch (err) { aviso('Sem microfone: ' + err.message) }
        b.disabled = false
      }
      if (b.dataset.vozLo != null || b.dataset.vozHi != null) {
        try { await TK.som.abrirMic() } catch (err) { aviso('Sem microfone: ' + err.message); return }
        aviso('Cante e segure por 2 segundos…')
        const ns = []; const t0 = performance.now()
        await new Promise(r => { const l = () => { const x = TK.som.ouvirNota(); if (x?.midi != null && x.clareza > 0.7) ns.push(x.midi); performance.now() - t0 < 2200 ? requestAnimationFrame(l) : r() }; l() })
        if (ns.length < 5) { aviso('Não ouvi uma nota firme. Tente de novo.'); return }
        ns.sort((a, b) => a - b); const n = ns[Math.floor(ns.length / 2)]
        if (b.dataset.vozLo != null) TK.voz.lo = n; else TK.voz.hi = n
        TK.voz.texto = `${TK.nomePT(TK.voz.lo)} a ${TK.nomePT(TK.voz.hi)}`; $('[data-voz]', el).textContent = TK.voz.texto
        $('.voz-res', el).textContent = `Guardado: ${TK.voz.texto}.`
      }
    })
  }

  // ================= CASCO =================
  const TELAS = [['sala', 'Sala', 'sala'], ['repertorio', 'Repertório', 'lista'], ['musica', 'Música', 'teclado'], ['pratica', 'Prática', 'fogo'], ['gravacoes', 'Gravações', 'fita'], ['exercicios', 'Exercícios', 'alvo'], ['metronomo', 'Metrônomo', 'metro'], ['montar', 'Montar', 'colar'], ['calibrar', 'Microfone', 'mic']]
  const ABAS = [['sala', 'Sala', 'sala'], ['repertorio', 'Músicas', 'lista'], ['musica', 'Tocar', 'teclado'], ['pratica', 'Prática', 'fogo'], ['mais', 'Mais', 'mais']]
  const MONTA = { musica: el => { telaMusica(el); if (!el.dataset.lig) { ligarMusica(el); el.dataset.lig = 1 } }, metronomo: telaMetronomo, pratica: telaPratica, gravacoes: telaGravacoes, exercicios: telaExercicios, montar: telaMontar, calibrar: telaCalibrar }
  let atual = 'sala'
  function ir(id) {
    if (id === 'mais') { $('.mais-folha')?.toggleAttribute('hidden'); return }
    $('.mais-folha')?.setAttribute('hidden', '')
    if (atual === 'musica' && id !== 'musica') { parar($('#t-musica')); sairAula($('#t-musica')) }
    TK.som.pararGravacao(); TK.som.pararMetronomo()
    atual = id
    $$('.tela').forEach(t => t.classList.toggle('on', t.id === 't-' + id))
    $$('[data-ir-barra],.abas [data-ir],.trilho [data-ir]').forEach(b => b.classList.toggle('on', (b.dataset.irBarra || b.dataset.ir) === id))
    const el = $('#t-' + id)
    const D = window.DIRECAO
    if (id === 'sala') D.sala(el)
    else if (id === 'repertorio') D.repertorio(el)
    else { const nova = el.cloneNode(false); el.replaceWith(nova); nova.classList.add('on'); MONTA[id](nova) }
    history.replaceState(null, '', '#' + id)
    $('.miolo').scrollTop = 0
    const f = $('.palco-ip iframe'); if (f?.contentWindow?.TK?.ir) try { f.contentWindow.TK.ir(id) } catch {}
  }
  function abrirMusica(id) { const m = TK.repertorio.find(x => x.id === id); if (m && m.acordes) { M = m; ir('musica') } else ir('montar') }

  addEventListener('DOMContentLoaded', () => {
    const D = window.DIRECAO
    document.body.insertAdjacentHTML('afterbegin', `<div class="pbar"><a href="index.html">← M18 Teclado</a><b>${D.letra} · ${D.nome}</b>${TELAS.map(([id, n]) => `<button data-ir-barra="${id}">${n}</button>`).join('')}<span class="esp"></span><button data-a="tema">Claro / escuro</button><button data-a="iphone">iPhone</button><button data-a="girar" hidden>${icone('girar')} Deitar</button></div>`)
    const app = $('.app')
    app.insertAdjacentHTML('afterbegin', `<nav class="trilho"><span class="n">N</span>${TELAS.filter(([id]) => !D.minimo || D.minimo.includes(id)).map(([id, n, i]) => `<a href="#${id}" data-ir="${id}" title="${n}">${icone(i)}</a>`).join('')}<hr style="--c:var(--estudio)"></nav>`)
    app.insertAdjacentHTML('beforeend', `<nav class="abas">${ABAS.map(([id, n, i]) => `<button data-ir="${id}">${icone(i)}<span>${n}</span></button>`).join('')}</nav>
      <div class="mais-folha" hidden>${TELAS.slice(4).map(([id, n, i]) => `<button data-ir="${id}">${icone(i)}${n}</button>`).join('')}</div>`)
    $('.miolo').innerHTML = TELAS.map(([id]) => `<section class="tela" id="t-${id}"></section>`).join('')
    document.body.insertAdjacentHTML('beforeend', '<div class="palco-ip"></div>')
    let deitado = false
    $('.pbar').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.irBarra) ir(b.dataset.irBarra)
      if (b.dataset.a === 'tema') { html.dataset.tema = html.dataset.tema === 'escuro' ? 'claro' : 'escuro'; const f = $('.palco-ip iframe'); if (f) f.contentDocument.documentElement.dataset.tema = html.dataset.tema }
      if (b.dataset.a === 'iphone') { const on = html.classList.toggle('modo-iphone'); b.setAttribute('aria-pressed', on); $('[data-a=girar]').hidden = !on; if (on) TK.som.parar(); $('.palco-ip').innerHTML = on ? `<div class="iphone${deitado ? ' deitado' : ''}"><iframe title="iPhone" src="${location.pathname}?embed=1&tema=${html.dataset.tema}#${atual}"></iframe></div>` : '' }
      if (b.dataset.a === 'girar') { deitado = !deitado; $('.iphone')?.classList.toggle('deitado', deitado); b.innerHTML = icone('girar') + (deitado ? ' Em pé' : ' Deitar') }
    })
    document.addEventListener('click', e => { const ab = e.target.closest('[data-abrir]'); if (ab) { e.preventDefault(); abrirMusica(ab.dataset.abrir); return } const a = e.target.closest('[data-ir]'); if (a) { e.preventDefault(); ir(a.dataset.ir) } })
    D.montar?.()
    ir(location.hash.slice(1) || 'sala')
  })

  Object.assign(TK, { ir, abrirMusica, icone, estrelas, esc, aviso, mmss, $, $$, PR, chipPratica, sugestaoDia, calendario, minHoje, O })
})()
