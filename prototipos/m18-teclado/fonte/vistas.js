// M18 · as três vistas da música e o teclado: teclado na tela (deitado ou em pé), rolo de notas (caindo ou em pista),
// cifra com letra (karaokê) e partitura simples (abcjs, gerada da linha do tempo).
;(() => {
  const BR = n => !TK.PRETA.has(TK.mod(n))
  /** Posição de cada tecla entre lo e hi, num comprimento C (largura ou altura). */
  function layout(lo, hi, C) {
    const brancas = []; for (let n = lo; n <= hi; n++) if (BR(n)) brancas.push(n)
    const w = C / brancas.length, pos = {}
    let i = 0
    for (let n = lo; n <= hi; n++) {
      if (BR(n)) { pos[n] = { x: i * w, w, preta: false }; i++ }
      else pos[n] = { x: i * w - w * 0.32, w: w * 0.64, preta: true }
    }
    return { pos, w, brancas }
  }
  const COR = { d: '#ff4fb0', e: '#5b8cff' }

  // ---------- teclado ----------
  /** Teclado SVG. vertical = em pé (graves embaixo), para a pista. */
  function teclado(el, opts = {}) {
    const api = { lo: opts.lo ?? 48, hi: opts.hi ?? 84, vertical: !!opts.vertical, aoTocar: opts.aoTocar, marcas: new Map(), alvos: new Set(), nomes: opts.nomes !== false }
    function desenhar() {
      const L = 1000, { pos, w } = layout(api.lo, api.hi, L), H = api.vertical ? 0 : 0
      const prof = api.vertical ? w * 4.2 : w * 4.4
      const vb = api.vertical ? `0 0 ${prof} ${L}` : `0 0 ${L} ${prof}`
      let s = `<svg viewBox="${vb}" preserveAspectRatio="none" class="tk-svg${api.vertical ? ' vert' : ''}" role="img" aria-label="Teclado">`
      const tecla = (n, p) => {
        const comp = p.preta ? prof * 0.62 : prof
        const [x, y, ww, hh] = api.vertical ? [prof - comp, L - p.x - p.w, comp, p.w] : [p.x, 0, p.w, comp]
        const m = api.marcas.get(n), alvo = api.alvos.has(n)
        const cls = `tk-t ${p.preta ? 'preta' : 'branca'}${m ? ' on ' + m.mao : ''}${alvo ? ' alvo' : ''}`
        let t = `<g data-n="${n}" class="${cls}"><rect x="${x + 0.5}" y="${y + 0.5}" width="${ww - 1}" height="${hh - 1}" rx="${p.preta ? 3 : 5}" ${m ? `style="--mc:${COR[m.mao]}"` : ''}/>`
        if (m?.dedo) {
          const [cx, cy] = api.vertical ? [p.preta ? prof - comp + 16 : 18, y + hh / 2] : [x + ww / 2, comp - (p.preta ? 16 : 18)]
          t += `<circle cx="${cx}" cy="${cy}" r="${Math.min(13, p.w * 0.36)}" class="tk-dedo"/><text x="${cx}" y="${cy + 4.5}" class="tk-dt">${m.dedo}</text>`
        }
        if (!p.preta && TK.mod(n) === 0 && api.nomes) {
          const [tx, ty] = api.vertical ? [8, y + hh / 2 + 4] : [x + ww / 2, prof - 6]
          if (!m?.dedo) t += `<text x="${tx}" y="${ty}" class="tk-nome${api.vertical ? ' v' : ''}">Dó${Math.floor(n / 12) - 1}</text>`
        }
        return t + '</g>'
      }
      for (let n = api.lo; n <= api.hi; n++) if (!pos[n].preta) s += tecla(n, pos[n])
      for (let n = api.lo; n <= api.hi; n++) if (pos[n].preta) s += tecla(n, pos[n])
      el.innerHTML = s + '</svg>'
    }
    el.addEventListener('pointerdown', e => {
      const g = e.target.closest('[data-n]'); if (!g) return
      const n = +g.dataset.n; g.classList.add('aperta'); setTimeout(() => g.classList.remove('aperta'), 180)
      api.aoTocar ? api.aoTocar(n) : TK.som.nota(n)
    })
    api.marcar = (mapa, alvos) => {
      const novo = JSON.stringify([...mapa].map(([n, m]) => [n, m.mao, m.dedo])) + [...(alvos || [])]
      if (novo === api._ult) return; api._ult = novo
      api.marcas = mapa; api.alvos = new Set(alvos || []); desenhar()
    }
    api.faixa = (lo, hi) => { api.lo = lo; api.hi = hi; api._ult = null; desenhar() }
    desenhar()
    return api
  }
  /** Janela de oitavas que cobre as notas do trecho (de Dó a Dó). */
  function janela(ev, ini, fim) {
    const ns = ev.filter(e => e.b >= ini && e.b < fim).map(e => e.n)
    if (!ns.length) return [48, 72]
    let lo = Math.min(...ns), hi = Math.max(...ns) + 1
    lo = lo - TK.mod(lo); hi = hi + (12 - TK.mod(hi)) % 12
    while (hi - lo < 24) hi += 12
    return [lo, hi]
  }
  /** Notas acesas na batida p. */
  function acesas(ev, p) {
    const m = new Map()
    if (p == null) return m
    for (const e of ev) if (e.b <= p + 0.02 && p < e.b + e.dur - 0.04) m.set(e.n, { mao: e.mao, dedo: e.dedo })
    return m
  }

  // ---------- rolo ----------
  /** Rolo em canvas. dir 'v': notas caem até o teclado (embaixo). dir 'h': notas correm da direita para o teclado (à esquerda). */
  function rolo(canvas, opts = {}) {
    const api = { dir: opts.dir || 'v', lo: 48, hi: 84, batidas: opts.batidas || 8, ev: [], m: null, ini: 0, fim: 48, o: {} }
    const ctx = canvas.getContext('2d')
    // as cores do tema usam light-dark(), que o canvas não entende: resolve por um elemento de prova
    const prova = document.createElement('i'); prova.style.display = 'none'; canvas.after(prova)
    function cor(v) { prova.style.color = getComputedStyle(canvas).getPropertyValue(v).trim() || '#888'; return getComputedStyle(prova).color || '#888' }
    api.desenhar = p => {
      const dpr = devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight
      if (!W || !H) return
      if (canvas.width !== W * dpr || canvas.height !== H * dpr) { canvas.width = W * dpr; canvas.height = H * dpr }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H)
      const vert = api.dir === 'v', L = vert ? W : H, F = vert ? H : W
      const { pos } = layout(api.lo, api.hi, L), pb = F / api.batidas
      const pos0 = p ?? api.ini
      const linha = cor('--linha'), suave = cor('--suave')
      // faixas das teclas pretas
      ctx.fillStyle = cor('--rolo-preta')
      for (let n = api.lo; n <= api.hi; n++) if (pos[n].preta) { const q = pos[n]; vert ? ctx.fillRect(q.x, 0, q.w, H) : ctx.fillRect(0, H - q.x - q.w, W, q.w) }
      // compassos e trechos
      const m = api.m
      for (let b = Math.floor(pos0) - 1; b < pos0 + api.batidas + 1; b++) {
        if (b < 0 || b > m.total) continue
        const d = (b - pos0) * pb, forte = b % m.porCompasso === 0
        ctx.strokeStyle = forte ? suave : linha; ctx.globalAlpha = forte ? 0.7 : 0.4; ctx.lineWidth = forte ? 1.5 : 1
        ctx.beginPath(); vert ? (ctx.moveTo(0, H - d), ctx.lineTo(W, H - d)) : (ctx.moveTo(d, 0), ctx.lineTo(d, H)); ctx.stroke()
        ctx.globalAlpha = 1
      }
      // fora do loop: hachurado
      const hach = (a, z) => { ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = suave; const A = (a - pos0) * pb, Z = (z - pos0) * pb; vert ? ctx.fillRect(0, H - Z, W, Z - A) : ctx.fillRect(A, 0, Z - A, H); ctx.restore() }
      if (api.ini > 0) hach(Math.max(api.ini - 20, pos0 - 2), api.ini)
      if (api.fim < m.total) hach(api.fim, api.fim + 40)
      // acordes (nome na borda)
      ctx.font = 'italic 900 13px Archivo, system-ui'; ctx.fillStyle = cor('--tinta')
      for (const c of m.acordes) {
        const d = (c.b - pos0) * pb; if (d < -40 || d > F) continue
        const nm = TK.som.acordeEm(m, c.b, api.o)
        ctx.globalAlpha = c.b + c.dur <= pos0 ? 0.3 : 0.9
        vert ? ctx.fillText(nm, 6, H - d - 6) : ctx.fillText(nm, d + 4, 14)
        ctx.globalAlpha = 1
      }
      // notas: paralelogramos (o skewX da marca)
      for (const e of api.ev) {
        const a = (e.b - pos0) * pb, z = (e.b + e.dur - pos0) * pb
        if (z < -4 || a > F + 4) continue
        const q = pos[e.n]; if (!q) continue
        const passou = e.b + e.dur <= pos0 + 0.01, tocando = e.b <= pos0 + 0.02 && pos0 < e.b + e.dur
        const c = COR[e.mao], g = 2, inc = Math.min(8, q.w * 0.3)
        ctx.globalAlpha = passou ? 0.22 : e.tipo === 'melodia' || tocando ? 1 : 0.78
        ctx.fillStyle = c
        ctx.beginPath()
        if (vert) { const x = q.x + g, w = q.w - g * 2, y1 = H - z + 1, y2 = H - a - 1; ctx.moveTo(x + inc, y1); ctx.lineTo(x + w + inc, y1); ctx.lineTo(x + w, y2); ctx.lineTo(x, y2) }
        else { const y = H - q.x - q.w + g, h = q.w - g * 2, x1 = a + 1, x2 = z - 1; ctx.moveTo(x1 + inc, y); ctx.lineTo(x2 + inc, y); ctx.lineTo(x2, y + h); ctx.lineTo(x1, y + h) }
        ctx.closePath(); ctx.fill()
        if (tocando) { ctx.strokeStyle = cor('--tinta'); ctx.lineWidth = 2; ctx.stroke() }
        if (e.dedo && !passou && q.w > 13) {
          ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.font = `800 ${Math.min(12, q.w * 0.5)}px Archivo, system-ui`; ctx.textAlign = 'center'
          vert ? ctx.fillText(e.dedo, q.x + q.w / 2 + inc / 2, H - a - 6) : ctx.fillText(e.dedo, a + 9, H - q.x - q.w / 2 + 4)
          ctx.textAlign = 'start'
        }
        if (e.troca && !passou) { ctx.globalAlpha = 1; ctx.fillStyle = cor('--tinta'); ctx.font = '700 10px Archivo'; vert ? ctx.fillText('↕ mude a mão', q.x + q.w + 4, H - a - 4) : ctx.fillText('↕ mude a mão', a, H - q.x - q.w - 4) }
        ctx.globalAlpha = 1
      }
      // linha do agora
      ctx.fillStyle = cor('--cor'); vert ? ctx.fillRect(0, H - 3, W, 3) : ctx.fillRect(0, 0, 3, H)
    }
    return api
  }

  // ---------- cifra com letra ----------
  function cifra(el, m, o) {
    const linhas = m.silabas.map(l => {
      const tx = l.map(s => {
        const ac = m.acordes.find(c => c.b === s.b)
        const nome = ac ? TK.som.acordeEm(m, ac.b, o) : ''
        return `<span class="cf-s" data-b="${s.b}"${nome ? ` style="min-width:${nome.length * 0.62 + 0.4}em"` : ''}>${nome ? `<i class="cf-a" data-ac="${ac.b}">${nome}</i>` : ''}<b>${s.t.replace(/-/g, '')}</b>${nome && /[A-Za-zÀ-ú]$/.test(s.t) ? '<em class="cf-h">-</em>' : ''}</span>`
      }).join('')
      return `<div class="cf-l" data-ini="${l[0].b}">${tx}</div>`
    })
    const blocos = m.trechos.map(t => `<section class="cf-bloco" data-ini="${t.ini}" data-fim="${t.fim}"><h4>${t.nome}</h4>${linhas.filter((_, i) => m.silabas[i][0].b >= t.ini && m.silabas[i][0].b < t.fim).join('')}</section>`)
    el.innerHTML = blocos.join('')
    let ult = null
    return {
      marcar(p) {
        const b = p == null ? -1 : Math.floor(p + 0.02)
        if (b === ult) return; ult = b
        const todas = [...el.querySelectorAll('.cf-s')], atual = [...todas].reverse().find(x => +x.dataset.b <= b)
        const ab = atual ? +atual.dataset.b : -1
        todas.forEach(x => { const sb = +x.dataset.b; x.classList.toggle('passou', sb < ab); x.classList.toggle('agora', sb === ab && b >= 0) })
        const c = [...m.acordes].reverse().find(c => c.b <= b)
        el.querySelectorAll('.cf-a').forEach(a => a.classList.toggle('agora', c != null && a.dataset.ac === String(c.b)))
        const ag = el.querySelector('.cf-s.agora')
        if (ag && el.dataset.rolar !== 'nao') { const l = ag.closest('.cf-l'); const r = l.getBoundingClientRect(), R = el.getBoundingClientRect(); if (r.top < R.top + 40 || r.bottom > R.bottom - 40) el.scrollTo({ top: l.offsetTop - el.clientHeight / 3, behavior: 'smooth' }) }
      },
    }
  }

  // ---------- partitura (abcjs) ----------
  const ABC_N = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B']
  function notaAbc(n) {
    const o = Math.floor(n / 12) - 1, base = ABC_N[TK.mod(n)], acc = base.startsWith('^') ? '^' : '', L = base.replace('^', '')
    if (o >= 5) return acc + L.toLowerCase() + "'".repeat(o - 5)
    return acc + L + ','.repeat(Math.max(0, 4 - o))
  }
  function partitura(el, m, o, nomes) {
    if (!window.ABCJS) { el.innerHTML = '<p class="suave">A partitura carrega com a abcjs.</p>'; return { marcar() {} } }
    // uma linha de pauta a cada 2 compassos: separa o ABC em sistemas com a letra de cada um
    const s = o.transp || 0, porLinha = m.porCompasso * 2
    let txt = `X:1\nM:${m.porCompasso}/4\nL:1/4\nQ:1/4=${m.bpm}\nK:C\n`
    for (let ini = 0; ini < m.total; ini += porLinha) {
      const ns = m.melodia.filter(n => n.b >= ini && n.b < ini + porLinha)
      let corpo = '', acc = 0
      for (const n of ns) { const ac = m.acordes.find(c => c.b === n.b); corpo += (ac ? `"${TK.som.acordeEm(m, ac.b, o)}"` : '') + notaAbc(n.n + s) + (n.dur === 2 ? '2' : '') + ' '; acc += n.dur; if (acc % m.porCompasso === 0) corpo += '| ' }
      if (ini + porLinha >= m.total) corpo = corpo.replace(/\| $/, '|]')
      const sil = m.silabas.flat().filter(x => x.b >= ini && x.b < ini + porLinha).map(x => x.t.trim().replace(/[,.]/g, '').replace(/\s+/g, '~')).join(' ')
      txt += corpo + '\nw: ' + sil + '\n'
      if (nomes) txt += 'w: ' + ns.map(n => TK.notaPT(n.n + s).replace('♯', '#')).join(' ') + '\n'
    }
    el.innerHTML = ''
    const r = window.ABCJS.renderAbc(el, txt, { responsive: 'resize', add_classes: true, paddingtop: 0, paddingbottom: 0, staffwidth: 740, wrap: null })
    const notas = [...el.querySelectorAll('.abcjs-note')]
    let ult = -2
    return {
      abc: txt,
      marcar(p) {
        const i = p == null ? -1 : m.melodia.findIndex(n => n.b <= p + 0.02 && p < n.b + n.dur)
        if (i === ult) return; ult = i
        notas.forEach((n, k) => n.classList.toggle('agora', k === i))
      },
    }
  }

  TK.vistas = { layout, teclado, janela, acesas, rolo, cifra, partitura, COR }
})()
