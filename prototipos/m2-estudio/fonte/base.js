// M2 Estúdio: base comum dos protótipos (descartável; nada vai para o app).
// Teoria (cifra, transposição, campo harmônico, teclado), sílabas e rimas em português sem IA, diff de versões,
// som de verdade (Web Audio: piano, pad, batida, metrônomo), gravação com detecção de tom e BPM no aparelho,
// A/B de mixes, modo palco e Mural. Cada direção define window.DIRECAO antes deste script.
(() => {
  const html = document.documentElement, q = new URLSearchParams(location.search)
  html.dataset.tema = q.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro')
  if (q.has('embed')) html.classList.add('embutido')
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const aviso = t => { let e = $('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; document.body.append(e) }
    e.textContent = t; e.classList.remove('v'); void e.offsetWidth; e.classList.add('v'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('v'), 2600) }

  // ---------- ícones (traços no estilo Lucide) ----------
  const P = {
    mesa: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    fita: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.2"/><circle cx="16" cy="12" r="2.2"/><path d="M6 19l2-3h8l2 3"/>',
    rec: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
    musica: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    mural: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    palco: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', pausa: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', ia: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    baixar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', drive: '<path d="M8 3h8l6 11-4 7H6l-4-7z"/><path d="M8 3l6 11M16 3 10 14M2 14h20"/>',
    tesoura: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    marca: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>', texto: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    spotify: '<circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.6 10 1M7.5 12.8c3-.8 5.8-.4 8.4.9M8 16c2.4-.6 4.6-.3 6.6.7"/>',
    yt: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
    teclado: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 5v9M12 5v9M17 5v9M2 14h20"/>',
    livro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>', filme: '<rect x="2" y="2" width="20" height="20" rx="2.2"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
    cor: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z"/>',
    copiar: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    whats: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/>', volta: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', agenda: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  }
  const icone = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`

  // ================= TEORIA =================
  const SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  const PT = { C: 'Dó', 'C#': 'Dó♯', Db: 'Ré♭', D: 'Ré', 'D#': 'Ré♯', Eb: 'Mi♭', E: 'Mi', F: 'Fá', 'F#': 'Fá♯', Gb: 'Sol♭', G: 'Sol', 'G#': 'Sol♯', Ab: 'Lá♭', A: 'Lá', 'A#': 'Lá♯', Bb: 'Si♭', B: 'Si' }
  const pc = n => { const i = SUST.indexOf(n); return i >= 0 ? i : BEM.indexOf(n) }
  const BEMOIS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])
  const nomeNota = (p, tomNome) => (BEMOIS.has(tomNome) ? BEM : SUST)[((p % 12) + 12) % 12]
  function lerAcorde(a) {
    const m = /^([A-G])([#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(a); if (!m) return null
    const raiz = pc(m[1] + m[2]), suf = m[3], baixo = m[4] ? pc(m[4]) : null
    let iv = [0, 4, 7], menor = false
    if (/^(m(?!aj)|min)/.test(suf)) { iv = [0, 3, 7]; menor = true }
    if (/dim|°/.test(suf)) iv = [0, 3, 6]
    if (/aug|\+/.test(suf)) iv = [0, 4, 8]
    if (/sus4/.test(suf)) iv = [0, 5, 7]; if (/sus2/.test(suf)) iv = [0, 2, 7]
    if (/maj7|7M/.test(suf)) iv = [...iv, 11]; else if (/7/.test(suf)) iv = [...iv, 10]
    if (/add9|9/.test(suf)) iv = [...iv, 14]
    return { raiz, suf, baixo, iv, menor, dim: /dim|°/.test(suf) }
  }
  function transpor(a, semi, tomNome) {
    const c = lerAcorde(a); if (!c || !semi) return a
    const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(a)
    return nomeNota(c.raiz + semi, tomNome) + m[2] + (c.baixo != null ? '/' + nomeNota(c.baixo + semi, tomNome) : '')
  }
  // tom = { n: 'A', m: true } → nome 'Am'
  const nomeTom = t => t.n + (t.m ? 'm' : ''), tomPT = t => `${PT[t.n]} ${t.m ? 'menor' : 'maior'}`
  const transporTom = (t, s) => { const nn = nomeNota(pc(t.n) + s, t.n + (t.m ? 'm' : '')); const r = { n: nn, m: t.m }; r.n = nomeNota(pc(t.n) + s, nomeTom({ n: SUST[(pc(t.n) + s + 120) % 12], m: t.m })); return r }
  const ESC_MAI = [0, 2, 4, 5, 7, 9, 11], ESC_MEN = [0, 2, 3, 5, 7, 8, 10]
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
  // função: casa (tônica), passagem (subdominante), tensão (dominante)
  const F_MAI = ['casa', 'pass', 'casa', 'pass', 'tens', 'casa', 'tens'], F_MEN = ['casa', 'pass', 'casa', 'pass', 'tens', 'pass', 'tens']
  const DEPOIS_MAI = { 0: [3, 4, 5], 1: [4], 2: [5, 3], 3: [4, 0, 1], 4: [0, 5], 5: [3, 1, 4], 6: [0] }
  const DEPOIS_MEN = { 0: [5, 3, 6], 1: [7], 2: [5, 6], 3: [7, 0, 6], 4: [0, 5], 5: [6, 2, 3], 6: [0, 2], 7: [0] }
  function campo(tom) {
    const t = pc(tom.n), nome = nomeTom(tom), esc = tom.m ? ESC_MEN : ESC_MAI
    const qual = tom.m ? ['m', 'dim', '', 'm', 'm', '', ''] : ['', 'm', 'm', '', '', 'm', 'dim']
    const graus = esc.map((iv, i) => {
      const q = qual[i], r = ROM[i]
      return { grau: i, ac: nomeNota(t + iv, nome) + q, rom: (q === 'm' || q === 'dim' ? r.toLowerCase() : r) + (q === 'dim' ? '°' : ''), f: (tom.m ? F_MEN : F_MAI)[i] }
    })
    if (tom.m) graus.push({ grau: 7, ac: nomeNota(t + 7, nome), rom: 'V', f: 'tens', extra: 'harmônico' })
    return graus
  }
  function grauDe(a, tom) {
    const c = lerAcorde(a); if (!c) return null
    const g = campo(tom).find(x => { const y = lerAcorde(x.ac); return y.raiz === c.raiz && y.menor === c.menor && y.dim === c.dim })
    return g || null
  }
  const funcaoDe = (a, tom) => grauDe(a, tom)?.f || 'fora'
  function romanoDe(a, tom) {
    const g = grauDe(a, tom); if (g) return g.rom + (lerAcorde(a).suf.replace(/^m(?!aj)|dim|°/, '') || '')
    const c = lerAcorde(a); if (!c) return a
    const d = (c.raiz - pc(tom.n) + 12) % 12, nomes = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII']
    return c.menor ? nomes[d].toLowerCase() : nomes[d]
  }
  const depoisDe = (a, tom) => { const g = grauDe(a, tom); if (!g) return []; const cp = campo(tom); return ((tom.m ? DEPOIS_MEN : DEPOIS_MAI)[g.grau] || []).map(i => cp[i]).filter(Boolean) }
  // inversão mais perto do acorde anterior (mão direita perto do Dó central) e baixo na mão esquerda
  function voicing(a, ant) {
    const c = lerAcorde(a); if (!c) return { md: [], me: [] }
    const pcs = [...new Set(c.iv.map(i => (c.raiz + i) % 12))].slice(0, 4)
    let melhor = null
    for (let inv = 0; inv < pcs.length; inv++) for (const oit of [55, 60]) {
      const ord = [...pcs.slice(inv), ...pcs.slice(0, inv)], notas = []
      let base = oit + ((ord[0] - oit % 12 + 12) % 12)
      for (const p of ord) { let n = base + ((p - base % 12 + 12) % 12); while (notas.length && n <= notas[notas.length - 1]) n += 12; notas.push(n) }
      if (notas[notas.length - 1] > 76 || notas[0] < 53) continue
      const centro = notas.reduce((s, n) => s + n, 0) / notas.length
      const custo = ant?.length ? notas.reduce((s, n) => s + Math.min(...ant.map(x => Math.abs(x - n))), 0) : Math.abs(centro - 64)
      if (!melhor || custo < melhor.custo) melhor = { custo, notas }
    }
    const b = c.baixo ?? c.raiz
    return { md: melhor?.notas || [], me: [36 + ((b - 36 % 12 + 12) % 12)] }
  }
  // cifra em ChordPro: "[Am]A cidade apaga a [F]luz devagar"
  function lerLinha(s) {
    const segs = [], re = /\[([^\]]+)\]/g; let ult = 0, ac = '', m
    while ((m = re.exec(s))) { if (m.index > ult || ac) segs.push({ ac, tx: s.slice(ult, m.index) }); ac = m[1]; ult = re.lastIndex }
    segs.push({ ac, tx: s.slice(ult) })
    return segs.filter((x, i) => x.ac || x.tx || i === 0)
  }
  const textoPuro = s => s.replace(/\[[^\]]+\]/g, '')
  function porAcorde(s, pos, ac) { // põe/troca o acorde na posição (do texto sem acordes)
    const marcas = []; let puro = '', re = /\[([^\]]+)\]|([^[]+)/g, m
    while ((m = re.exec(s))) { if (m[1]) marcas.push({ p: puro.length, a: m[1] }); else puro += m[2] }
    const i = marcas.findIndex(x => x.p === pos); if (i >= 0) { if (ac) marcas[i].a = ac; else marcas.splice(i, 1) } else if (ac) marcas.push({ p: pos, a: ac })
    marcas.sort((x, y) => x.p - y.p); let out = '', k = 0
    for (const mk of marcas) { out += puro.slice(k, mk.p) + `[${mk.a}]`; k = mk.p }
    return out + puro.slice(k)
  }
  // colar cifra de site (acordes na linha de cima) → ChordPro
  function deSite(txt) {
    const ls = txt.replace(/\r/g, '').split('\n'), eAc = l => l.trim() && l.trim().split(/\s+/).every(t => lerAcorde(t))
    const out = []
    for (let i = 0; i < ls.length; i++) {
      if (eAc(ls[i]) && ls[i + 1] != null && !eAc(ls[i + 1]) && ls[i + 1].trim()) {
        let l = ls[i + 1]; const marcas = [...ls[i].matchAll(/\S+/g)].map(m => [m.index, m[0]]).reverse()
        for (const [p, a] of marcas) { const pp = Math.min(p, l.length); l = l.slice(0, pp) + `[${a}]` + l.slice(pp) }
        out.push(l); i++
      } else if (eAc(ls[i])) out.push(ls[i].trim().split(/\s+/).map(a => `[${a}]`).join(' ')); else out.push(ls[i])
    }
    return out.join('\n')
  }

  // ================= SÍLABAS E RIMAS (sem IA; heurística que vai para lib/silabas.ts com teste) =================
  const VOG = 'aeiouáéíóúâêôãõàü', ehV = c => VOG.includes(c)
  const GRUPOS = new Set(['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr', 'ch', 'lh', 'nh', 'qu', 'gu'])
  function silabas(pal) {
    const p = pal.toLowerCase().normalize('NFC').replace(/[^a-záéíóúâêôãõàüç]/g, ''); if (!p) return []
    const tipo = [...p].map((c, i) => {
      if (!ehV(c)) return 'C'
      if ((c === 'u' || c === 'ü') && (p[i - 1] === 'q' || p[i - 1] === 'g') && ehV(p[i + 1] || '')) return 'C'
      return 'V'
    })
    // núcleos (vogais seguidas, separando hiatos)
    const nuc = []; let i = 0
    while (i < p.length) {
      if (tipo[i] !== 'V') { i++; continue }
      let f = i + 1
      while (f < p.length && tipo[f] === 'V') {
        const a = p[f - 1], b = p[f], dep = p.slice(f + 1)
        const dit = ('iu'.includes(b) && !'iu'.includes(a) || (a === 'i' && b === 'u') || (a === 'u' && b === 'i')) && !/^nh/.test(dep) && !(/^[lmnrz]([^aeiouáéíóúâêôãõ]|$)/.test(dep))
        const nasal = (a === 'ã' && 'eo'.includes(b)) || (a === 'õ' && b === 'e')
        if ((dit || nasal) && f - i < 2) f++; else break
      }
      nuc.push([i, f]); i = f
    }
    if (!nuc.length) return [p]
    const cortes = []
    for (let k = 0; k < nuc.length - 1; k++) {
      const ini = nuc[k][1], fim = nuc[k + 1][0], cons = p.slice(ini, fim)
      if (cons.length === 0) cortes.push(ini)
      else if (cons.length === 1) cortes.push(ini)
      else if (cons.length === 2) cortes.push(GRUPOS.has(cons) ? ini : ini + 1)
      else cortes.push(GRUPOS.has(cons.slice(-2)) ? fim - 2 : fim - 1)
    }
    const sil = []; let a = 0
    for (const c of cortes) { sil.push(p.slice(a, c)); a = c }
    sil.push(p.slice(a)); return sil
  }
  function tonica(pal, sil = silabas(pal)) {
    const n = sil.length; if (n <= 1) return 0
    let k = sil.findIndex(s => /[áéíóúâêô]/.test(s)); if (k >= 0) return k
    k = sil.findIndex(s => /[ãõ]/.test(s)); if (k >= 0) return k
    const p = pal.toLowerCase().replace(/[^a-zç]/g, '')
    return /(a|e|o|as|es|os|am|em|ens)$/.test(p) && !/(que|gue)$/.test(p) ? n - 2 : n - 1
  }
  const norm = s => s.replace(/ã/g, 'A').replace(/õ/g, 'O').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ç/g, 's').replace(/ss/g, 's').replace(/z$/, 's').replace(/ch/g, 'x')
  function rimaDe(pal) {
    const sil = silabas(pal); if (!sil.length) return { perf: '', toa: '' }
    const t = tonica(pal, sil); let primeira = sil[t]
    const ini = /^(qu|gu)/.test(primeira) && primeira.length > 2 ? 2 : [...primeira].findIndex(ehV)
    const fim = norm(primeira.slice(Math.max(0, ini)) + sil.slice(t + 1).join(''))
    return { perf: fim, toa: fim.replace(/[^aeiouAO]/g, '') }
  }
  // métrica poética: junta vogal final + vogal inicial (sinalefa) e conta até a última tônica
  function metrica(linha, desligadas = new Set()) {
    const pals = textoPuro(linha).match(/[A-Za-zÀ-ÿ]+/g) || []
    let total = 0, elis = 0; const partes = []
    pals.forEach((w, i) => {
      const s = silabas(w); total += s.length
      const prox = pals[i + 1], podeJuntar = prox && ehV(w.slice(-1).toLowerCase()) && /^h?[aeiouáéíóúâêô]/i.test(prox) && !desligadas.has(i)
      partes.push({ w, s, junta: podeJuntar, i })
      if (podeJuntar) elis++
    })
    const ult = pals[pals.length - 1], resto = ult ? silabas(ult).length - 1 - tonica(ult) : 0
    return { gram: total, poe: total - elis - resto, partes, resto }
  }
  function divisao(m) {
    return m.partes.map(p => p.s.map((s, k) => k === p.s.length - 1 && p.junta ? `<span class="el" data-el="${p.i}" title="Tocar desfaz a junção">${esc(s)}‿</span>` : esc(s)).join('-')).join(' ').replace(/‿<\/span> /g, '‿</span>')
  }
  // banco de rimas: amostra do dicionário fonético (dicts-br, MIT) + sua lista
  const LEXICO = ('amor calor cor dor flor favor motor sabor tambor valor interior exterior pior melhor maior menor senhor suor rumor tremor ' +
    'mar lugar olhar sonhar cantar ficar devagar luar altar andar voltar chorar acordar guardar parar sentar passar morar esperar ' +
    'vai cai sai pai atrai trai distrai ' + 'frio vazio rio fio navio desvio arrepio pavio sombrio estio ' +
    'canção estação coração razão chão mão pão verão perdão solidão multidão ilusão emoção paixão visão avião ' +
    'dia poesia agonia fantasia alegria magia sintonia melodia harmonia rebeldia ousadia ' + 'avenida saída vida ferida partida bebida corrida querida medida ' +
    'descer esconder viver saber prazer querer correr morrer perder nascer ' + 'noite açoite ' + 'garoa lagoa proa voa ecoa boa atoa ' +
    'luz cruz conduz reluz seduz produz ' + 'neon som tom bom dom batom ' + 'vidro cilindro lindo indo ' + 'peito jeito feito direito estreito').split(' ')
  const MINHA = ['sextou', 'rolê', 'quebrada', 'vibe', 'trampo']
  const COR_RIMA = ['#ff4fb0', '#5b8cff', '#34d27f', '#ffb51f', '#2dd2bf', '#d38bff', '#ff8a3d']
  function rimasPara(pal) {
    const r = rimaDe(pal), alvo = pal.toLowerCase()
    const todas = [...LEXICO.map(w => [w, 0]), ...MINHA.map(w => [w, 1])].filter(([w]) => w !== alvo)
    return { perf: todas.filter(([w]) => rimaDe(w).perf === r.perf), toa: todas.filter(([w]) => { const x = rimaDe(w); return x.toa === r.toa && x.perf !== r.perf }) }
  }

  // ================= DIFF (palavra a palavra, LCS) =================
  function diff(a, b) {
    const A = a.split(/(\s+)/), B = b.split(/(\s+)/), n = A.length, m = B.length
    const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1))
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
    let i = 0, j = 0, ea = '', eb = ''
    while (i < n && j < m) { if (A[i] === B[j]) { ea += esc(A[i]); eb += esc(B[j]); i++; j++ } else if (L[i + 1][j] >= L[i][j + 1]) { ea += /\s/.test(A[i]) ? A[i] : `<del>${esc(A[i])}</del>`; i++ } else { eb += /\s/.test(B[j]) ? B[j] : `<ins>${esc(B[j])}</ins>`; j++ } }
    while (i < n) { ea += /\s/.test(A[i]) ? A[i] : `<del>${esc(A[i])}</del>`; i++ }
    while (j < m) { eb += /\s/.test(B[j]) ? B[j] : `<ins>${esc(B[j])}</ins>`; j++ }
    return [ea, eb]
  }

  // ================= DADOS FICTÍCIOS =================
  const ETAPAS = ['Ideia', 'Composição', 'Beat/Arranjo', 'Gravação', 'Mix', 'Master', 'Pronta']
  const TIPOS = { intro: ['Intro', '#a0a0a8'], verso: ['Verso', '#5b8cff'], pre: ['Pré-refrão', '#2dd2bf'], refrao: ['Refrão', '#ff4fb0'], ponte: ['Ponte', '#ffb51f'], hook: ['Hook', '#d38bff'], drop: ['Drop', '#ff4d5e'], instr: ['Instrumental', '#34d27f'], outro: ['Outro', '#a0a0a8'] }
  const D = {
    projetos: [{ id: 'ep', nome: 'EP Madrugada', cor: '#5b8cff' }, { id: 'soltas', nome: 'Coisas soltas', cor: '#ffb51f' }],
    musicas: [
      { id: 'neon', t: 'Neon na Garoa', tom: { n: 'A', m: true }, bpm: 92, etapa: 4, proj: 'ep', fitas: 3, mexida: 'hoje' },
      { id: 'metro', t: 'Último Metrô', tom: { n: 'G', m: true }, bpm: 78, etapa: 5, proj: 'ep', fitas: 2, mexida: 'ontem' },
      { id: 'concreto', t: 'Céu de Concreto', tom: { n: 'E', m: true }, bpm: 86, etapa: 3, proj: 'ep', fitas: 4, mexida: '14/12' },
      { id: 'linha2', t: 'Linha 2 Verde', tom: { n: 'D', m: false }, bpm: 140, etapa: 2, proj: 'ep', fitas: 2, mexida: '13/12' },
      { id: 'sal', t: 'Sal de Fruta', tom: { n: 'F', m: false }, bpm: 104, etapa: 1, proj: 'soltas', fitas: 1, mexida: '10/12' },
      { id: 'varal', t: 'Varal', tom: { n: 'Bb', m: false }, bpm: 96, etapa: 6, proj: 'soltas', fitas: 2, mexida: '02/12' },
      { id: 'fio', t: 'Fio Desencapado', tom: { n: 'F#', m: true }, bpm: 128, etapa: 1, proj: null, fitas: 1, mexida: '11/12', puladas: [3] },
      { id: 'fone', t: 'Fone no Ônibus', tom: { n: 'C', m: false }, bpm: 120, etapa: 0, proj: null, fitas: 1, mexida: '16/12' },
    ],
    fitas: [
      { id: 1, t: 'baixo do neon', tipo: 'audio', dur: 48, quando: 'hoje, 01:12', origem: 'gravada', tom: 'Am', tomDet: true, bpm: 92, bpmDet: false, mus: 'neon', cor: '#ff4fb0', marcas: 2 },
      { id: 2, t: 'refrão cantarolado no ônibus', tipo: 'audio', dur: 92, quando: 'ontem, 18:40', origem: 'whats', tom: 'C?', tomDet: true, bpm: null, mus: 'neon', cor: '#5b8cff' },
      { id: 3, t: 'título: Garoa Elétrica', tipo: 'texto', quando: 'ontem', mus: 'neon' },
      { id: 4, t: 'beat lo-fi 84', tipo: 'audio', dur: 130, quando: '15/12', origem: 'importada', tom: 'Dm', tomDet: false, bpm: 84, bpmDet: false, mus: null, cor: '#34d27f' },
      { id: 5, t: 'melodia em sol menor', tipo: 'audio', dur: 37, quando: '14/12', origem: 'gravada', tom: 'Gm', tomDet: false, bpm: 78, bpmDet: true, mus: 'metro', cor: '#d38bff' },
      { id: 6, t: '"o semáforo virou metrônomo"', tipo: 'texto', quando: '14/12', mus: null },
      { id: 7, t: 'loop trap 140', tipo: 'audio', dur: 65, quando: '13/12', origem: 'gravada', tom: 'D', tomDet: true, bpm: 140, bpmDet: true, mus: 'linha2', cor: '#ffb51f' },
      { id: 8, t: 'voz guia da ponte', tipo: 'audio', dur: 161, quando: '12/12', origem: 'whats', tom: 'Am', tomDet: false, bpm: 92, bpmDet: false, mus: 'neon', cor: '#2dd2bf' },
      { id: 9, t: 'acordes estranhos', tipo: 'audio', dur: 52, quando: '11/12', origem: 'gravada', tom: 'F#m', tomDet: true, bpm: 128, bpmDet: true, mus: 'fio', cor: '#ff8a3d' },
      { id: 10, t: 'conceito: o EP inteiro numa noite de ônibus', tipo: 'texto', quando: '10/12', mus: null },
      { id: 11, t: 'assobio', tipo: 'audio', dur: 19, quando: '09/12', origem: 'whats', tom: 'E?', tomDet: true, bpm: null, mus: null, cor: '#a0a0a8' },
      { id: 12, t: 'groove de palmas', tipo: 'audio', dur: 44, quando: '08/12', origem: 'gravada', tom: null, bpm: 101, bpmDet: true, mus: null, cor: '#ff4d5e' },
    ],
    // Neon na Garoa: a música aberta
    blocos: [
      { id: 'intro', tipo: 'intro', nome: 'Intro', comp: 4, en: 1, ac: ['Am', 'F', 'C', 'G'] },
      { id: 'v1', tipo: 'verso', nome: 'Verso 1', comp: 8, en: 2, linhas: ['[Am]A cidade apaga a [F]luz devagar', 'e o [C]neon pinta o chão de [G]outra cor', '[Am]eu guardei teu nome [F]pra não acordar', 'no re[C]flexo da poça, o [G]mesmo calor'] },
      { id: 'pre1', tipo: 'pre', nome: 'Pré-refrão', comp: 4, en: 3, linhas: ['[Dm]Se a garoa não passar', '[E]deixa eu ficar'] },
      { id: 'r1', tipo: 'refrao', nome: 'Refrão', comp: 8, en: 5, linhas: ['[F]Neon na garoa, [G]brilha e não vai', '[Em]tudo que é nosso es[Am]corre e não cai', '[F]Neon na garoa, a[G]cende o vazio', '[Em]teu riso no vidro, meu [Am]peito no frio'] },
      { id: 'v2', tipo: 'verso', nome: 'Verso 2', comp: 8, en: 2, linhas: ['[Am]O ônibus passa e [F]ninguém vai descer', 'o [C]fone repete a [G]mesma canção', 'a [Am]madrugada a[F]prendeu a esconder', 'o que eu [C]não disse na [G]estação'] },
      { id: 'pre2', tipo: 'pre', nome: 'Pré-refrão', comp: 4, en: 3, ref: 'pre1' },
      { id: 'r2', tipo: 'refrao', nome: 'Refrão', comp: 8, en: 5, ref: 'r1' },
      { id: 'ponte', tipo: 'ponte', nome: 'Ponte', comp: 8, en: 3, linhas: ['[Dm]E se amanhã for [Am]só mais um dia', '[Dm]eu volto a pintar a [E]mesma avenida', '[Dm]cada semáforo [Am]vira poesia', '[Dm]vermelho, amarelo, [E]verde, saída'] },
      { id: 'r3', tipo: 'refrao', nome: 'Refrão final', comp: 8, en: 5, ref: 'r1' },
      { id: 'outro', tipo: 'outro', nome: 'Outro', comp: 4, en: 1, ac: ['Am', 'F', 'Am', 'Am'] },
    ],
    versoes: [
      { id: 'agora', nome: 'Agora', q: 'não salva ainda', auto: false },
      { id: 'a1', nome: 'automática', q: 'hoje, 01:12', auto: true, mud: { r1: ['[F]Neon na garoa, [G]brilha e não vai', '[Em]tudo que é nosso es[Am]corre e não cai', '[F]Neon na garoa, a[G]cende o vazio', '[Em]teu riso no vidro, [Am]meu peito vazio'] } },
      { id: 'a2', nome: 'automática', q: 'ontem, 23:40', auto: true, mud: { v2: ['[Am]O ônibus passa e [F]ninguém quer descer', 'o [C]fone repete a [G]mesma canção', 'a [Am]noite aprendeu a [F]esconder', 'o que eu [C]não disse na [G]estação'] } },
      { id: 'n1', nome: '★ antes de mudar o refrão', q: '12/12', auto: false, mud: { r1: ['[F]Neon na garoa, [G]brilha e se vai', '[Em]tudo que é nosso [Am]escorre e se esvai', '[F]Neon na garoa, [G]clareia o vazio', '[Em]teu riso no vidro, [Am]meu peito vazio'] } },
      { id: 'a3', nome: 'automática', q: '10/12 (1 por dia)', auto: true, mud: { v1: ['[Am]A cidade desliga a [F]luz devagar', 'e o [C]neon pinta o chão de [G]outra cor', '[Am]guardei o teu nome [F]pra não acordar', 'no re[C]flexo da poça, o [G]mesmo calor'] } },
      { id: 'n2', nome: '★ primeira letra', q: '03/12', auto: false, mud: { v1: ['[Am]A luz da cidade [F]apaga devagar', 'o [C]neon é o sol que [G]sobrou', '[Am]e eu não quero [F]acordar', 'a [C]poça guardou o que [G]ficou'] } },
    ],
    rascunho: [['o neon é o único sol da madrugada', ''], ['semáforo como metrônomo da cidade', ''], ['título alternativo: Garoa Elétrica', 'fita de texto · ontem'], ['ponte em 6/8? testar', '']],
    refs: [
      { t: 'Nightcall', a: 'Kavinsky', s: 'spotify', tempo: 72, nota: 'o baixo pulsando em colcheias', et: 'baixo', bloco: 'v1', g: 'linear-gradient(135deg,#1b1f3b,#ff4fb0)' },
      { t: 'Pink + White', a: 'Frank Ocean', s: 'spotify', tempo: 48, nota: 'bateria seca e pequena, quase sem reverb', et: 'bateria', bloco: 'r1', g: 'linear-gradient(135deg,#f6c1d8,#7bc8f6)' },
      { t: 'Sina', a: 'Djavan', s: 'spotify', tempo: 31, nota: 'vozes dobradas abrindo no refrão', et: 'voz', bloco: 'r1', g: 'linear-gradient(135deg,#e9a23b,#5a2c0e)' },
      { t: 'Pad de synth no FL Studio do zero', a: 'YouTube', s: 'yt', tempo: 200, nota: 'o pad largo do refrão (Sytrus, unísono 7)', et: 'mix', bloco: null, g: 'linear-gradient(135deg,#222,#ff4d5e)' },
    ],
    checklist: {
      0: [['ideia gravada', 1]], 1: [['letra completa', 1], ['estrutura fechada', 1]], 2: [['bateria', 1], ['baixo', 1], ['pad e acordes', 1]],
      3: [['voz principal', 1], ['dobras do refrão', 1], ['backing vocals', 1]],
      4: [['níveis', 1], ['graves limpos', 1], ['voz na frente', 0], ['ouvido no fone e na caixa', 0], ['tirar o chiado da voz do verso 2', 0, 1]],
      5: [['−14 LUFS', 0], ['comparar com a referência', 0], ['capa', 0]], 6: [['exportar WAV final', 0]],
    },
    anexos: { 2: [['neon_v7.flp', 'drive'], ['samples usados', 'link']], 3: [['takes_voz_16-12.zip', 'drive']], 4: [['stems_mix2.zip', 'drive']] },
    paredes: [
      { id: 'madr', nome: 'Madrugada', cor: '#5b8cff', liga: 'EP Madrugada' },
      { id: 'capa', nome: 'Capa do EP', cor: '#ff4fb0', liga: 'EP Madrugada' },
      { id: 'tex', nome: 'Texturas', cor: '#34d27f' },
      { id: 'sem', nome: 'Sem parede', cor: '#a0a0a8' },
    ],
    mural: [
      { id: 'm1', p: 'madr', tipo: 'img', img: 'neon', leg: 'print · rua da Consolação', x: 4, y: 40, w: 230, r: -4, pino: '#ff4fb0' },
      { id: 'm2', p: 'madr', tipo: 'img', img: 'poca', leg: 'foto minha, 02:10', x: 30, y: 60, w: 200, r: 3, fita: 1 },
      { id: 'm3', p: 'madr', tipo: 'frase', txt: 'O poeta é um fingidor. Finge tão completamente que chega a fingir que é dor a dor que deveras sente.', fonte: 'Fernando Pessoa · Livros', src: 'livro', g: 'linear-gradient(#2b4c7e,#0f1d33)', x: 52, y: 36, w: 250, r: -2, pino: '#5b8cff' },
      { id: 'm4', p: 'madr', tipo: 'img', img: 'onibus', leg: 'ônibus 875A, janela', x: 74, y: 70, w: 210, r: 5, pino: '#ffb51f' },
      { id: 'm5', p: 'madr', tipo: 'cor', c: '#1b1f3b', x: 9, y: 400, w: 110, r: -6, pino: '#34d27f' },
      { id: 'm6', p: 'madr', tipo: 'cor', c: '#ff4fb0', x: 21, y: 430, w: 110, r: 4, pino: '#fff' },
      { id: 'm7', p: 'madr', tipo: 'link', t: 'Chuva em Tóquio à noite, 3 horas', s: 'youtube.com', g: 'linear-gradient(160deg,#0b1020,#3a2a6b 50%,#ff4fb0)', x: 34, y: 380, w: 240, r: -3, fita: 1 },
      { id: 'm8', p: 'madr', tipo: 'frase', txt: 'O mediador entre a cabeça e as mãos deve ser o coração.', fonte: 'Metrópolis (1927) · Filmes', src: 'filme', g: 'linear-gradient(#c8b27a,#4a3b16)', x: 60, y: 400, w: 230, r: 3, pino: '#ff4d5e' },
      { id: 'm9', p: 'madr', tipo: 'img', img: 'sol', leg: 'fim de tarde, laje', x: 80, y: 360, w: 170, r: -5, pino: '#d38bff' },
      { id: 'c1', p: 'capa', tipo: 'img', img: 'concreto', leg: 'parede do prédio', x: 6, y: 50, w: 260, r: -2, fita: 1 },
      { id: 'c2', p: 'capa', tipo: 'img', img: 'grao', leg: 'textura de filme', x: 38, y: 70, w: 220, r: 4, pino: '#ff4fb0' },
      { id: 'c3', p: 'capa', tipo: 'img', img: 'neon', leg: 'cor que eu quero', x: 66, y: 40, w: 230, r: -3, pino: '#5b8cff' },
      { id: 'c4', p: 'capa', tipo: 'frase', txt: 'capa só com tipografia grande e uma luz rosa', fonte: 'ideia minha', src: null, g: '', x: 20, y: 420, w: 230, r: 2, pino: '#ffb51f' },
      { id: 't1', p: 'tex', tipo: 'img', img: 'mar', leg: 'Ubatuba', x: 8, y: 60, w: 240, r: -3, pino: '#34d27f' },
      { id: 't2', p: 'tex', tipo: 'img', img: 'grao', leg: 'grão', x: 42, y: 80, w: 200, r: 5, fita: 1 },
      { id: 's1', p: 'sem', tipo: 'img', img: 'sol', leg: 'do Atalho · ontem', x: 10, y: 60, w: 200, r: -2, pino: '#a0a0a8' },
      { id: 's2', p: 'sem', tipo: 'link', t: 'Moodboard: capas de synthwave', s: 'pinterest.com', g: 'linear-gradient(135deg,#ff4fb0,#5b8cff)', x: 45, y: 90, w: 220, r: 3, fita: 1 },
    ],
  }
  const blocoDe = id => D.blocos.find(b => b.id === id)
  const linhasDe = b => (b.ref ? blocoDe(b.ref) : b).linhas
  const segundosBloco = (b, bpm, bat = 4) => b.comp * bat * 60 / bpm
  // acordes por compasso de cada bloco (2 compassos por linha; acorde dura até o próximo)
  function compassosDe(b) {
    if (b.ac) return b.ac
    const ls = linhasDe(b), por = b.comp / ls.length, out = []
    for (const l of ls) { const acs = lerLinha(l).filter(s => s.ac).map(s => s.ac); for (let k = 0; k < por; k++) out.push(acs[Math.min(acs.length - 1, Math.floor(k * acs.length / por))] || out[out.length - 1] || 'Am') }
    return out
  }

  // ================= SOM (Web Audio) =================
  let ctx = null, mestre = null
  function audio() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const comp = ctx.createDynamicsCompressor(); mestre = ctx.createGain(); mestre.gain.value = .8; mestre.connect(comp); comp.connect(ctx.destination) }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }
  const hz = m => 440 * 2 ** ((m - 69) / 12)
  let ruidoBuf = new WeakMap()
  function sint(c, out, { leve = false } = {}) {
    const ruido = () => { let b = ruidoBuf.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * .5, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ruidoBuf.set(c, b) } const s = c.createBufferSource(); s.buffer = b; return s }
    return {
      piano(m, t, dur = 1, vel = .5) {
        const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(900, t + dur + .8)
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .32, t + .006); g.gain.exponentialRampToValueAtTime(vel * .12, t + .35); g.gain.exponentialRampToValueAtTime(.0008, t + dur + 1)
        f.connect(g); g.connect(out)
        ;(leve ? [[1, 'triangle', 1], [2, 'sine', .35]] : [[1, 'triangle', 1], [2, 'sine', .35], [3, 'sine', .12], [4.01, 'sine', .05]]).forEach(([mul, tp, a]) => { const o = c.createOscillator(), og = c.createGain(); o.type = tp; o.frequency.value = hz(m) * mul; og.gain.value = a; o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 1.1) })
      },
      pad(ms, t, dur) {
        const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = .6
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + Math.min(.5, dur / 3)); g.gain.setValueAtTime(.07, t + dur - .1); g.gain.linearRampToValueAtTime(0, t + dur + .5)
        f.connect(g); g.connect(out)
        ms.forEach(m => [-7, 7].forEach(d => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .6) }))
      },
      baixo(m, t, dur) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = 380; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.06, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05) },
      bumbo(t, v = 1) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.95 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .38); o.connect(g); g.connect(out); o.start(t); o.stop(t + .4) },
      caixa(t, v = 1) { const s = ruido(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 1400; g.gain.setValueAtTime(.42 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + .22)
        const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 190; og.gain.setValueAtTime(.25 * v, t); og.gain.exponentialRampToValueAtTime(.001, t + .08); o.connect(og); og.connect(out); o.start(t); o.stop(t + .1) },
      chimbal(t, v = 1) { const s = ruido(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 7500; g.gain.setValueAtTime(.13 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + .06) },
      clique(t, forte) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = forte ? 1600 : 1050; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .03); o.connect(g); g.connect(out); o.start(t); o.stop(t + .04) },
    }
  }
  // agenda os eventos de um compasso: acordes + batida + metrônomo
  function compasso(s, ac, t, bpm, op, ant) {
    const b = 60 / bpm, v = voicing(ac, ant), dur = 4 * b
    if (op.piano !== false) {
      if (op.arpejo) { const seq = [...v.md, v.md[1] + 12, ...v.md.slice(1).reverse()].filter(Boolean); for (let k = 0; k < 8; k++) s.piano(seq[k % seq.length], t + k * b / 2, b * .9, .42) }
      else { v.md.forEach(n => s.piano(n, t, b * 1.8, .4)); v.md.forEach(n => s.piano(n, t + 2.5 * b, b * 1.2, .25)) }
      s.piano(v.me[0], t, dur * .95, .45)
    }
    if (op.pad) s.pad(v.md.map(n => n - 12), t, dur)
    if (op.baixo) { s.baixo(v.me[0], t, b * 1.4); s.baixo(v.me[0], t + 1.5 * b, b * .45); s.baixo(v.me[0], t + 2 * b, b * 1.8) }
    if (op.batida) { s.bumbo(t, op.forte || 1); s.bumbo(t + 1.5 * b, .6 * (op.forte || 1)); s.bumbo(t + 2.5 * b, .8 * (op.forte || 1)); s.caixa(t + b, op.forte || 1); s.caixa(t + 3 * b, op.forte || 1); for (let k = 0; k < 8; k++) s.chimbal(t + k * b / 2, k % 2 ? .6 : 1) }
    if (op.metro) for (let k = 0; k < 4; k++) s.clique(t + k * b, k === 0)
    return v.md
  }
  // tocador em laço com agendamento à frente
  function tocar({ acordes, bpm, op, aoAcorde, aoTempo, contar = 0 }) {
    const c = audio(), s = sint(c, mestre), b = 60 / bpm
    let t = c.currentTime + .08, i = 0, ant = null, vivo = true, batida = 0
    const fila = []
    if (contar) { for (let k = 0; k < contar; k++) { s.clique(t + k * b, k === 0); fila.push([t + k * b, () => aoTempo?.(k, true)]) } t += contar * b }
    const timer = setInterval(() => {
      if (!vivo) return
      while (t < c.currentTime + .25) {
        const ac = acordes[i % acordes.length]
        ant = compasso(s, ac, t, bpm, op, ant)
        const k = i % acordes.length; fila.push([t, () => aoAcorde?.(k, ac)])
        for (let j = 0; j < 4; j++) { const bb = batida++; fila.push([t + j * b, () => aoTempo?.(bb % 4, false)]) }
        t += 4 * b; i++
      }
      while (fila.length && fila[0][0] <= c.currentTime + .02) fila.shift()[1]()
      fila.sort((x, y) => x[0] - y[0])
    }, 20)
    return () => { vivo = false; clearInterval(timer); mestre.gain.setTargetAtTime(0, c.currentTime, .03); setTimeout(() => { mestre.gain.cancelScheduledValues(0); mestre.gain.value = .8 }, 160) }
  }
  const tocarAcorde = (a, ant) => { const c = audio(), s = sint(c, mestre), v = voicing(a, ant); v.md.forEach(n => s.piano(n, c.currentTime + .02, 1.2, .45)); s.piano(v.me[0], c.currentTime + .02, 1.4, .4); return v.md }
  // mixes de exemplo renderizados de verdade (OfflineAudioContext), para o A/B
  const cacheMix = {}
  async function renderMix(qual, bpm = 92) {
    if (cacheMix[qual]) return cacheMix[qual]
    // Renderiza cada bloco diferente uma vez (refrões repetidos reaproveitam) e emenda: rápido mesmo em celular.
    const b = 60 / bpm, sr = 16000, mix = qual === 'mix2', partes = {}
    async function bloco(bl) {
      const chave = (bl.ref || bl.id) + ':' + bl.en + ':' + bl.tipo; if (partes[chave]) return partes[chave]
      const acs = compassosDe(bl), dur = acs.length * 4 * b, oc = new OfflineAudioContext(1, Math.ceil((dur + 1) * sr), sr)
      const out = oc.createGain(); out.gain.value = .7; out.connect(oc.destination); const s = sint(oc, out, { leve: true }); let ant = null
      acs.forEach((a, k) => { const en = bl.en; ant = compasso(s, a, k * 4 * b, bpm, { piano: true, arpejo: bl.tipo === 'verso', pad: mix ? en >= 3 : en >= 4, baixo: en >= 2, batida: en >= 2 && bl.tipo !== 'outro', forte: mix ? .9 : .6 + en * .06 }, ant) })
      return (partes[chave] = oc.startRendering().then(buf => ({ buf, dur })))
    }
    const rs = await Promise.all(D.blocos.map(bloco)), total = rs.reduce((t, r) => t + r.dur, 0) + 1.6
    const fim = new AudioBuffer({ numberOfChannels: 1, length: Math.ceil(total * sr), sampleRate: sr }), d = fim.getChannelData(0)
    let t = .1; rs.forEach(r => { const x = r.buf.getChannelData(0), o = Math.round(t * sr); for (let i = 0; i < x.length && o + i < d.length; i++) d[o + i] += x[i]; t += r.dur })
    cacheMix[qual] = fim; return fim
  }
  function picos(buf, n = 600) {
    const d = buf.getChannelData(0), p = new Float32Array(n), passo = Math.floor(d.length / n)
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * passo; j < (i + 1) * passo; j += 8) { const v = Math.abs(d[j]); if (v > m) m = v } p[i] = m }
    const mx = Math.max(...p) || 1; return p.map(v => v / mx)
  }
  function desenharOnda(cv, pk, { cor = '#ff4fb0', ate = 1, de = 0 } = {}) {
    const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr
    const g = cv.getContext('2d'), w = cv.width, h = cv.height, n = pk.length; g.clearRect(0, 0, w, h)
    const suave = getComputedStyle(cv).getPropertyValue('--suave') || '#888'
    for (let i = 0; i < n; i++) { const x = i / n * w, a = Math.max(1, pk[i] * h * .42), dentro = i / n >= de && i / n <= ate
      g.fillStyle = dentro ? cor : suave; g.globalAlpha = dentro ? 1 : .35; g.fillRect(x, h / 2 - a, Math.max(1, w / n - 1), a * 2) }
    g.globalAlpha = 1
  }
  // WAV de verdade a partir do áudio (para o FL)
  function wav(buf) {
    const n = buf.length, ch = buf.numberOfChannels, sr = buf.sampleRate, dv = new DataView(new ArrayBuffer(44 + n * ch * 2))
    const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)))
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true)
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true)
    const cs = [...Array(ch)].map((_, i) => buf.getChannelData(i)); let o = 44
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, cs[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2 }
    return new Blob([dv], { type: 'audio/wav' })
  }

  // ================= DETECÇÃO DE TOM E BPM NO APARELHO =================
  // Croma por Goertzel (notas E2–B5) + perfis de Krumhansl; BPM por autocorrelação dos ataques.
  const KR_MAI = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KR_MEN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
  function mono(buf, alvo = 11025) {
    const passo = Math.max(1, Math.round(buf.sampleRate / alvo)), n = Math.floor(buf.length / passo), out = new Float32Array(n), cs = [...Array(buf.numberOfChannels)].map((_, i) => buf.getChannelData(i))
    for (let i = 0; i < n; i++) { let s = 0; for (const c of cs) for (let j = 0; j < passo; j++) s += c[i * passo + j] || 0; out[i] = s / (passo * cs.length) }
    return { d: out, sr: buf.sampleRate / passo }
  }
  function detectarTom(buf) {
    const { d, sr } = mono(buf), N = 2048, croma = new Float64Array(12)
    for (let ini = 0; ini + N < d.length; ini += N) {
      let en = 0; for (let i = 0; i < N; i += 4) en += d[ini + i] ** 2; if (en < 1e-4) continue
      for (let m = 40; m <= 83; m++) {
        const k = 2 * Math.cos(2 * Math.PI * hz(m) / sr); let s1 = 0, s2 = 0
        for (let i = 0; i < N; i++) { const s0 = d[ini + i] + k * s1 - s2; s2 = s1; s1 = s0 }
        croma[m % 12] += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2))
      }
    }
    const corr = (a, b) => { const ma = a.reduce((s, x) => s + x) / 12, mb = b.reduce((s, x) => s + x) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2 } return n / Math.sqrt(da * db || 1) }
    const r = []
    for (let t = 0; t < 12; t++) { const rot = [...croma.slice(t), ...croma.slice(0, t)]; r.push({ tom: { n: SUST[t], m: false }, c: corr(rot, KR_MAI) }, { tom: { n: SUST[t], m: true }, c: corr(rot, KR_MEN) }) }
    r.sort((a, b) => b.c - a.c)
    const fixa = t => ({ n: nomeNota(pc(t.n), nomeTom(t)), m: t.m })
    return { tom: fixa(r[0].tom), alt: fixa(r[1].tom), conf: Math.max(0, Math.min(1, (r[0].c - r[1].c) * 6 + .35)) }
  }
  function detectarBpm(buf) {
    const { d, sr } = mono(buf), H = 256, env = []
    for (let i = 0; i + H < d.length; i += H) { let e = 0; for (let j = 0; j < H; j++) e += d[i + j] ** 2; env.push(Math.log(1e-6 + e)) }
    const on = env.map((e, i) => Math.max(0, e - (env[i - 1] ?? e))), fps = sr / H
    let melhor = 0, bpm = null, soma = 0
    for (let b = 60; b <= 180; b += .5) { const lag = fps * 60 / b, L = Math.floor(lag); let s = 0; for (let i = 0; i + lag + 1 < on.length; i++) { const f = lag - L; s += on[i] * (on[i + L] * (1 - f) + on[i + L + 1] * f) } soma += s; if (s > melhor) { melhor = s; bpm = b } }
    const media = soma / 241, forte = melhor / (media || 1)
    if (forte < 1.25) return { bpm: null, conf: 0 }
    let r = Math.round(bpm); if (r < 70) r *= 2; if (r > 165) r = Math.round(r / 2)
    return { bpm: r, conf: Math.min(1, (forte - 1) / 1.5) }
  }
  // ideia de exemplo (quando não há microfone): teclado em Mi menor, 96 BPM, com palmas
  async function ideiaExemplo() {
    const bpm = 96, b = 60 / bpm, acs = ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'], sr = 22050, oc = new OfflineAudioContext(1, Math.ceil((acs.length * 4 * b + 1) * sr), sr)
    const out = oc.createGain(); out.gain.value = .8; out.connect(oc.destination); const s = sint(oc, out); let ant = null
    acs.forEach((a, k) => { ant = compasso(s, a, .05 + k * 4 * b, bpm, { piano: true, arpejo: true, batida: true, forte: .7 }, ant) })
    return oc.startRendering()
  }

  // ================= DESENHOS: fitas e imagens do mural =================
  function cassete(f, { estilo = 'claro', larg = 240 } = {}) {
    const h = Math.round(larg * .64), cor = f.cor || '#888', escuro = estilo === 'escuro'
    const corpo = escuro ? '#1c1c1f' : estilo === 'transp' ? '#d9d9de' : '#2a2a2e'
    const tom = f.tom ? f.tom.replace('?', '') : '', det = f.tomDet || f.bpmDet
    return `<svg class="cassete" viewBox="0 0 240 154" width="${larg}" height="${h}" role="img" aria-label="Fita ${esc(f.t)}">
      <rect x="2" y="2" width="236" height="150" rx="10" fill="${corpo}"/>
      ${estilo === 'transp' ? '<rect x="2" y="2" width="236" height="150" rx="10" fill="#fff" opacity=".35"/>' : ''}
      <circle cx="12" cy="12" r="3" fill="#0006"/><circle cx="228" cy="12" r="3" fill="#0006"/><circle cx="12" cy="142" r="3" fill="#0006"/><circle cx="228" cy="142" r="3" fill="#0006"/>
      <rect x="16" y="14" width="208" height="86" rx="5" fill="${cor}"/>
      <rect x="16" y="14" width="208" height="16" fill="#0002"/>
      <text x="24" y="26" font-family="Archivo,system-ui" font-size="10" font-weight="900" font-style="italic" fill="#000a">${f.origem === 'whats' ? 'WHATSAPP' : f.origem === 'importada' ? 'IMPORTADA' : 'NUCLEUS'} · ${esc(f.quando)}</text>
      <text x="24" y="50" font-family="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" font-size="${f.t.length > 22 ? 12 : 15}" font-weight="700" fill="#111">${esc(f.t.length > 30 ? f.t.slice(0, 29) + '…' : f.t)}</text>
      <rect x="58" y="58" width="124" height="34" rx="17" fill="#111"/>
      <rect x="92" y="64" width="56" height="22" rx="3" fill="#3a2a22" opacity=".85"/>
      <g class="roda"><circle cx="75" cy="75" r="12" fill="#fff"/><circle cx="75" cy="75" r="5" fill="#111"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="74" y="64" width="2" height="5" fill="#111" transform="rotate(${a} 75 75)"/>`).join('')}</g>
      <g class="roda"><circle cx="165" cy="75" r="12" fill="#fff"/><circle cx="165" cy="75" r="5" fill="#111"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="164" y="64" width="2" height="5" fill="#111" transform="rotate(${a} 165 75)"/>`).join('')}</g>
      <path d="M50 152 l10 -36 h120 l10 36" fill="${escuro ? '#111' : '#0003'}"/>
      <text x="22" y="134" font-family="Archivo,system-ui" font-size="13" font-weight="900" fill="${escuro || estilo !== 'transp' ? '#fff' : '#111'}">${f.dur ? fmt(f.dur) : ''}</text>
      ${tom ? `<rect x="150" y="118" width="${f.bpm ? 36 : 70}" height="22" rx="5" fill="none" stroke="${cor}" stroke-width="2" ${f.tomDet ? 'stroke-dasharray="4 3"' : ''}/><text x="${f.bpm ? 168 : 185}" y="134" text-anchor="middle" font-family="Archivo" font-size="12" font-weight="900" fill="${cor}">${esc(tom)}</text>` : ''}
      ${f.bpm ? `<rect x="190" y="118" width="36" height="22" rx="5" fill="none" stroke="${cor}" stroke-width="2" ${f.bpmDet ? 'stroke-dasharray="4 3"' : ''}/><text x="208" y="134" text-anchor="middle" font-family="Archivo" font-size="12" font-weight="900" fill="${cor}">${f.bpm}</text>` : ''}
      ${!tom && !f.bpm ? '' : ''}${det ? '' : ''}
    </svg>`
  }
  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }
  const IMGS = {}
  function imagem(tipo, w = 360, h = 260) {
    const k = tipo + w + 'x' + h; if (IMGS[k]) return IMGS[k]
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), r = rnd(tipo.length * 977 + w)
    const grad = (cs, x0 = 0, y0 = 0, x1 = 0, y1 = h) => { const gr = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => gr.addColorStop(i / (cs.length - 1), c)); return gr }
    if (tipo === 'neon' || tipo === 'onibus') {
      g.fillStyle = grad(['#070a1a', '#141a3a', '#1b1030']); g.fillRect(0, 0, w, h)
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${20 + r() * 30},${20 + r() * 30},${50 + r() * 50},.9)`; g.fillRect(i * w / 8 - 10, h * (.25 + r() * .3), w / 8 + 4, h) }
      const neons = tipo === 'neon' ? ['#ff4fb0', '#2de1ff', '#ff4fb0', '#ffd23f'] : ['#ffb347', '#ffb347', '#ff8a3d']
      for (let i = 0; i < (tipo === 'neon' ? 6 : 10); i++) { const c = neons[i % neons.length], x = r() * w * .9, y = h * (.2 + r() * .4); g.shadowColor = c; g.shadowBlur = 18; g.fillStyle = c
        if (tipo === 'neon') g.fillRect(x, y, 30 + r() * 60, 8 + r() * 10); else g.fillRect(i * w / 10 + 4, h * .45, w / 12, h * .16) }
      g.shadowBlur = 0
      const chao = g.createLinearGradient(0, h * .72, 0, h); chao.addColorStop(0, '#0b0e22'); chao.addColorStop(1, '#05060f'); g.fillStyle = chao; g.fillRect(0, h * .72, w, h)
      for (let i = 0; i < 14; i++) { g.fillStyle = [neons[i % neons.length]] + '55'; g.fillRect(r() * w, h * (.75 + r() * .22), 20 + r() * 50, 2 + r() * 3) }
    } else if (tipo === 'poca') {
      g.fillStyle = grad(['#10121c', '#1d2030']); g.fillRect(0, 0, w, h)
      for (let i = 0; i < 16; i++) { const c = ['#ff4fb0', '#2de1ff', '#ffd23f', '#5b8cff'][i % 4]; g.globalAlpha = .25 + r() * .35; g.fillStyle = c; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 70, 4 + r() * 12, 0, 0, 7); g.fill() }
      g.globalAlpha = 1
    } else if (tipo === 'concreto' || tipo === 'grao') {
      g.fillStyle = tipo === 'concreto' ? '#8b8d90' : '#b59a7a'; g.fillRect(0, 0, w, h)
      const id = g.getImageData(0, 0, w, h); for (let i = 0; i < id.data.length; i += 4) { const n = (r() - .5) * (tipo === 'grao' ? 70 : 50); id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n } g.putImageData(id, 0, 0)
      if (tipo === 'concreto') { g.strokeStyle = '#3a3c40'; g.lineWidth = 1.5; for (let k = 0; k < 4; k++) { g.beginPath(); let x = r() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (r() - .5) * 30; y += 12 + r() * 20; g.lineTo(x, y) } g.stroke() } g.fillStyle = '#ff4fb055'; g.fillRect(w * .6, h * .1, w * .3, h * .2) }
      else { g.fillStyle = '#ff4fb033'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a1066'; g.fillRect(0, h * .8, w, h * .2) }
    } else if (tipo === 'sol') {
      g.fillStyle = grad(['#2b1055', '#d53369', '#ff9a3d', '#ffd27a']); g.fillRect(0, 0, w, h)
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(w * .62, h * .62, h * .16, 0, 7); g.fill()
      g.fillStyle = '#1a0b2e'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (.72 + Math.sin(x / 40) * .04 + r() * .05)); g.lineTo(w, h); g.fill()
    } else if (tipo === 'mar') {
      g.fillStyle = grad(['#9fe3ff', '#3fb6c9', '#0f5d73']); g.fillRect(0, 0, w, h)
      g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; for (let k = 0; k < 9; k++) { g.beginPath(); const y = h * (.45 + k * .06); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 18 + k) * 3); g.stroke() }
      g.fillStyle = '#f0d9a8'; g.fillRect(0, h * .9, w, h * .1)
    }
    IMGS[k] = cv; return cv
  }
  // paleta de 5 cores calculada no aparelho (k-médias simples)
  function paleta(cv, k = 5) {
    const t = document.createElement('canvas'); t.width = t.height = 48; const g = t.getContext('2d'); g.drawImage(cv, 0, 0, 48, 48)
    const d = g.getImageData(0, 0, 48, 48).data, px = []; for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]])
    let cs = Array.from({ length: k }, (_, i) => px[Math.floor((i + .5) * px.length / k)].slice())
    for (let it = 0; it < 10; it++) { const s = cs.map(() => [0, 0, 0, 0]); for (const p of px) { let b = 0, bd = 1e9; cs.forEach((c, j) => { const dd = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (dd < bd) { bd = dd; b = j } }); s[b][0] += p[0]; s[b][1] += p[1]; s[b][2] += p[2]; s[b][3]++ } cs = cs.map((c, j) => s[j][3] ? [s[j][0] / s[j][3], s[j][1] / s[j][3], s[j][2] / s[j][3], s[j][3]] : [...c.slice(0, 3), 0]) }
    const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
    return cs.sort((a, b) => b[3] - a[3]).map(c => ({ hex: hex(c), peso: c[3], sat: Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) }))
  }

  // ================= NAVEGAÇÃO =================
  const TELAS = window.DIRECAO?.telas || [['mesa', 'Mesa'], ['fitas', 'Fitas'], ['gravar', 'Gravar'], ['musica', 'Música'], ['mural', 'Mural']]
  const ABAS = [['mesa', 'Mesa', 'mesa'], ['fitas', 'Fitas', 'fita'], ['gravar', 'Gravar', 'rec'], ['musica', 'Música', 'musica'], ['mural', 'Mural', 'mural']]
  let atual = ''
  function ir(t) {
    if (t === 'palco') { if (atual !== 'musica') ir('musica'); ES.palco?.abrir(); return }
    if (!$(`.tela[data-tela="${t}"]`)) t = 'mesa'
    atual = t
    $$('.tela').forEach(s => s.classList.toggle('on', s.dataset.tela === t))
    $$('[data-ir-barra]').forEach(b => b.setAttribute('aria-pressed', b.dataset.irBarra === t))
    $$('.abas button').forEach(b => b.classList.toggle('on', b.dataset.ir === t))
    $$('.trilho a[data-ir]').forEach(b => b.classList.toggle('on', b.dataset.ir === t))
    if (history.replaceState) history.replaceState(null, '', '#' + t)
    $('.miolo')?.scrollTo(0, 0)
    document.dispatchEvent(new CustomEvent('tela', { detail: t }))
    const f = $('.palco-ip iframe'); if (f?.contentWindow?.ES) f.contentWindow.ES.ir(t)
  }

  // ================= COMPONENTES DA MÚSICA ABERTA =================
  // Estado da música aberta, compartilhado entre letra, teclado, campo, tocador, estrutura e palco.
  const M = { semi: 0, graus: false, cifra: true, ac: 'Am', ant: null, palavra: 'devagar', versao: 'agora', desl: {}, bloco: 'v1', parar: null }
  const ouvintes = new Set(), mudou = () => ouvintes.forEach(f => f())
  const tomAtual = () => M.semi ? transporTom(D.musicas[0].tom, M.semi) : D.musicas[0].tom
  const acView = a => M.graus ? romanoDe(transpor(a, M.semi, nomeTom(tomAtual())), tomAtual()) : transpor(a, M.semi, nomeTom(tomAtual()))

  function letra(el) {
    let pop = null
    function render() {
      const tom = D.musicas[0].tom, letras = []
      el.classList.toggle('sem-cifra', !M.cifra)
      el.innerHTML = D.blocos.map(b => {
        const [tn, cor] = TIPOS[b.tipo]
        if (b.ac) return `<section class="bloco-l" data-bloco="${b.id}" style="--bc:${cor}"><header><span class="tag">${b.nome}</span><span class="peq suave">${b.comp} compassos · instrumental</span></header>
          <div class="prog">${b.ac.map(a => `<span data-ac="${a}" style="cursor:pointer">${esc(acView(a))}</span>`).join('')}</div></section>`
        if (b.ref) return `<section class="bloco-l repete" data-bloco="${b.id}" style="--bc:${cor}"><header><span class="tag">${b.nome}</span><span class="peq suave">repete o ${blocoDe(b.ref).nome.toLowerCase()} · mudou lá, muda aqui</span></header><div class="linhas"></div></section>`
        // rimas do bloco
        const ls = b.linhas, fins = ls.map(l => { const ws = textoPuro(l).match(/[A-Za-zÀ-ÿ]+/g) || []; return ws[ws.length - 1] || '' })
        const rs = fins.map(rimaDe), letraDe = [], corDe = [], tipoDe = []; let prox = 0
        rs.forEach((r, i) => {
          const j = rs.findIndex((x, k) => k < i && x.perf === r.perf && r.perf)
          const jt = rs.findIndex((x, k) => k !== i && x.toa === r.toa && r.toa && x.perf !== r.perf)
          const par = rs.some((x, k) => k !== i && x.perf === r.perf && r.perf)
          if (j >= 0) { letraDe[i] = letraDe[j]; corDe[i] = corDe[j]; tipoDe[i] = 'rima' }
          else { letraDe[i] = String.fromCharCode(65 + prox); corDe[i] = COR_RIMA[(letras.length + prox) % COR_RIMA.length]; tipoDe[i] = par ? 'rima' : jt >= 0 ? 'toante' : ''; prox++ }
        })
        letras.push(...letraDe)
        const ms = ls.map((l, i) => metrica(l, M.desl[b.id + i])), moda = ms.map(m => m.poe).sort((a, b) => a - b)[Math.floor(ms.length / 2)]
        return `<section class="bloco-l" data-bloco="${b.id}" style="--bc:${cor}"><header><span class="tag">${b.nome}</span><span class="peq suave">${b.comp} compassos · esquema ${letraDe.join('')}</span></header>
          <div class="linhas">${ls.map((l, i) => {
            const segs = lerLinha(l), ultimo = fins[i]; let pos = 0, wi = 0
            const corpo = segs.map(s => {
              const p0 = pos; pos += s.tx.length
              const tx = esc(s.tx).replace(/[A-Za-zÀ-ÿ]+/g, w => { const ehUlt = w === ultimo && pos >= textoPuro(l).length - ultimo.length - 1 && segs[segs.length - 1] === s
                const cls = ehUlt && tipoDe[i] ? ` ${tipoDe[i]}` : ''; return `<span class="pal${cls}" data-w="${esc(w)}" data-pos="${p0 + s.tx.indexOf(w)}" style="--rc:${corDe[i]}">${w}</span>` })
              return `<span class="seg-l"><span class="ac" data-ac="${esc(s.ac)}" data-pos="${p0}">${s.ac ? esc(acView(s.ac)) : '&nbsp;'}</span><span class="tx">${tx || '&nbsp;'}</span></span>`
            }).join('')
            const m = ms[i]
            return `<div class="linha-l" data-l="${b.id}:${i}"><div class="texto-l">${corpo}</div>
              <span class="silabas${Math.abs(m.poe - moda) >= 3 ? ' fora' : ''}" data-div="${b.id}:${i}" title="Sílabas poéticas (gramaticais). Tocar mostra a divisão."><b>${m.poe}</b> (${m.gram})</span>
              <span class="esquema" style="--rc:${tipoDe[i] ? corDe[i] : 'var(--suave)'}">${letraDe[i]}</span></div>`
          }).join('')}</div></section>`
      }).join('')
    }
    el.addEventListener('click', e => {
      const ac = e.target.closest('[data-ac]'), dv = e.target.closest('[data-div]'), el2 = e.target.closest('[data-el]'), w = e.target.closest('.pal')
      if (el2) { const [bid, i] = el2.closest('.divisao').dataset.para.split(':'); const k = bid + i; M.desl[k] ??= new Set(); const n = +el2.dataset.el; M.desl[k].has(n) ? M.desl[k].delete(n) : M.desl[k].add(n); render(); abrirDivisao(bid, +i); return }
      if (ac && ac.dataset.ac) { M.ac = ac.dataset.ac; M.ant = tocarAcorde(transpor(M.ac, M.semi, nomeTom(tomAtual())), M.ant); mudou(); return }
      if (dv) { const [bid, i] = dv.dataset.div.split(':'); abrirDivisao(bid, +i); return }
      if (ac && !ac.dataset.ac && ac.dataset.pos) { paletaAcordes(ac, ac.closest('.linha-l').dataset.l, +ac.dataset.pos); return }
      if (w) { M.palavra = w.dataset.w; mudou(); return }
      const b = e.target.closest('[data-bloco]'); if (b) { M.bloco = b.dataset.bloco; mudou() }
    })
    function abrirDivisao(bid, i) {
      $$('.divisao', el).forEach(x => x.remove())
      const b = blocoDe(bid), m = metrica(b.linhas[i], M.desl[bid + i]), lin = $(`[data-l="${bid}:${i}"]`, el)
      lin.insertAdjacentHTML('afterend', `<div class="divisao" data-para="${bid}:${i}">${divisao(m)} → <b>${m.poe} poéticas</b> (para na última tônica${m.resto ? `, sem as ${m.resto} átonas do fim` : ''}) · ${m.gram} gramaticais</div>`)
    }
    function paletaAcordes(alvo, chave, pos) {
      pop?.remove(); const [bid, i] = chave.split(':'), tom = D.musicas[0].tom
      pop = document.createElement('div'); pop.className = 'paleta-ac'
      const cp = campo(tom), r = alvo.getBoundingClientRect(), base = el.getBoundingClientRect()
      pop.innerHTML = `<div class="entre"><span class="rot">Acorde em “${esc(alvo.dataset.w || '…')}”</span><button class="btn s peq" data-f>${icone('x')}</button></div>
        <div class="g">${cp.map(g => `<button data-pa="${g.ac}" style="--fc:var(--f-${g.f})">${esc(acView(g.ac))}</button>`).join('')}</div>
        <div class="g">${['A7', 'Dm7', 'Fmaj7', 'Gsus4', 'C/E', 'Bb'].map(a => `<button data-pa="${a}">${esc(acView(a))}</button>`).join('')}<button data-pa="">tirar</button></div>
        <span class="peq suave">No PC também dá para digitar [Am] no texto.</span>`
      el.style.position = 'relative'; el.append(pop)
      pop.style.left = Math.max(0, Math.min(r.left - base.left, base.width - 300)) + 'px'; pop.style.top = (r.bottom - base.top + 6) + 'px'
      pop.onclick = e => { e.stopPropagation(); const p = e.target.closest('[data-pa]'); if (e.target.closest('[data-f]')) { pop.remove(); return } if (!p) return
        const bl = blocoDe(bid); bl.linhas[+i] = porAcorde(bl.linhas[+i], pos, p.dataset.pa); pop.remove(); render(); if (p.dataset.pa) { M.ac = p.dataset.pa; mudou() } aviso(p.dataset.pa ? `${acView(p.dataset.pa)} em “${alvo.dataset.w || 'aqui'}”` : 'Acorde tirado') }
    }
    document.addEventListener('click', e => { if (pop && !pop.contains(e.target) && !e.target.closest('.pal,.ac')) pop.remove() })
    ouvintes.add(render); render()
    return { render }
  }

  function teclado(el) {
    function render() {
      const a = transpor(M.ac, M.semi, nomeTom(tomAtual())), v = voicing(a, M.ant), lo = 36, hi = 77
      const brancas = [], pretas = []; let x = 0
      for (let m = lo; m <= hi; m++) { const p = m % 12; if ([1, 3, 6, 8, 10].includes(p)) pretas.push([m, x - 7]); else { brancas.push([m, x]); x += 22 } }
      const on = m => v.md.includes(m) ? 'md' : v.me.includes(m) ? 'me' : ''
      const corDe = k => k === 'md' ? 'var(--estudio)' : k === 'me' ? '#5b8cff' : null
      el.innerHTML = `<div class="entre" style="margin-bottom:8px"><span><b style="font:italic 900 28px/1 Archivo">${esc(acView(M.ac))}</b> <span class="suave peq">${v.md.map(m => nomeNota(m, nomeTom(tomAtual()))).join(' · ')} · baixo ${nomeNota(v.me[0], nomeTom(tomAtual()))}</span></span>
        <span class="leg-f"><span><i style="--fc:var(--estudio)"></i>mão direita</span><span><i style="--fc:#5b8cff"></i>mão esquerda</span></span></div>
        <svg viewBox="0 0 ${x} 110" role="img" aria-label="Teclado com ${esc(a)}">
        ${brancas.map(([m, bx]) => `<rect x="${bx + .5}" y="0" width="21" height="108" rx="3" fill="${corDe(on(m)) || '#fff'}" stroke="#0005"/>${m === 60 ? `<text x="${bx + 11}" y="100" text-anchor="middle" font-size="8" fill="#0008">C4</text>` : ''}`).join('')}
        ${pretas.map(([m, bx]) => `<rect x="${bx + 1}" y="0" width="13" height="66" rx="2" fill="${corDe(on(m)) || '#111'}"/>`).join('')}
        </svg><p class="peq suave" style="margin:6px 0 0">Inversão mais perto do acorde anterior, para a mão andar pouco.</p>`
    }
    ouvintes.add(render); render()
  }

  function campoH(el) {
    function render() {
      const tom = tomAtual(), cp = campo(tom), a = transpor(M.ac, M.semi, nomeTom(tom)), g = grauDe(a, tom), dep = depoisDe(a, tom)
      el.innerHTML = `<div class="entre" style="margin-bottom:8px"><span class="rot">Campo harmônico de ${tomPT(tom)}</span>
        <span class="lin"><button class="btn s peq" data-t="-1">${icone('menos')}</button><b class="num">${M.semi > 0 ? '+' : ''}${M.semi}</b><button class="btn s peq" data-t="1">${icone('mais')}</button><span class="peq suave">transpor</span></span></div>
        <div class="campo">${cp.map(x => `<button data-ac="${x.ac}" class="${g && g.ac === x.ac ? 'on' : ''}" style="--fc:var(--f-${x.f})"><b>${esc(M.graus ? x.rom : x.ac)}</b><small>${M.graus ? x.ac : x.rom}${x.extra ? ' ·h' : ''}</small></button>`).join('')}</div>
        <div class="leg-f" style="margin:8px 0"><span><i style="--fc:var(--f-casa)"></i>casa (repouso)</span><span><i style="--fc:var(--f-pass)"></i>passagem</span><span><i style="--fc:var(--f-tens)"></i>tensão (pede para voltar)</span><span><i style="--fc:var(--f-fora)"></i>fora do tom</span></div>
        <div class="depois"><span class="suave">${g ? `Depois de <b>${esc(a)}</b> costuma vir:` : `<b>${esc(a)}</b> está fora do tom: tudo bem, é uma cor diferente.`}</span>${dep.map(x => `<button data-ac="${x.ac}" style="--fc:var(--f-${x.f})">${esc(x.ac)}</button>`).join('')}</div>`
    }
    el.addEventListener('click', e => {
      const t = e.target.closest('[data-t]'); if (t) { M.semi += +t.dataset.t; if (M.semi > 6) M.semi -= 12; if (M.semi < -6) M.semi += 12; mudou(); aviso(`Transposto para ${tomPT(tomAtual())}`); return }
      const b = e.target.closest('[data-ac]'); if (b) { const tom = tomAtual(); M.ac = transpor(b.dataset.ac, -M.semi, nomeTom(D.musicas[0].tom)); M.ant = tocarAcorde(b.dataset.ac, M.ant); mudou(); void tom }
    })
    ouvintes.add(render); render()
  }

  function tocador(el) {
    const op = { arpejo: false, pad: true, batida: true, metro: false, baixo: true }
    function acordesDoBloco() { const b = blocoDe(M.bloco) || D.blocos[1]; return compassosDe(b) }
    function render() {
      const b = blocoDe(M.bloco) || D.blocos[1], acs = acordesDoBloco()
      el.innerHTML = `<div class="tocador"><button class="play" data-play aria-label="Tocar">${icone(M.parar ? 'stop' : 'play')}</button>
        <div style="flex:1;min-width:160px"><div class="rot">${esc(b.nome)} · ${D.musicas[0].bpm} BPM · em laço</div><div class="prog" data-prog>${acs.map(a => `<span>${esc(acView(a))}</span>`).join('')}</div></div></div>
        <div class="lin" style="margin-top:10px"><div class="seg"><button data-m="bloco" class="${op.arpejo ? '' : 'on'}">Bloco</button><button data-m="arpejo" class="${op.arpejo ? 'on' : ''}">Arpejo</button></div>
        <button class="btn s peq" data-op="pad" aria-pressed="${op.pad}">Pad</button><button class="btn s peq" data-op="batida" aria-pressed="${op.batida}">Batida</button><button class="btn s peq" data-op="baixo" aria-pressed="${op.baixo}">Baixo</button><button class="btn s peq" data-op="metro" aria-pressed="${op.metro}">Metrônomo</button></div>
        <p class="peq suave" style="margin:8px 0 0">Piano de amostras livres (Salamander, CC-BY) no app; aqui, um piano sintetizado.</p>`
    }
    function iniciar() {
      M.parar?.(); const acs = acordesDoBloco().map(a => transpor(a, M.semi, nomeTom(tomAtual())))
      M.parar = tocar({ acordes: acs, bpm: D.musicas[0].bpm, op, aoAcorde: (k, a) => { $$('[data-prog] span', el).forEach((s, i) => s.classList.toggle('agora', i === k)); M.ac = transpor(a, -M.semi, nomeTom(D.musicas[0].tom)); ouvintes.forEach(f => f !== render && f()) } })
      render()
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-play]')) { if (M.parar) { M.parar(); M.parar = null; render() } else iniciar(); return }
      const m = e.target.closest('[data-m]'); if (m) { op.arpejo = m.dataset.m === 'arpejo'; M.parar ? iniciar() : render(); return }
      const o = e.target.closest('[data-op]'); if (o) { op[o.dataset.op] = !op[o.dataset.op]; M.parar ? iniciar() : render() }
    })
    let ultBloco = M.bloco
    ouvintes.add(() => { if (M.bloco !== ultBloco) { ultBloco = M.bloco; M.parar ? iniciar() : render() } })
    render()
  }

  function estrutura(el, { alto = 150, vertical = false } = {}) {
    const bpm = D.musicas[0].bpm
    function render() {
      const total = D.blocos.reduce((s, b) => s + b.comp, 0)
      if (vertical) {
        const H = 620, W = 170; let y = 0, t = 0; const pts = []
        const rects = D.blocos.map(b => { const h = b.comp / total * H, [, cor] = TIPOS[b.tipo], r = `<g class="bl${M.bloco === b.id ? ' sel' : ''}" data-b="${b.id}"><rect x="0" y="${y + 1}" width="74" height="${h - 2}" rx="6" fill="${cor}"/><text x="8" y="${y + 15}" font-size="11" font-weight="900" font-style="italic" fill="#000">${esc(b.nome.toUpperCase())}</text><text x="8" y="${y + 28}" font-size="10" fill="#000a">${fmt(t)} · ${b.comp}c</text></g>`
          pts.push([84 + b.en / 5 * 80, y + h / 2]); y += h; t += segundosBloco(b, bpm); return r })
        el.innerHTML = `<svg viewBox="0 0 ${W} ${H + 20}">${rects.join('')}<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ')}" fill="none" stroke="var(--tinta)" stroke-width="2.5" stroke-linejoin="round"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--estudio)"/>`).join('')}<text x="84" y="${H + 16}" font-size="10" fill="var(--suave)">energia →</text><text x="0" y="${H + 16}" font-size="10" fill="var(--suave)">${fmt(t)} no total</text></svg>`
        return
      }
      const W = 1000, topo = 54; let x = 0, t = 0; const pts = []
      const rects = D.blocos.map(b => { const w = b.comp / total * W, [, cor] = TIPOS[b.tipo]
        const r = `<g class="bl${M.bloco === b.id ? ' sel' : ''}" data-b="${b.id}"><rect x="${x + 1}" y="${topo}" width="${w - 2}" height="${alto - topo - 20}" rx="6" fill="${cor}"/>
          <text x="${x + 7}" y="${topo + 17}" font-size="12" font-weight="900" font-style="italic" fill="#000">${esc(w > 70 ? b.nome.toUpperCase() : b.nome.slice(0, 3).toUpperCase())}</text>
          <text x="${x + 7}" y="${topo + 32}" font-size="11" fill="#000b">${b.comp}c${w > 80 ? ` · ${Math.round(segundosBloco(b, bpm))}s` : ''}</text></g>`
        pts.push([x + w / 2, topo - 8 - b.en / 5 * (topo - 14)]); x += w; t += segundosBloco(b, bpm); return r })
      let tt = 0; const marcas = D.blocos.map(b => { const xx = (D.blocos.slice(0, D.blocos.indexOf(b)).reduce((s, y) => s + y.comp, 0)) / total * W, r = `<text x="${xx + 2}" y="${alto - 4}" font-size="10" fill="var(--suave)">${fmt(tt)}</text>`; tt += segundosBloco(b, bpm); return r })
      const d = pts.map((p, i) => { if (!i) return `M0 ${p[1]} L${p[0]} ${p[1]}`; const a = pts[i - 1], cx = (a[0] + p[0]) / 2; return `C${cx} ${a[1]} ${cx} ${p[1]} ${p[0]} ${p[1]}` }).join(' ') + ` L${W} ${pts[pts.length - 1][1]}`
      el.innerHTML = `<svg viewBox="0 0 ${W} ${alto}" role="img" aria-label="Estrutura e energia">
        <path d="${d} L${W} ${topo - 6} L0 ${topo - 6} Z" fill="var(--estudio)" opacity=".14"/><path d="${d}" fill="none" stroke="var(--estudio)" stroke-width="3"/>
        ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="var(--sup)" stroke="var(--estudio)" stroke-width="2.5"/><text x="${p[0]}" y="${p[1] - 8}" text-anchor="middle" font-size="10" font-weight="800" fill="var(--suave)">${D.blocos[i].en}</text>`).join('')}
        ${rects.join('')}${marcas.join('')}<text x="${W}" y="${alto - 4}" text-anchor="end" font-size="11" font-weight="800" fill="var(--tinta)">${fmt(t)} · ${total} compassos · ${bpm} BPM · 4/4</text></svg>`
    }
    el.classList.add('estr'); if (vertical) el.classList.add('vert')
    el.addEventListener('click', e => { const g = e.target.closest('[data-b]'); if (!g) return; M.bloco = g.dataset.b; mudou(); document.dispatchEvent(new CustomEvent('bloco', { detail: M.bloco })) })
    ouvintes.add(render); render()
  }

  function abAudio(el) {
    const bpm = D.musicas[0].bpm
    let fontes = null, ini = 0, desl = 0, lado = 'A', bufs = null, raf = 0
    const inicio = id => D.blocos.slice(0, D.blocos.findIndex(b => b.id === id)).reduce((s, b) => s + segundosBloco(b, bpm), 0) + .1
    el.innerHTML = `<div class="ab"><div class="ab-bts"><button class="play btn cor" data-play>${icone('play')} Tocar</button><button class="ab-t on" data-lado="A">A · Mix v2</button><button class="ab-t" data-lado="B">B · Bounce</button>
      <span class="peq suave" data-st>A troca no mesmo ponto. Tocar num bloco da estrutura pula para ele.</span></div>
      <div class="onda" data-onda><canvas></canvas><div class="cab" style="left:0"></div></div>
      <div class="versoes-audio">${[['master', 'Master', '—', 'ainda não'], ['mix', 'Mix v2', '16/12', '2:48'], ['mix', 'Mix v1', '14/12', '2:48'], ['bounce', 'Bounce', '10/12', '2:47'], ['voz', 'Voz guia', '08/12', '2:41'], ['beat', 'Beat', '05/12', '2:47']].map(([t, n, q, d]) => `<div class="va"><span class="tipo" style="color:${t === 'mix' ? 'var(--estudio)' : 'inherit'}">${t}</span><span><b>${n}</b> <span class="suave peq">${q} · ${d} · no Drive</span></span><span class="lin">${n !== 'Master' ? `<button class="btn s peq" data-baixar="${n}">${icone('baixar')} WAV</button>` : '<span class="peq suave">na etapa Master</span>'}</span></div>`).join('')}</div></div>`
    const cv = $('canvas', el), cab = $('.cab', el), onda = $('[data-onda]', el)
    async function carregar() { if (bufs) return bufs; $('[data-st]', el).textContent = 'Renderizando os mixes de exemplo no aparelho…'; bufs = { A: await renderMix('mix2', bpm), B: await renderMix('bounce', bpm) }; desenhar(); marcas(); $('[data-st]', el).textContent = 'A troca no mesmo ponto. Tocar num bloco da estrutura pula para ele.'; return bufs }
    function desenhar(p = 0) { if (!bufs) return; desenharOnda(cv, picos(bufs[lado], 500), { cor: lado === 'A' ? '#ff4fb0' : '#5b8cff', de: 0, ate: p || 1 }) }
    function marcas() { const dur = bufs.A.duration; $$('.marca', onda).forEach(m => m.remove()); D.blocos.forEach(b => { const [, c] = TIPOS[b.tipo]; onda.insertAdjacentHTML('beforeend', `<span class="marca" style="left:${inicio(b.id) / dur * 100}%;background:${c}">${b.nome.split(' ')[0]}</span>`) }) }
    function parar() { if (fontes) { fontes.forEach(f => { try { f.s.stop() } catch { } }); desl = posAgora(); fontes = null } cancelAnimationFrame(raf); $('[data-play]', el).innerHTML = icone('play') + ' Tocar' }
    const posAgora = () => fontes ? Math.min(bufs.A.duration, desl + audio().currentTime - ini) : desl
    async function play(de = desl) {
      await carregar(); parar(); const c = audio(); desl = de; ini = c.currentTime + .03
      fontes = ['A', 'B'].map(k => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = bufs[k]; g.gain.value = k === lado ? 1 : 0; s.connect(g); g.connect(c.destination); s.start(ini, de); return { k, s, g } })
      $('[data-play]', el).innerHTML = icone('pausa') + ' Pausar'
      const loop = () => { const p = posAgora() / bufs.A.duration; cab.style.left = p * 100 + '%'; if (p >= 1) { parar(); desl = 0; return } raf = requestAnimationFrame(loop) }; loop()
    }
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-play]')) { fontes ? parar() : play(); return }
      const l = e.target.closest('[data-lado]'); if (l) { lado = l.dataset.lado; $$('[data-lado]', el).forEach(b => b.classList.toggle('on', b === l)); if (fontes) fontes.forEach(f => f.g.gain.setTargetAtTime(f.k === lado ? 1 : 0, audio().currentTime, .01)); desenhar(); return }
      const bx = e.target.closest('[data-baixar]'); if (bx) { const b = await carregar(); const a = document.createElement('a'); a.href = URL.createObjectURL(wav(bx.dataset.baixar.startsWith('Mix v2') ? b.A : b.B)); a.download = `neon-na-garoa_${bx.dataset.baixar.toLowerCase().replace(/\s/g, '-')}.wav`; a.click(); aviso('WAV gerado no aparelho, pronto para o FL'); return }
      if (e.target.closest('[data-onda]')) { await carregar(); const r = onda.getBoundingClientRect(); play((e.clientX - r.left) / r.width * bufs.A.duration) }
    })
    document.addEventListener('bloco', e => { if (fontes) play(inicio(e.detail)); else desl = inicio(e.detail) })
    new IntersectionObserver(es => es.forEach(x => x.isIntersecting && carregar())).observe(el)
  }

  function referencias(el) {
    let tocandoRef = null
    el.innerHTML = `<div class="refs">${D.refs.map((r, i) => `<div class="ref"><span class="capa"><i style="--g:${r.g}"></i></span>
      <div style="min-width:0"><div class="t">${icone(r.s === 'yt' ? 'yt' : 'spotify')} ${esc(r.t)} <span class="suave" style="font-weight:600">· ${esc(r.a)}</span></div><div class="n"><span class="et">${r.et}</span>${r.bloco ? `<span class="et">${esc(blocoDe(r.bloco).nome)}</span>` : ''}“${esc(r.nota)}”</div></div>
      <button class="tempo" data-r="${i}">${icone('play')} ${fmt(r.tempo)}</button></div>`).join('')}
      <button class="btn s peq" data-novo style="align-self:flex-start">${icone('mais')} Referência</button>
      <p class="peq suave" style="margin:0">No PC toca no player do Nucleus a partir do tempo; no iPhone manda o app do Spotify tocar dali. YouTube abre no tempo. No mini-player: “virar referência”.</p></div>`
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'); if (b) { const r = D.refs[+b.dataset.r]; tocandoRef = tocandoRef === b ? null : b; $$('[data-r]', el).forEach(x => x.innerHTML = icone(x === tocandoRef ? 'pausa' : 'play') + ' ' + fmt(D.refs[+x.dataset.r].tempo)); aviso(tocandoRef ? `Spotify: ${r.t} a partir de ${fmt(r.tempo)}` : 'Pausado'); return }
      if (e.target.closest('[data-novo]')) aviso('Busca do Spotify ou link do YouTube, com tempo, nota, etiqueta e bloco')
    })
  }

  function etapas(el) {
    const mus = D.musicas[0]; let aberta = mus.etapa
    function render() {
      el.innerHTML = `<div class="etapas">${ETAPAS.map((n, i) => {
        const estado = (mus.puladas || []).includes(i) ? 'pulada' : i < mus.etapa ? 'feita' : i === mus.etapa ? 'atual' : '', lst = D.checklist[i] || [], feitos = lst.filter(x => x[1]).length
        return `<div class="etapa ${estado}${aberta === i ? ' aberta' : ''}"><button data-e="${i}"><span class="bola">${estado === 'feita' ? icone('check') : ''}</span><b>${n}</b><span class="peq suave">${estado === 'pulada' ? 'pulada' : `${feitos}/${lst.length}`}</span></button>
          <div class="corpo">${lst.map(([t, f, extra], k) => `<label class="chk${extra ? ' extra' : ''}"><input type="checkbox" data-c="${i}:${k}" ${f ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}
            <div>${(D.anexos[i] || []).map(([n, t]) => `<a href="#" class="anexo">${icone(t === 'drive' ? 'drive' : 'link')} ${esc(n)}</a>`).join('')}${i === 4 ? `<span class="anexo">${icone('musica')} Mix v2 · 16/12</span>` : ''}</div>
            <div class="lin" style="margin-top:8px"><button class="btn s peq" data-x="item">${icone('mais')} item só aqui</button><button class="btn s peq" data-x="anexo">${icone('link')} anexo</button><button class="btn s peq" data-pular="${i}">${estado === 'pulada' ? 'voltar a etapa' : 'pular etapa'}</button></div></div></div>`
      }).join('')}</div><p class="peq suave" style="margin:8px 0 0">A lista-modelo de cada etapa se edita uma vez e vale para todas as músicas.</p>`
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-e]'); if (b) { aberta = aberta === +b.dataset.e ? -1 : +b.dataset.e; render(); return }
      const c = e.target.closest('[data-c]'); if (c) { const [i, k] = c.dataset.c.split(':'); D.checklist[i][k][1] = c.checked ? 1 : 0; const lst = D.checklist[i]; if (+i === mus.etapa && lst.every(x => x[1])) { mus.etapa = Math.min(6, mus.etapa + 1); aberta = mus.etapa; aviso(`Tudo feito: foi para ${ETAPAS[mus.etapa]}. O fader subiu.`); mudou() } render(); return }
      const p = e.target.closest('[data-pular]'); if (p) { const i = +p.dataset.pular; mus.puladas ??= []; mus.puladas.includes(i) ? mus.puladas.splice(mus.puladas.indexOf(i), 1) : mus.puladas.push(i); render(); mudou(); return }
      const x = e.target.closest('[data-x]'); if (x) aviso(x.dataset.x === 'item' ? 'Item extra só nesta música' : 'Link (projeto .flp, stems, pasta) ou envio pequeno para o Drive')
    })
    ouvintes.add(render); render()
  }

  function versoes(lista, area) {
    function render() {
      lista.innerHTML = `<div class="versoes">${D.versoes.map(v => `<button data-v="${v.id}" class="${M.versao === v.id ? 'on' : ''}"><span><span class="${v.auto ? 'auto' : 'nome'}">${esc(v.nome)}</span></span><span class="suave">${esc(v.q)}</span></button>`).join('')}</div>
        <button class="btn s peq" data-marcar style="margin-top:8px">${icone('marca')} Marcar esta versão</button>`
      if (!area) return
      const v = D.versoes.find(x => x.id === M.versao)
      if (!v?.mud) { area.innerHTML = `<p class="suave peq">Escolha uma versão para comparar com a de agora, palavra por palavra. As automáticas são guardadas a cada sessão (10 min parado ou ao sair); depois de 30 dias fica uma por dia.</p>`; return }
      area.innerHTML = Object.entries(v.mud).map(([bid, ls]) => { const atual = blocoDe(bid).linhas.map(textoPuro).join('\n'), velho = ls.map(textoPuro).join('\n'), [a, b] = diff(velho, atual)
        return `<div class="rot" style="margin:6px 0">${esc(blocoDe(bid).nome)}</div><div class="diff"><div><div class="peq suave">${esc(v.nome)} · ${esc(v.q)}</div>${a.replace(/\n/g, '<br>')}</div><div><div class="peq suave">agora</div>${b.replace(/\n/g, '<br>')}</div></div>` }).join('') +
        `<div class="lin" style="margin-top:10px"><button class="btn s peq" data-voltar>${icone('volta')} Voltar a esta versão</button></div>`
    }
    const ao = e => {
      const b = e.target.closest('[data-v]'); if (b) { M.versao = b.dataset.v; render(); return }
      if (e.target.closest('[data-marcar]')) { D.versoes.splice(1, 0, { id: 'n' + Date.now(), nome: '★ antes do mix', q: 'agora', auto: false }); render(); aviso('Versão marcada com nome') }
      if (e.target.closest('[data-voltar]')) aviso('A versão de agora vira automática antes de voltar: nada se perde')
    }
    lista.addEventListener('click', ao); area?.addEventListener('click', ao); render()
  }

  function rimas(el) {
    function render() {
      const p = M.palavra, r = rimasPara(p), ri = rimaDe(p)
      el.innerHTML = `<div class="rimas-s"><div class="entre"><span><span class="rot">Rimas para</span> <b style="font:italic 900 22px/1 Archivo">${esc(p)}</b></span><span class="peq suave mono">-${esc(ri.perf.toLowerCase())}</span></div>
        <div><div class="peq suave">Perfeitas · dicionário fonético (dicts-br) + sua lista</div><div class="grupo">${r.perf.map(([w, m]) => `<button class="${m ? 'minha' : ''}" data-w="${w}">${w}</button>`).join('') || '<span class="peq suave">nenhuma no dicionário</span>'}</div></div>
        <div><div class="peq suave">Toantes · só as vogais batem (-${esc(ri.toa.toLowerCase())})</div><div class="grupo">${r.toa.slice(0, 18).map(([w, m]) => `<button class="${m ? 'minha' : ''}" data-w="${w}">${w}</button>`).join('') || '<span class="peq suave">nenhuma</span>'}</div></div>
        <div class="lin"><button class="btn s peq" data-ia>${icone('ia')} Rimas com sentido (Gemini)</button><button class="btn s peq" data-minha>${icone('mais')} Minha lista</button></div><div data-ia-out></div></div>`
    }
    el.addEventListener('click', e => {
      const w = e.target.closest('[data-w]'); if (w) { navigator.clipboard?.writeText(w.dataset.w).catch(() => { }); aviso(`“${w.dataset.w}” copiada`); return }
      if (e.target.closest('[data-ia]')) $('[data-ia-out]', el).innerHTML = `<div class="rascunho-ia"><span class="rot">${icone('ia')} Gemini · rascunho, recebeu só este verso</span>
        “A cidade apaga a luz devagar” →<br>· <b>“…e a gente aprende a não esperar”</b><br>· <b>“…o semáforo pisca pra me lembrar”</b><br>· <b>“…ninguém na rua pra testemunhar”</b>
        <div class="lin" style="margin-top:8px"><button class="btn cor peq">Levar ao rascunho</button><button class="btn s peq">Descartar</button></div></div>`
      if (e.target.closest('[data-minha]')) aviso('Sua lista: sextou, rolê, quebrada, vibe, trampo… entram nas sugestões')
    })
    ouvintes.add(render); render()
  }

  function rascunho(el) {
    el.innerHTML = `<div class="rasc">${D.rascunho.map(([t, o]) => `<div class="frase${o ? ' fita' : ''}" draggable="true">${esc(t)}${o ? `<small>${esc(o)}</small>` : ''}</div>`).join('')}
      <input placeholder="frase solta, palavra, ideia…" style="background:var(--sup2);border:0;border-radius:10px;padding:9px 10px"></div>`
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.value.trim()) { e.target.insertAdjacentHTML('beforebegin', `<div class="frase" draggable="true">${esc(e.target.value)}</div>`); e.target.value = '' } })
    el.addEventListener('dragstart', e => { const f = e.target.closest('.frase'); if (f) e.dataTransfer.setData('text/plain', f.firstChild.textContent) })
  }

  // ---------- modo palco ----------
  function palco() {
    const mus = D.musicas[0], el = document.createElement('div'); el.className = 'palco'; el.style.setProperty('--tam', '42px')
    el.innerHTML = `<div class="topo-p"><button data-fechar>${icone('x')} Sair</button><b style="font:italic 900 20px/1 Archivo;text-transform:uppercase;margin:0 6px">${mus.t}</b>
      <span class="peq" style="opacity:.7" data-info></span><span style="flex:1"></span>
      <button data-so="letra">Só letra</button><button data-so="acordes">Só acordes</button><button data-t="-1">−½</button><button data-t="1">+½</button>
      <button data-z="-4">A−</button><button data-z="4">A+</button><button data-som aria-pressed="true">Clique</button><span class="metro-v"></span><button data-go>${icone('play')} Começar</button></div>
      <div class="rolo"><div class="guia"></div><div class="rolo-in"></div><div class="contagem" hidden></div></div>`
    document.body.append(el)
    const rolo = $('.rolo-in', el), cont = $('.contagem', el), luz = $('.metro-v', el)
    let tam = 42, rodando = false, t0 = 0, pos = 0, raf = 0, parar = null, wake = null, som = true, tempos = []
    function render() {
      rolo.innerHTML = D.blocos.map(b => {
        const ls = b.ac ? [b.ac.map(a => `[${a}]   `).join('')] : linhasDe(b)
        return `<div class="bloco-p" data-b="${b.id}"><h3>${b.nome}</h3>${ls.map(l => `<div class="lp">${lerLinha(l).map(s => `<span class="seg-p"><span class="ac">${s.ac ? esc(acView(s.ac)) : '&nbsp;'}</span><span class="tx">${esc(s.tx) || '&nbsp;'}</span></span>`).join('')}</div>`).join('')}</div>`
      }).join('')
      $('[data-info]', el).textContent = `${tomPT(tomAtual())} · ${mus.bpm} BPM · rolagem pela estrutura`
      medir()
    }
    function medir() { // tempo de início de cada bloco (compassos no BPM) → posição de rolagem
      let t = 0; tempos = D.blocos.map(b => { const d = segundosBloco(b, mus.bpm), y = $(`[data-b="${b.id}"]`, rolo).offsetTop, r = { b: b.id, t, d, y }; t += d; return r })
    }
    function yEm(t) { const k = tempos.findIndex((x, i) => t < x.t + x.d || i === tempos.length - 1), x = tempos[k], prox = tempos[k + 1]; const f = Math.max(0, Math.min(1, (t - x.t) / x.d)); return x.y + f * ((prox ? prox.y : x.y + 200) - x.y) }
    function quadro() { const t = pos + (rodando ? audio().currentTime - t0 : 0); rolo.style.transform = `translateY(${$('.rolo', el).clientHeight * .4 - yEm(t)}px)`; tempos.forEach(x => $(`[data-b="${x.b}"]`, rolo).classList.toggle('passado', t > x.t + x.d)); if (rodando) raf = requestAnimationFrame(quadro) }
    function batida(k, contando) { luz.className = 'metro-v ' + (k === 0 ? 'b1' : 'b'); setTimeout(() => luz.className = 'metro-v', 90); if (contando) { cont.hidden = false; cont.textContent = 4 - k; if (k === 3) setTimeout(() => { cont.hidden = true; t0 = audio().currentTime; rodando = true; quadro() }, 60000 / mus.bpm) } }
    async function comecar() {
      if (rodando || parar) { pausar(); return }
      try { wake = await navigator.wakeLock?.request('screen') } catch { }
      const acs = D.blocos.flatMap(compassosDe).map(a => transpor(a, M.semi, nomeTom(tomAtual())))
      parar = tocar({ acordes: acs, bpm: mus.bpm, op: { piano: false, metro: som }, contar: 4, aoTempo: batida })
      $('[data-go]', el).innerHTML = icone('pausa') + ' Pausar'
    }
    function pausar() { if (rodando) pos += audio().currentTime - t0; rodando = false; parar?.(); parar = null; cancelAnimationFrame(raf); cont.hidden = true; wake?.release?.(); $('[data-go]', el).innerHTML = icone('play') + ' Continuar' }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-fechar]')) { pausar(); el.classList.remove('on'); return }
      if (e.target.closest('[data-go]')) { comecar(); return }
      const p = e.target.closest('[data-so]'); if (p) { const c = 'so-' + p.dataset.so, on = !el.classList.contains(c); el.classList.remove('so-letra', 'so-acordes'); if (on) el.classList.add(c); $$('[data-so]', el).forEach(b => b.setAttribute('aria-pressed', el.classList.contains('so-' + b.dataset.so))); return }
      const t = e.target.closest('[data-t]'); if (t) { M.semi += +t.dataset.t; mudou(); render(); quadro(); return }
      const z = e.target.closest('[data-z]'); if (z) { tam = Math.max(24, Math.min(90, tam + +z.dataset.z)); el.style.setProperty('--tam', tam + 'px'); medir(); quadro(); return }
      if (e.target.closest('[data-som]')) { som = !som; e.target.closest('[data-som]').setAttribute('aria-pressed', som); return }
      if (e.target.closest('.rolo') && !arrastou) { rodando || parar ? pausar() : comecar() }
    })
    // arrastar volta (ou adianta) o tempo; pinça muda o tamanho
    let y0 = null, p0 = 0, arrastou = false, dist0 = 0
    $('.rolo', el).addEventListener('pointerdown', e => { y0 = e.clientY; p0 = pos; arrastou = false })
    $('.rolo', el).addEventListener('pointermove', e => { if (y0 == null || rodando) return; const dy = e.clientY - y0; if (Math.abs(dy) > 6) arrastou = true; if (arrastou) { pos = Math.max(0, p0 - dy / 40); quadro() } })
    addEventListener('pointerup', () => { y0 = null; setTimeout(() => arrastou = false, 0) })
    $('.rolo', el).addEventListener('touchmove', e => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (dist0) { tam = Math.max(24, Math.min(90, tam * d / dist0)); el.style.setProperty('--tam', tam + 'px') } dist0 = d } }, { passive: true })
    $('.rolo', el).addEventListener('touchend', () => { dist0 = 0; medir() })
    document.addEventListener('keydown', e => { if (el.classList.contains('on') && e.code === 'Space') { e.preventDefault(); comecar() } })
    ouvintes.add(() => { if (el.classList.contains('on')) render() })
    return { abrir() { el.classList.add('on'); el.style.setProperty('--tam', (innerWidth < 700 ? (tam = 28) : tam) + 'px'); render(); pos = 0; quadro() } }
  }

  // ---------- gravar uma ideia ----------
  function gravar(el, { compacto = false } = {}) {
    let rec = null, stream = null, t0 = 0, timer = 0, buf = null, wake = null, an = null, raf = 0, aparar = [0, 1], marcas = [], toques = [], formato = ''
    const MAX = 15 * 60
    el.classList.add('gravar')
    el.innerHTML = `<div class="rot">Nova ideia · um toque</div><button class="bt-rec" data-rec aria-label="Gravar"><span class="miolo-rec"></span></button>
      <div class="rel-rec" data-rel>0:00</div><canvas class="onda-viva" data-viva></canvas>
      <div class="aviso-tela" data-aviso hidden>Tela acesa enquanto grava. Não bloqueie: o iPhone corta o microfone.</div>
      <div class="lin" style="justify-content:center"><button class="btn s peq" data-beat>${icone('play')} Tocar um beat por cima (fones)</button><button class="btn s peq" data-exemplo>Sem microfone? Usar ideia de exemplo</button></div>
      <div class="res-rec" data-res hidden></div>`
    const rel = $('[data-rel]', el), viva = $('[data-viva]', el), res = $('[data-res]', el)
    function vivo() { if (!an) return; const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d); const g = viva.getContext('2d'), w = viva.width = viva.clientWidth * 2, h = viva.height = viva.clientHeight * 2; g.clearRect(0, 0, w, h); g.strokeStyle = '#ff4fb0'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < d.length; i += 4) { const x = i / d.length * w, y = d[i] / 255 * h; i ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke(); raf = requestAnimationFrame(vivo) }
    async function comecar() {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }) } catch { aviso('Sem microfone aqui: usando a ideia de exemplo'); return exemplo() }
      formato = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || ''
      rec = new MediaRecorder(stream, formato ? { mimeType: formato, audioBitsPerSecond: 128000 } : {}); const partes = []
      rec.ondataavailable = e => partes.push(e.data)
      rec.onstop = async () => { stream.getTracks().forEach(t => t.stop()); try { buf = await audio().decodeAudioData(await new Blob(partes).arrayBuffer()) } catch { aviso('Não deu para ler o áudio') } pronto('gravada aqui') }
      rec.start(1000); const c = audio(), src = c.createMediaStreamSource(stream); an = c.createAnalyser(); an.fftSize = 2048; src.connect(an); vivo()
      try { wake = await navigator.wakeLock?.request('screen') } catch { }
      $('[data-aviso]', el).hidden = false; $('[data-rec]', el).classList.add('gravando'); t0 = Date.now()
      timer = setInterval(() => { const s = (Date.now() - t0) / 1000; rel.textContent = fmt(s); if (s >= MAX) parar() }, 250)
    }
    function parar() { clearInterval(timer); cancelAnimationFrame(raf); an = null; rec?.state === 'recording' && rec.stop(); wake?.release?.(); $('[data-rec]', el).classList.remove('gravando'); $('[data-aviso]', el).hidden = true }
    async function exemplo() { $('[data-rec]', el).classList.add('gravando'); rel.textContent = '…'; buf = await ideiaExemplo(); $('[data-rec]', el).classList.remove('gravando'); formato = 'exemplo'; pronto('exemplo (teclado em Mi menor, 96 BPM)') }
    function pronto(origem) {
      if (!buf) return
      rel.textContent = fmt(buf.duration)
      const t = detectarTom(buf), b = detectarBpm(buf); aparar = [0, 1]; marcas = []
      const tomTxt = x => tomPT(x), pk = picos(buf, 400)
      res.hidden = false
      res.innerHTML = `<div class="entre"><b style="font:italic 900 22px/1 Archivo;text-transform:uppercase">Fita nova</b><span class="peq suave">${esc(origem)} · ${formato === 'exemplo' ? 'gerada no aparelho' : esc(formato || 'formato do navegador')}</span></div>
        <div class="onda" data-o style="height:86px"><canvas></canvas></div>
        <div class="lin"><span class="peq suave">Aparar sem estragar o original:</span><input type="range" min="0" max="49" value="0" data-a0 style="width:90px"><input type="range" min="51" max="100" value="100" data-a1 style="width:90px"><button class="btn s peq" data-marca>${icone('marca')} Marcador aqui</button><span class="peq" data-ms></span></div>
        <div class="tom-bpm">
          <div class="caixa"><div class="det">Tom · detectado no aparelho</div><div class="grande" data-tom>${tomTxt(t.tom)}?</div><div class="lin" style="margin-top:6px"><button class="chip det" data-tomalt>${tomTxt(t.alt)}</button><button class="chip" data-confirma>${icone('check')} confirmar</button></div></div>
          <div class="caixa"><div class="det">BPM · ${b.bpm ? 'detectado' : 'sem pulso claro'}</div><div class="grande" data-bpm>${b.bpm ? b.bpm + '?' : '—'}</div><div class="lin" style="margin-top:6px"><button class="chip" data-tap>toque no ritmo</button><button class="chip" data-livre>sem tempo fixo</button></div></div></div>
        <div class="lin"><button class="btn cor" data-virar>${icone('musica')} Virar música</button><button class="btn s" data-juntar>Juntar a… Neon na Garoa</button><button class="btn s" data-wav>${icone('baixar')} WAV</button><button class="btn s" data-transc>${icone('ia')} Transcrever letra</button></div><div data-tr></div>`
      const cv = $('[data-o] canvas', res); const re = () => desenharOnda(cv, pk, { de: aparar[0], ate: aparar[1] }); requestAnimationFrame(re)
      res.oninput = e => { if (e.target.dataset.a0 != null) aparar[0] = e.target.value / 100; if (e.target.dataset.a1 != null) aparar[1] = e.target.value / 100; re() }
      res.onclick = e => {
        const x = e.target.closest('button'); if (!x) return
        if (x.dataset.tomalt != null) { const g = $('[data-tom]', res), a = x.textContent; x.textContent = g.textContent.replace('?', ''); g.textContent = a; aviso('Trocado: o tom confirmado fica sem “?”') }
        if (x.dataset.confirma != null) { $('[data-tom]', res).textContent = $('[data-tom]', res).textContent.replace('?', ''); aviso('Tom confirmado') }
        if (x.dataset.tap != null) { toques.push(performance.now()); toques = toques.slice(-6); if (toques.length > 2) { const d = (toques[toques.length - 1] - toques[0]) / (toques.length - 1); $('[data-bpm]', res).textContent = Math.round(60000 / d) } x.textContent = `toque no ritmo (${toques.length})` }
        if (x.dataset.livre != null) $('[data-bpm]', res).textContent = 'livre'
        if (x.dataset.marca != null) { marcas.push(fmt(buf.duration * (aparar[0] + (aparar[1] - aparar[0]) / 2))); $('[data-ms]', res).textContent = marcas.map(m => '◆ ' + m).join('  ') }
        if (x.dataset.wav != null) { const a = document.createElement('a'); a.href = URL.createObjectURL(wav(buf)); a.download = 'ideia.wav'; a.click(); aviso('WAV gerado no aparelho') }
        if (x.dataset.virar != null) aviso('Virou a música “Sem título”, na etapa Ideia; a fita fica ligada a ela')
        if (x.dataset.juntar != null) aviso('Fita ligada a Neon na Garoa (agora são 4)')
        if (x.dataset.transc != null) $('[data-tr]', res).innerHTML = `<div class="rascunho-ia"><span class="rot">${icone('ia')} Gemini · rascunho da letra cantada</span>“(lá-lá) a cidade apaga a luz / e o neon pinta o chão (hm) / …”<div class="lin" style="margin-top:8px"><button class="btn cor peq">Levar ao rascunho</button><button class="btn s peq">Descartar</button></div></div>`
      }
      aviso('Salva: sobe para o Drive quando houver internet')
    }
    let beat = null
    el.addEventListener('click', e => {
      if (e.target.closest('[data-rec]')) { rec?.state === 'recording' ? parar() : comecar(); return }
      if (e.target.closest('[data-exemplo]')) { exemplo(); return }
      const b = e.target.closest('[data-beat]'); if (b) { if (beat) { beat(); beat = null; b.innerHTML = icone('play') + ' Tocar um beat por cima (fones)' } else { beat = tocar({ acordes: ['Dm', 'Bb', 'F', 'C'], bpm: 84, op: { piano: false, batida: true, baixo: true } }); b.innerHTML = icone('stop') + ' Parar o beat lo-fi 84' } }
    })
    void compacto
  }

  // ---------- mural ----------
  function mural(el, { modo = 'cortica', chave = 'mural', limpo = false } = {}) {
    let parede = 'madr', sel = null
    const salvas = JSON.parse(localStorage.getItem(chave) || '{}')
    D.mural.forEach(i => Object.assign(i, salvas[i.id] || {}))
    const guardar = () => { const o = {}; D.mural.forEach(i => o[i.id] = { x: i.x, y: i.y, w: i.w, r: i.r, z: i.z, p: i.p }); localStorage.setItem(chave, JSON.stringify(o)) }
    function conteudo(i, mos) {
      if (i.tipo === 'img') { const cv = imagem(i.img, 360, i.img === 'onibus' ? 420 : i.img === 'sol' ? 300 : 250); return { html: mos ? '' : `<span class="leg">${esc(i.leg)}</span>`, cv } }
      if (i.tipo === 'frase') return { html: `<div class="frase">${esc(i.txt)}<small>${i.src ? `<i style="--g:${i.g}"></i>` : ''}${esc(i.fonte)}</small></div>` }
      if (i.tipo === 'cor') return { html: `<div class="cor" style="--c:${i.c}">${i.c}</div>` }
      if (i.tipo === 'link') return { html: `<div class="link"><div class="th" style="--g:${i.g}"></div><div><b>${esc(i.t)}</b><span>${esc(i.s)}</span></div></div>` }
    }
    function paletaParede(itens) {
      const todas = itens.filter(i => i.tipo === 'img').flatMap(i => paleta(imagem(i.img, 360, i.img === 'onibus' ? 420 : i.img === 'sol' ? 300 : 250))).concat(itens.filter(i => i.tipo === 'cor').map(i => ({ hex: i.c, peso: 2000, sat: 200 })))
      const fortes = todas.sort((a, b) => (b.sat * Math.sqrt(b.peso)) - (a.sat * Math.sqrt(a.peso))), out = []
      for (const c of fortes) { const d = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)); if (out.every(o => d(o.hex).reduce((s, v, j) => s + Math.abs(v - d(c.hex)[j]), 0) > 90)) out.push(c); if (out.length === 5) break }
      return out
    }
    function render() {
      const pw = D.paredes.find(p => p.id === parede), itens = D.mural.filter(i => i.p === parede), pal = paletaParede(itens)
      const cab = limpo ? `<div class="mural-cab"><div class="paredes">${D.paredes.map(p => `<button data-pw="${p.id}" class="${p.id === parede ? 'on' : ''}" style="--pc:${p.cor}"><i></i>${esc(p.nome)} <small>${D.mural.filter(i => i.p === p.id).length}</small></button>`).join('')}<button data-nova title="Nova parede">${icone('mais')}</button></div>
        <div class="lin"><div class="paleta-p" title="Paleta da parede, tirada das imagens. Tocar copia; botão direito fixa como cor.">${pal.map(c => `<button style="--c:${c.hex}" data-hex="${c.hex}" aria-label="Copiar ${c.hex}"></button>`).join('')}</div>
        <div class="add-m"><button class="btn cor peq" data-menu>${icone('mais')} Adicionar</button><div class="menu-m" hidden><button data-add="frase">${icone('texto')} Frase</button><button data-add="cor">${icone('cor')} Cor</button><button data-add="link">${icone('link')} Link</button><span class="peq suave">Imagem: Ctrl V ou arraste o arquivo</span></div></div></div></div>` : `<div class="entre" style="margin-bottom:10px;flex-wrap:wrap"><div class="paredes">${D.paredes.map(p => `<button data-pw="${p.id}" class="${p.id === parede ? 'on' : ''}" style="--pc:${p.cor}"><i></i>${esc(p.nome)} <small>${D.mural.filter(i => i.p === p.id).length}</small></button>`).join('')}<button data-nova>${icone('mais')} parede</button></div>
        <div class="lin">${pw.liga ? `<span class="chip">${icone('link')} ligada a ${esc(pw.liga)}</span>` : ''}<button class="btn s peq" data-add="frase">${icone('texto')} frase</button><button class="btn s peq" data-add="cor">${icone('cor')} cor</button><button class="btn s peq" data-add="link">${icone('link')} link</button></div></div>
        <div class="entre" style="margin-bottom:10px;gap:12px"><div class="paleta-m" style="flex:1">${pal.map(c => `<button style="--c:${c.hex}" data-hex="${c.hex}" title="Copiar ${c.hex}">${c.hex}</button>`).join('')}</div><span class="peq suave" style="max-width:240px">Paleta da parede, tirada das imagens no aparelho. Tocar copia; segurar fixa como item de cor.</span></div>`
      if (modo === 'mosaico') {
        el.innerHTML = cab + `<div class="mosaico">${[...itens].reverse().map(i => { const c = conteudo(i, true); return `<div class="${i.tipo}" data-id="${i.id}">${i.tipo === 'img' ? '' : c.html}</div>` }).join('')}</div>`
        $$('.mosaico .img', el).forEach(d => { const i = D.mural.find(x => x.id === d.dataset.id), cv = conteudo(i, true).cv.cloneNode(); cv.getContext('2d').drawImage(conteudo(i, true).cv, 0, 0); d.append(cv) })
        $$('.mosaico .frase', el).forEach(d => { const i = D.mural.find(x => x.id === d.closest('[data-id]').dataset.id); d.style.background = '#fff9e8'; d.style.color = '#222'; void i })
        return
      }
      el.innerHTML = cab + `<div class="cortica" data-cortica>${itens.map((i, k) => { const c = conteudo(i); return `<div class="item-m" data-id="${i.id}" style="left:${i.x}%;top:${i.y}px;width:${i.w}px;transform:rotate(${i.r}deg);z-index:${i.z || k + 1}">${i.fita ? '<span class="fita-ad"></span>' : `<span class="pino" style="--p:${i.pino}"></span>`}${c.html}<span class="alca" data-alca="tam"></span><span class="alca giro" data-alca="giro"></span></div>` }).join('')}</div>
        ${limpo ? '' : '<p class="peq suave">Arraste à vontade; a bolinha preta muda o tamanho e a rosa gira. Ctrl V cola um print; arrastar um arquivo também entra. As posições ficam salvas nesta parede.</p>'}`
      $$('.item-m', el).forEach(d => { const i = D.mural.find(x => x.id === d.dataset.id); if (i.tipo === 'img') { const src = conteudo(i).cv, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); d.insertBefore(cv, d.querySelector('.leg')) } })
    }
    let arr = null
    el.addEventListener('pointerdown', e => {
      const it = e.target.closest('.item-m'); const board = $('[data-cortica]', el)
      if (!it) { sel = null; $$('.item-m', el).forEach(x => x.classList.remove('sel')); return }
      e.preventDefault(); const i = D.mural.find(x => x.id === it.dataset.id), r = board.getBoundingClientRect()
      sel = i.id; $$('.item-m', el).forEach(x => x.classList.toggle('sel', x === it))
      i.z = Math.max(...D.mural.map(x => x.z || 0), 20) + 1; it.style.zIndex = i.z
      const alca = e.target.closest('[data-alca]')?.dataset.alca, ir2 = it.getBoundingClientRect()
      arr = { i, it, alca, x0: e.clientX, y0: e.clientY, ix: i.x, iy: i.y, iw: i.w, ir: i.r, cx: ir2.left + ir2.width / 2, cy: ir2.top + ir2.height / 2, bw: r.width }
      it.classList.add('arrastando'); it.setPointerCapture(e.pointerId)
    })
    el.addEventListener('pointermove', e => {
      if (!arr) return; const { i, it, alca } = arr, dx = e.clientX - arr.x0, dy = e.clientY - arr.y0
      if (alca === 'tam') { i.w = Math.max(90, Math.min(420, arr.iw + dx)); it.style.width = i.w + 'px' }
      else if (alca === 'giro') { const a = Math.atan2(e.clientY - arr.cy, e.clientX - arr.cx) * 180 / Math.PI + 135; i.r = Math.round(Math.max(-30, Math.min(30, ((a + 540) % 360) - 180))); it.style.transform = `rotate(${i.r}deg)` }
      else { i.x = Math.max(-5, Math.min(92, arr.ix + dx / arr.bw * 100)); i.y = Math.max(-10, arr.iy + dy); it.style.left = i.x + '%'; it.style.top = i.y + 'px' }
    })
    addEventListener('pointerup', () => { if (arr) { arr.it.classList.remove('arrastando'); guardar(); arr = null } })
    el.addEventListener('dblclick', e => { const it = e.target.closest('.item-m'); if (!it) return; const i = D.mural.find(x => x.id === it.dataset.id); if (i.src) aviso(`Abre a ficha em ${i.src === 'livro' ? 'Livros' : 'Filmes'}`) })
    el.addEventListener('click', e => {
      if (e.target.closest('[data-menu]')) { $('.menu-m', el).hidden = !$('.menu-m', el).hidden; return }
      const p = e.target.closest('[data-pw]'); if (p) { parede = p.dataset.pw; render(); return }
      const h = e.target.closest('[data-hex]'); if (h) { navigator.clipboard?.writeText(h.dataset.hex).catch(() => { }); aviso(`${h.dataset.hex} copiado`); return }
      if (e.target.closest('[data-nova]')) { aviso('Parede nova: nome, cor e, se quiser, ligada a uma música ou projeto'); return }
      const a = e.target.closest('[data-add]'); if (a) {
        const id = 'n' + Date.now(), base = { id, p: parede, x: 30 + Math.random() * 30, y: 120 + Math.random() * 200, w: 200, r: Math.round(Math.random() * 8 - 4), pino: '#ff4fb0' }
        if (a.dataset.add === 'frase') D.mural.push({ ...base, tipo: 'frase', txt: prompt('Frase', 'a madrugada também tem horário de pico') || 'frase nova', fonte: 'ideia minha' })
        if (a.dataset.add === 'cor') D.mural.push({ ...base, tipo: 'cor', w: 110, c: prompt('Cor (hex)', '#2de1ff') || '#2de1ff' })
        if (a.dataset.add === 'link') D.mural.push({ ...base, tipo: 'link', t: 'Link colado: prévia com título e imagem', s: 'site.com', g: 'linear-gradient(135deg,#2de1ff,#ff4fb0)' })
        guardar(); render()
      }
    })
    el.addEventListener('contextmenu', e => { const h = e.target.closest('[data-hex]'); if (!h) return; e.preventDefault(); D.mural.push({ id: 'n' + Date.now(), p: parede, tipo: 'cor', c: h.dataset.hex, x: 70, y: 560, w: 110, r: 3, pino: '#fff' }); render(); aviso('Cor fixada na parede') })
    function receber(file) { if (!file?.type.startsWith('image/')) return; const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'), k = Math.min(1, 1600 / img.width); cv.width = img.width * k; cv.height = img.height * k; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); const id = 'u' + Date.now(); IMGS[id + '360x250'] = cv; D.mural.push({ id, p: parede, tipo: 'img', img: id, leg: 'colado agora', x: 40, y: 140, w: 220, r: -2, pino: '#ff4fb0' }); render(); aviso('Imagem comprimida (WebP 1600 px) e presa na parede') }; img.src = URL.createObjectURL(file) }
    document.addEventListener('paste', e => { if (!el.closest('.tela.on')) return; const f = [...(e.clipboardData?.files || [])][0]; if (f) receber(f) })
    el.addEventListener('dragover', e => e.preventDefault()); el.addEventListener('drop', e => { e.preventDefault(); receber(e.dataTransfer.files[0]) })
    // as imagens geradas usam o tamanho como chave; colar usa um tamanho fixo
    const orig = imagem; void orig
    const mq = matchMedia('(max-width:700px)'); const ajusta = () => { const m = mq.matches ? 'mosaico' : 'cortica'; if (m !== modo) { modo = m; render() } }
    if (modo === 'auto') { modo = mq.matches ? 'mosaico' : 'cortica'; mq.addEventListener('change', ajusta) }
    render()
  }

  // ---------- ouvir uma fita (no protótipo, todas tocam a ideia de exemplo) ----------
  let fitaTocando = null
  async function ouvirFita(btn) {
    if (fitaTocando) { try { fitaTocando.s.stop() } catch { } fitaTocando.b.classList.remove('tocando'); const era = fitaTocando.b; fitaTocando = null; if (era === btn) return }
    const buf = await (ouvirFita.buf ??= ideiaExemplo()), c = audio(), s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); s.start()
    btn.classList.add('tocando'); fitaTocando = { s, b: btn }; s.onended = () => { btn.classList.remove('tocando'); if (fitaTocando?.s === s) fitaTocando = null }
  }
  function fitaDetalhe(f) {
    const mus = D.musicas.find(m => m.id === f.mus)
    if (f.tipo === 'texto') return `<div class="rot">Ideia escrita · ${esc(f.quando)}</div><p style="font:italic 700 22px/1.25 Georgia,serif;margin:8px 0 12px">${esc(f.t)}</p>
      <div class="lin">${mus ? `<span class="chip">${icone('musica')} em ${esc(mus.t)}</span>` : '<span class="chip">solta</span>'}<button class="btn cor peq" data-acao="virar">${icone('musica')} Virar música</button><button class="btn s peq" data-acao="juntar">Juntar a…</button></div>`
    return `<div class="rot">${f.origem === 'whats' ? 'Do WhatsApp, pelo Atalho' : f.origem === 'importada' ? 'Importada' : 'Gravada aqui'} · ${esc(f.quando)} · ${fmt(f.dur)}</div>
      <h3 class="titulo" style="font-size:34px;margin:6px 0 10px">${esc(f.t)}</h3>
      <div class="lin" style="margin-bottom:10px"><button class="btn cor" data-ouvir>${icone('play')} Ouvir</button>
        ${f.tom ? `<span class="chip ${f.tomDet ? 'det' : ''}" title="${f.tomDet ? 'detectado, toque para confirmar' : 'confirmado'}">${esc(f.tom)}</span>` : '<span class="chip det">tom ?</span>'}
        ${f.bpm ? `<span class="chip ${f.bpmDet ? 'det' : ''}">${f.bpm} BPM</span>` : '<span class="chip">sem tempo fixo</span>'}${f.marcas ? `<span class="chip">◆ ${f.marcas} marcadores</span>` : ''}</div>
      <div class="lin">${mus ? `<span class="chip">${icone('musica')} em ${esc(mus.t)}</span>` : '<span class="chip">solta</span>'}<button class="btn s peq" data-acao="virar">Virar música</button><button class="btn s peq" data-acao="juntar">Juntar a…</button><button class="btn s peq" data-acao="wav">${icone('baixar')} WAV</button><button class="btn s peq" data-acao="transc">${icone('ia')} Transcrever</button></div>
      <p class="peq suave" style="margin:10px 0 0">Tracejado = detectado no aparelho, ainda não confirmado.</p>`
  }
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-ouvir]'); if (o) { ouvirFita(o.closest('[data-fita]') || o); return }
    const a = e.target.closest('[data-acao]'); if (a) aviso({ virar: 'Virou música, na etapa Ideia', juntar: 'Escolha a música: a fita entra nela', wav: 'WAV gerado no aparelho', transc: 'Gemini transcreve a letra cantada (rascunho)' }[a.dataset.acao])
  })

  // ================= MONTAGEM =================
  function montarMusica(raiz = document) {
    const p = n => $$(`[data-p="${n}"]`, raiz)
    p('letra').forEach(letra); p('teclado').forEach(teclado); p('campo').forEach(campoH); p('tocador').forEach(tocador)
    p('estrutura').forEach(e => estrutura(e, { vertical: e.dataset.vertical != null, alto: +(e.dataset.alto || 150) })); p('ab').forEach(abAudio); p('refs').forEach(referencias)
    p('etapas').forEach(etapas); p('rimas').forEach(rimas); p('rasc').forEach(rascunho)
    p('versoes').forEach(e => versoes(e, $('[data-p="diff"]', raiz)))
    p('gravar').forEach(e => gravar(e)); p('mural').forEach(e => mural(e, { modo: e.dataset.modo || 'auto', chave: 'm2-mural-' + (window.DIRECAO?.letra || 'x'), limpo: 'limpo' in e.dataset }))
    raiz.addEventListener('click', e => {
      const c = e.target.closest('[data-cifra]'); if (c) { M.cifra = !M.cifra; c.setAttribute('aria-pressed', M.cifra); mudou() }
      const g = e.target.closest('[data-graus]'); if (g) { M.graus = !M.graus; g.setAttribute('aria-pressed', M.graus); mudou() }
      if (e.target.closest('[data-colar]')) { const t = prompt('Cole a cifra do site (acordes na linha de cima):', 'Am               F\nA cidade apaga a luz devagar'); if (t) aviso('Convertida: ' + deSite(t).split('\n')[0]) }
      if (e.target.closest('[data-palco]')) ES.palco.abrir()
    })
  }
  function trilho() {
    const t = $('.trilho'); if (!t || t.children.length) return
    t.innerHTML = `<span class="n">N</span>${[['mesa', 'Mesa', 'mesa'], ['fitas', 'Fitas', 'fita'], ['gravar', 'Gravar', 'rec'], ['musica', 'Música', 'musica'], ['mural', 'Mural', 'mural']].map(([id, n, i]) => `<a href="#" data-ir="${id}" title="${n}">${icone(i)}</a>`).join('')}
      ${['hoje', 'casa', 'dinheiro', 'eu', 'cultura', 'mundo', 'estudos'].map(a => `<hr style="--c:var(--${a})">`).join('')}`
  }

  addEventListener('DOMContentLoaded', () => {
    const DIR = window.DIRECAO || { letra: '?', nome: '' }
    const bar = document.createElement('div'); bar.className = 'pbar'
    bar.innerHTML = `<a href="index.html">← M2 Estúdio</a><b>${DIR.letra} · ${DIR.nome}</b>` + TELAS.map(([id, n]) => `<button data-ir-barra="${id}">${n}</button>`).join('') +
      `<button data-ir-barra="palco">Palco</button><span class="esp"></span><button data-a="tema">Claro / escuro</button><button data-a="iphone">iPhone</button>`
    document.body.prepend(bar)
    const abas = document.createElement('nav'); abas.className = 'abas'
    abas.innerHTML = ABAS.map(([id, n, i]) => `<button data-ir="${id}" class="${id === 'gravar' ? 'rec' : ''}">${icone(i)}${n}</button>`).join('')
    $('.app').append(abas)
    const pal = document.createElement('div'); pal.className = 'palco-ip'; document.body.append(pal)
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.irBarra) ir(b.dataset.irBarra)
      if (b.dataset.a === 'tema') { html.dataset.tema = html.dataset.tema === 'escuro' ? 'claro' : 'escuro'; const f = $('iframe', pal); if (f) f.contentDocument.documentElement.dataset.tema = html.dataset.tema; document.dispatchEvent(new Event('tema')) }
      if (b.dataset.a === 'iphone') { const on = html.classList.toggle('modo-iphone'); b.setAttribute('aria-pressed', on); pal.innerHTML = on ? `<div class="iphone"><iframe title="iPhone" src="${location.pathname}?embed=1&tema=${html.dataset.tema}#${atual}"></iframe></div>` : '' }
    })
    document.addEventListener('click', e => { const a = e.target.closest('[data-ir]'); if (a) { e.preventDefault(); ir(a.dataset.ir) } })
    trilho()
    ES.palco = palco()
    window.DIRECAO?.montar?.()
    montarMusica()
    ir(location.hash.slice(1) || 'mesa')
  })

  window.ES = { fitaDetalhe, ouvirFita, D, M, ETAPAS, TIPOS, icone, aviso, fmt, esc, $, $$, ir, cassete, imagem, paleta, campo, tomPT, nomeTom, transpor, silabas, tonica, rimaDe, metrica, lerAcorde, voicing, detectarTom, detectarBpm, ideiaExemplo, renderMix, tocar, tocarAcorde, audio, mudou, ouvintes, segundosBloco, compassosDe, deSite, porAcorde }
})()
