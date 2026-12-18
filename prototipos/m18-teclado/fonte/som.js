// M18 · som de verdade: Tone.js com o piano Salamander (CC BY 3.0, as mesmas amostras do Estúdio), metrônomo,
// contagem, loop, andamento ao vivo, gravações simuladas para o A/B, gravação real e o microfone (nota, acorde, latência).
;(() => {
  const PPQ = 192
  let kit = null
  const AMOSTRAS = ['Ds2', 'A2', 'Ds3', 'A3', 'Ds4', 'A4', 'Ds5']

  function preparar() {
    if (!kit) kit = (async () => {
      const T = window.Tone
      await T.start()
      const B = window.PIANO_B64 || {}
      const urls = Object.fromEntries(AMOSTRAS.map(n => [n.replace('s', '#'), B[n] ? 'data:audio/mpeg;base64,' + B[n] : `../../../public/estudio/piano/${n}.mp3`]))
      const saida = new T.Volume(-2).toDestination()
      const mk = () => new T.Sampler({ urls, release: 1.1 }).connect(saida)
      const d = mk(), e = mk(), mel = mk()
      const clique = new T.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 } }).toDestination()
      clique.volume.value = -14
      await T.loaded()
      T.getTransport().PPQ = PPQ
      return { T, d, e, mel, clique, saida }
    })().catch(err => { kit = null; throw err })
    return kit
  }

  // ---------- eventos: o que soa (e acende) em cada batida ----------
  /** Monta as notas da música para um modo. o = { modo, nivel, arpejo, comAcordes, facil, transp } */
  function eventos(m, o) {
    const s = o.transp || 0, tomD = TK.transporTom(m.tom, s), ev = []
    const nomeAc = a => TK.transpor(o.facil ? TK.facil(a) : a, s, tomD)
    let ant = null
    for (const c of m.acordes) {
      const nm = nomeAc(c.a)
      if (o.modo === 'acordes') {
        const v = TK.voicing(nm, ant, 55, 74); if (!v) continue; ant = v.mao
        const ds = TK.dedos(v.mao, v.raiz, 'd')
        const baixo = v.baixo + 12
        if (o.arpejo) {
          const seq = [...v.mao, v.mao[1]]
          for (let k = 0; k < c.dur * 2; k++) ev.push({ b: c.b + k / 2, dur: 0.5, n: seq[k % seq.length], mao: 'd', dedo: ds[v.mao.indexOf(seq[k % seq.length])], tipo: 'acorde', ac: nm })
        } else if (o.nivel === 3) {
          for (let k = 0; k < c.dur; k++) v.mao.forEach((n, i) => ev.push({ b: c.b + k, dur: 0.85, n, mao: 'd', dedo: ds[i], tipo: 'acorde', ac: nm, fraco: k > 0 }))
        } else v.mao.forEach((n, i) => ev.push({ b: c.b, dur: c.dur, n, mao: 'd', dedo: ds[i], tipo: 'acorde', ac: nm }))
        if (o.nivel >= 2) ev.push({ b: c.b, dur: c.dur, n: baixo, mao: 'e', dedo: 5, tipo: 'baixo', ac: nm })
      } else if (o.comAcordes) {
        const v = TK.voicing(TK.facil(nm), ant, 48, 60); if (!v) continue; ant = v.mao
        const ds = TK.dedos(v.mao, v.raiz, 'e')
        v.mao.forEach((n, i) => ev.push({ b: c.b, dur: c.dur, n, mao: 'e', dedo: ds[i], tipo: 'acorde', ac: nm }))
      }
    }
    if (o.modo === 'melodia') for (const n of m.melodia) ev.push({ b: n.b, dur: n.dur, n: n.n + s, mao: 'd', dedo: n.dedo, tipo: 'melodia', troca: n.troca })
    return ev.sort((a, b) => a.b - b.b || a.n - b.n)
  }
  /** Acorde (nome) que vale na batida b. */
  const acordeEm = (m, b, o) => { const c = [...m.acordes].reverse().find(c => c.b <= b + 1e-6); if (!c) return null; const s = o.transp || 0; return TK.transpor(o.facil ? TK.facil(c.a) : c.a, s, TK.transporTom(m.tom, s)) }

  // ---------- tocador ----------
  const estado = { tocando: false, ini: 0, fim: 48, ultimo: -1, aoVolta: null, contando: false, inicioConta: 0, durConta: 0 }
  async function tocar(m, o) {
    const k = await preparar(), { T } = k, tr = T.getTransport()
    estado.tocando = false; tr.stop(); tr.cancel(0); tr.loop = false
    tr.bpm.value = m.bpm * (o.tempo || 1)
    const ev = eventos(m, o).filter(e => e.b >= o.ini - 1e-6 && e.b < o.fim - 1e-6)
    const vol = o.vol || {}
    const inst = e => e.tipo === 'melodia' ? k.mel : e.mao === 'e' ? k.e : k.d
    const db = v => v <= 0 ? -Infinity : 20 * Math.log10(v)
    k.d.volume.value = o.mudo?.d ? -Infinity : db(vol.d ?? 1)
    k.e.volume.value = o.mudo?.e ? -Infinity : db(vol.e ?? 0.8)
    k.mel.volume.value = o.mudo?.d ? -Infinity : db(vol.d ?? 1)
    for (const e of ev) tr.schedule(t => {
      const dur = T.Ticks(Math.round(e.dur * PPQ * 0.96)).toSeconds()
      inst(e).triggerAttackRelease(TK.SUST[e.n % 12] + (Math.floor(e.n / 12) - 1), dur, t, e.tipo === 'melodia' ? 0.8 : e.fraco ? 0.38 : e.tipo === 'baixo' ? 0.6 : 0.5)
    }, Math.round(e.b * PPQ) + 'i')
    if (o.metronomo) tr.scheduleRepeat(t => { const b = Math.round(tr.ticks / PPQ); k.clique.triggerAttackRelease(b % m.porCompasso === 0 ? 'C6' : 'G5', '32n', t) }, '4n', 0)
    tr.loop = o.loop !== false; tr.loopStart = Math.round(o.ini * PPQ) + 'i'; tr.loopEnd = Math.round(o.fim * PPQ) + 'i'
    Object.assign(estado, { tocando: true, ini: o.ini, fim: o.fim, ultimo: -1, aoVolta: o.aoVolta || null, aoFim: o.aoFim || null })
    const batida = 60 / tr.bpm.value, agora = T.now() + 0.08
    if (o.contagem) {
      for (let i = 0; i < m.porCompasso; i++) k.clique.triggerAttackRelease(i === 0 ? 'C6' : 'G5', '32n', agora + i * batida)
      Object.assign(estado, { contando: true, inicioConta: agora, durConta: batida * m.porCompasso })
      tr.start(agora + batida * m.porCompasso, Math.round(o.ini * PPQ) + 'i')
    } else { estado.contando = false; tr.start(agora, Math.round(o.ini * PPQ) + 'i') }
    vigiar()
  }
  function vigiar() {
    if (!estado.tocando || !kit) return
    kit.then(k => {
      const p = posicao()
      if (p != null) {
        if (estado.ultimo >= 0 && p + 0.05 < estado.ultimo) estado.aoVolta?.()
        if (!k.T.getTransport().loop && p >= estado.fim - 0.02) { parar(); estado.aoFim?.() }
        estado.ultimo = p
      }
    })
    requestAnimationFrame(vigiar)
  }
  /** Batida atual (fracionária), ou contagem negativa (−4…0) antes de começar. */
  function posicao() {
    if (!estado.tocando || !window.Tone) return null
    const T = window.Tone, tr = T.getTransport()
    if (estado.contando) { const falta = estado.inicioConta + estado.durConta - T.now(); if (falta > 0) return estado.ini - falta / (60 / tr.bpm.value); estado.contando = false }
    return tr.ticks / PPQ
  }
  const contagemEm = () => { const p = posicao(); return p != null && p < estado.ini ? Math.ceil(estado.ini - p) : 0 }
  function mudarTempo(m, t) { if (window.Tone) window.Tone.getTransport().bpm.rampTo(m.bpm * t, 0.3) }
  function parar(silencioso) {
    estado.tocando = false
    if (!window.Tone || !kit) return
    kit.then(k => { const tr = k.T.getTransport(); tr.stop(); tr.cancel(0); tr.loop = false; if (!silencioso) [k.d, k.e, k.mel].forEach(s => s.releaseAll()) })
  }
  async function nota(n, mao = 'd', dur = 0.9) { const k = await preparar(); (mao === 'e' ? k.e : k.d).triggerAttackRelease(TK.SUST[n % 12] + (Math.floor(n / 12) - 1), dur, undefined, 0.7) }
  async function notas(ns, dur = 1.2) { const k = await preparar(); k.d.triggerAttackRelease(ns.map(n => TK.SUST[n % 12] + (Math.floor(n / 12) - 1)), dur, undefined, 0.6) }

  // ---------- metrônomo avulso ----------
  let metro = null
  /** Metrônomo avulso com relógio próprio (agenda à frente), sem usar o Transport da música. */
  async function metronomo(bpm, porCompasso, aoBater) {
    const k = await preparar(), T = k.T
    pararMetronomo()
    let i = 0, prox = T.now() + 0.06
    metro = { bpm, porCompasso, timer: 0 }
    metro.timer = setInterval(() => {
      while (prox < T.now() + 0.12) {
        const j = i % metro.porCompasso
        k.clique.triggerAttackRelease(j === 0 ? 'C6' : 'G5', '32n', prox)
        setTimeout(() => aoBater(j), Math.max(0, (prox - T.now()) * 1000))
        prox += 60 / metro.bpm; i++
      }
    }, 25)
    return metro
  }
  function pararMetronomo() { if (metro) { clearInterval(metro.timer); metro = null } }

  // ---------- gravações simuladas (para o A/B sem precisar gravar) ----------
  let sim = null
  /** Toca "a sua gravação" de um mês: mais lenta e com erros conforme o mês. Começa na batida `de`. */
  async function tocarGravacao(g, m, de = 0, aoAndar) {
    const k = await preparar(), T = k.T
    pararGravacao()
    const ev = eventos(m, { modo: 'melodia', comAcordes: true }).filter(e => e.b >= de)
    const seg = 60 / (m.bpm * g.tempo), t0 = T.now() + 0.05
    let semente = g.mes.charCodeAt(0) * 7 + g.mes.charCodeAt(1)
    const rnd = () => (semente = (semente * 9301 + 49297) % 233280) / 233280
    for (const e of ev) {
      const erra = rnd() < g.erros, atraso = (rnd() - 0.5) * g.erros * 0.5 + (erra && rnd() < 0.5 ? 0.25 : 0)
      const n = erra && e.tipo === 'melodia' ? e.n + (rnd() < 0.5 ? 1 : -1) : e.n
      const quando = t0 + (e.b - de) * seg + atraso * seg
      ;(e.mao === 'e' ? k.e : k.mel).triggerAttackRelease(TK.SUST[n % 12] + (Math.floor(n / 12) - 1), e.dur * seg * 0.95, quando, e.mao === 'e' ? 0.35 : 0.65 - g.erros)
    }
    const fim = t0 + (m.total - de) * seg
    sim = { t0, seg, de, fim, raf: 0 }
    const passo = () => { if (!sim) return; const b = sim.de + (T.now() - sim.t0) / sim.seg; aoAndar?.(Math.min(b, m.total)); if (T.now() < sim.fim) sim.raf = requestAnimationFrame(passo); else sim = null }
    passo()
    return (m.total - de) * seg
  }
  function pararGravacao() { if (sim) { cancelAnimationFrame(sim.raf); sim = null } if (kit) kit.then(k => { k.mel.releaseAll(); k.e.releaseAll() }) }

  // ---------- microfone ----------
  let mic = null
  async function abrirMic() {
    if (mic) return mic
    await preparar()
    const ctx = window.Tone.getContext().rawContext
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    const fonte = ctx.createMediaStreamSource(stream)
    const an = ctx.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.2
    fonte.connect(an)
    mic = { ctx, stream, fonte, an, buf: new Float32Array(an.fftSize), freq: new Float32Array(an.frequencyBinCount) }
    return mic
  }
  function fecharMic() { if (mic) { mic.stream.getTracks().forEach(t => t.stop()); mic.fonte.disconnect(); mic = null } }
  /** YIN simplificado: { midi, cents, clareza, rms } ou null. */
  function ouvirNota() {
    if (!mic) return null
    const { an, buf, ctx } = mic
    an.getFloatTimeDomainData(buf)
    let rms = 0; for (const v of buf) rms += v * v; rms = Math.sqrt(rms / buf.length)
    if (rms < 0.012) return { rms }
    const N = 2048, d = new Float32Array(N / 2)
    for (let tau = 1; tau < N / 2; tau++) { let s = 0; for (let i = 0; i < N / 2; i++) { const x = buf[i] - buf[i + tau]; s += x * x } d[tau] = s }
    let soma = 0, tau = -1; const c = new Float32Array(N / 2); c[0] = 1
    for (let t = 1; t < N / 2; t++) { soma += d[t]; c[t] = d[t] * t / (soma || 1) }
    for (let t = 20; t < N / 2; t++) if (c[t] < 0.15) { while (t + 1 < N / 2 && c[t + 1] < c[t]) t++; tau = t; break }
    if (tau < 0) return { rms }
    const a = c[tau - 1], b = c[tau], cc = c[tau + 1] ?? b, desl = (a - cc) / (2 * (a - 2 * b + cc) || 1)
    const f = ctx.sampleRate / (tau + desl), midiF = 69 + 12 * Math.log2(f / 440), midi = Math.round(midiF)
    return { midi, cents: Math.round((midiF - midi) * 100), clareza: 1 - b, rms, f }
  }
  /** Croma (12 valores) para conferir acorde — experimental. */
  function ouvirCroma() {
    if (!mic) return null
    const { an, freq, ctx } = mic
    an.getFloatFrequencyData(freq)
    const cr = new Array(12).fill(0), bin = ctx.sampleRate / an.fftSize
    for (let i = 3; i < freq.length; i++) { const f = i * bin; if (f < 80 || f > 2000) continue; const mag = Math.pow(10, freq[i] / 20); const p = TK.mod(Math.round(69 + 12 * Math.log2(f / 440))); cr[p] += mag * mag }
    const mx = Math.max(...cr) || 1
    return cr.map(v => v / mx)
  }
  /** O acorde soou? As notas do acorde precisam estar entre as mais fortes do croma. */
  function acordeBate(cr, nome) { const c = TK.lerAcorde(TK.facil(nome)); if (!c || !cr) return false; const pcs = c.iv.map(i => TK.mod(c.raiz + i)); const ord = cr.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]); return pcs.filter(p => ord.includes(p)).length >= 3 && pcs.every(p => cr[p] > 0.18) }

  /** Mede a latência de ida e volta: toca 5 cliques e vê quando o microfone escuta. */
  async function medirLatencia(aoMedir) {
    const k = await preparar(), m = await abrirMic(), T = k.T, ctx = m.ctx
    const proc = ctx.createScriptProcessor(256, 1, 1), mudo = ctx.createGain(); mudo.gain.value = 0
    m.fonte.connect(proc); proc.connect(mudo); mudo.connect(ctx.destination)
    const res = []; let esperando = null, base = 0
    const ruido = await new Promise(r => { let mx = 0, n = 0; proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); for (const v of d) mx = Math.max(mx, Math.abs(v)); if (++n > 30) r(mx) } })
    base = Math.max(0.05, ruido * 3)
    proc.onaudioprocess = e => {
      if (esperando == null) return
      const d = e.inputBuffer.getChannelData(0), t0 = e.playbackTime - d.length / ctx.sampleRate - (ctx.baseLatency || 0)
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > base) { const t = t0 + i / ctx.sampleRate; if (t > esperando + 0.005) { res.push((t - esperando) * 1000); aoMedir?.(res.slice()); esperando = null }; break }
    }
    for (let i = 0; i < 5; i++) {
      const quando = T.now() + 0.15
      esperando = quando
      k.clique.triggerAttackRelease('C7', '16n', quando, 1)
      await new Promise(r => setTimeout(r, 700))
      esperando = null
    }
    proc.disconnect(); mudo.disconnect()
    res.sort((a, b) => a - b)
    return res.length ? Math.round(res[Math.floor(res.length / 2)]) : null
  }

  // ---------- gravação real (o que você tocou) ----------
  let rec = null
  async function gravar() {
    const m = await abrirMic()
    const tipo = MediaRecorder.isTypeSupported?.('audio/mp4') ? 'audio/mp4' : 'audio/webm'
    const r = new MediaRecorder(m.stream, { mimeType: tipo }), partes = []
    r.ondataavailable = e => partes.push(e.data)
    const pronto = new Promise(res => { r.onstop = () => res(URL.createObjectURL(new Blob(partes, { type: tipo }))) })
    r.start(); rec = { r, pronto, t0: Date.now() }
    return rec
  }
  async function pararGravar() { if (!rec) return null; rec.r.stop(); const url = await rec.pronto; const s = (Date.now() - rec.t0) / 1000; rec = null; return { url, s } }

  TK.som = { preparar, eventos, acordeEm, tocar, parar, posicao, contagemEm, mudarTempo, nota, notas, metronomo, pararMetronomo, tocarGravacao, pararGravacao, abrirMic, fecharMic, ouvirNota, ouvirCroma, acordeBate, medirLatencia, gravar, pararGravar, estado, PPQ }
})()
