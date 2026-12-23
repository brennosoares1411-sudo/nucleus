// Motor das rodas do Guarda-roupa: quatro engrenagens desenhadas à mão (fora do React, para girar a 60 quadros).
// Cima e baixo se encontram no meio; o calçado anda numa roda menor embaixo; os extras, numa meia roda à direita.
// Mola por roda, corrida quando gira e um clique por dente. Geometria adaptada do artifact "Hunting tooth closet".
import { cutout, loadImage, measure } from '@/lib/guarda-roupa-recorte'

export type RodaId = 'cima' | 'baixo' | 'pes' | 'extra'
export type ItemRoda = { id: string; src: string; codigo: string }
type Medida = { w: number; h: number; bw: number; ww: number; ax: number; dy: number; photo: boolean }
type Peca = HTMLElement & { _w?: number; _h?: number; _m?: Medida }
type Roda = { id: RodaId; itens: ItemRoda[]; els: Peca[]; vazia: HTMLElement | null; pos: number; vel: number; alvo: number; ult: number; arrasta: boolean; R: number
  corrida: { de: number; para: number; t0: number; dur: number } | null; g: SVGGElement; chave: string }
type Avisos = { mudou: (r: RodaId, id: string) => void; tocou: (r: RodaId, id: string) => void; vazia: () => void; parou: () => void }

const IDS: RodaId[] = ['cima', 'baixo', 'pes', 'extra']
const TIPO = { cima: 'top', baixo: 'bot', pes: 'pes', extra: 'extra' } as const
const mod = (a: number, n: number) => ((a % n) + n) % n
const perto = (d: number, n: number) => { d = mod(d, n); return d > n / 2 ? d - n : d }
const CABIDE = '<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M100 34v-8a11 11 0 1 0-11-11"/><path d="M100 34 18 74a6 6 0 0 0 3 11h158a6 6 0 0 0 3-11Z"/></svg>'

/** Mede o recorte (onde fica o corpo ou a cintura). Uma vez por foto. */
const medidas = new Map<string, Promise<Medida>>()
export function medirFoto(src: string, tipo: 'top' | 'bot' | 'pes' | 'extra'): Promise<Medida> {
  const k = `${tipo}|${src}`
  let p = medidas.get(k)
  if (!p) {
    p = fetch(src).then(r => { if (!r.ok) throw new Error('foto'); return r.blob() }).then(b => loadImage(b, 600)).then(c => {
      const x = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let vazios = 0, n = 0; for (let i = 3; i < x.length; i += 28) { n++; if (x[i] < 200) vazios++ }
      const inteira = vazios / n <= .03
      const m = measure(c, tipo, inteira ? 'photo' : 'alpha') as Medida
      return { ...m, w: c.width, h: c.height }
    })
    p.catch(() => medidas.delete(k)); medidas.set(k, p)
  }
  return p
}

/** Tira o fundo. url null = já estava sem fundo ou não deu (ver nota). */
export async function tirarFundo(src: string | Blob, tol = 50): Promise<{ url: string | null; nota: string; jaSemFundo: boolean }> {
  const c = await loadImage(typeof src === 'string' ? await fetch(src).then(r => r.blob()) : src, 600)
  const r = cutout(c, { tol }) as { canvas: HTMLCanvasElement; mode: 'cut' | 'alpha' | 'photo'; note: string }
  // Já sem fundo, mas com margem transparente em volta (o iPhone costuma deixar): apara, senão a peça fica pequena na roda.
  const jaSemFundo = r.mode === 'alpha', sobra = r.canvas.width < c.width * .94 || r.canvas.height < c.height * .94
  if (r.mode === 'photo' || (jaSemFundo && !sobra)) return { url: null, nota: r.note, jaSemFundo }
  const webp = r.canvas.toDataURL('image/webp', .88)
  return { url: webp.startsWith('data:image/webp') ? webp : r.canvas.toDataURL('image/png'), nota: '', jaSemFundo }
}

function dentes(R: number, N: number, fase: number) {
  const m = 2 * R / N, Ra = R + m * .9, Rr = R - m * 1.1, dl = 2 * Math.PI / N; let d = ''
  for (let k = 0; k < N; k++) { const a = fase + k * dl; for (const [r, o] of [[Rr, -.27], [Ra, -.13], [Ra, .13], [Rr, .27]]) { const an = a + o * dl; d += `${d ? 'L' : 'M'}${(r * Math.cos(an)).toFixed(1)} ${(r * Math.sin(an)).toFixed(1)}` } }
  return `${d}Z`
}
function raios(N: number, r0: number, r1: number, fase: number) {
  let s = ''
  for (let k = 0; k < N; k++) { const a = fase + (k + .5) * 2 * Math.PI / N, c = Math.cos(a), q = Math.sin(a); s += `<line x1="${(r0 * c).toFixed(1)}" y1="${(r0 * q).toFixed(1)}" x2="${(r1 * c).toFixed(1)}" y2="${(r1 * q).toFixed(1)}"/>` }
  return s
}

const OV = .035, CIMA = .94, BAIXO = 1.06, PES = .3
export class Motor {
  som = true
  girando = false
  private rodas: Record<RodaId, Roda>
  private G = { W: 0, H: 0, cx: 0, cy: 0, p: 300, yP: 0, xE: 0, yE: 0, pP: 0, pE: 0, sep: 0, sepAlvo: 0 }
  private rodando = false; private antes = 0; private ac: AudioContext | null = null; private ultClique = 0
  private quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  private fim = new AbortController(); private obs: ResizeObserver; private vivo = true
  private marca: { sujas: Set<string>; presas: Partial<Record<RodaId, boolean>> } = { sujas: new Set(), presas: {} }

  constructor(private palco: HTMLElement, private trilho: HTMLElement, svg: SVGSVGElement, private av: Avisos) {
    this.rodas = Object.fromEntries(IDS.map(id => [id, { id, itens: [], els: [], vazia: null, pos: 0, vel: 0, alvo: 0, ult: 0, arrasta: false, R: 0, corrida: null, g: svg.querySelector(`[data-roda="${id}"]`)!, chave: '' }])) as unknown as Record<RodaId, Roda>
    this.obs = new ResizeObserver(() => this.medir()); this.obs.observe(palco)
    this.gestos()
  }
  destruir() { this.vivo = false; this.fim.abort(); this.obs.disconnect(); this.trilho.textContent = ''; this.ac?.close().catch(() => {}) }

  private n(r: Roda) { return Math.max(r.itens.length, r.id === 'cima' || r.id === 'baixo' ? 7 : 8) } // roda com poucos dentes ficaria fechada demais
  private atual(r: Roda) { return r.itens.length ? r.itens[mod(r.alvo, r.itens.length)] : null }

  /** Troca as peças de uma roda, parando em `foco`. Se a lista é a mesma, só gira até lá. */
  pecas(id: RodaId, itens: ItemRoda[], foco: string | null) {
    const r = this.rodas[id], chave = itens.map(i => i.id + i.src).join()
    if (chave === r.chave && (itens.length || r.vazia)) { this.irPara(id, foco); return }
    r.chave = chave; r.els.forEach(e => e.remove()); r.vazia?.remove(); r.vazia = null
    r.itens = itens
    r.els = itens.map((it, i) => {
      const e = document.createElement('div') as unknown as Peca
      e.className = `gw-g ${id}${it.src ? '' : ' nada'}`; e.dataset.r = id; e.dataset.i = String(i)
      if (it.src) {
        const im = new Image(); im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = it.src; e.append(im)
        medirFoto(it.src, TIPO[id]).then(m => { if (!this.vivo || r.itens !== itens) return; e._m = m; e.classList.toggle('foto', m.photo); this.tamanho(r, i); this.desenhar() }).catch(() => {})
      } else { e.innerHTML = CABIDE; e._m = { w: 200, h: 120, bw: 1, ww: 1, ax: .5, dy: 0, photo: false } }
      for (const [c, t] of [['cod', it.codigo], ['carimbo', 'Suja']]) { const s = document.createElement('span'); s.className = c; s.textContent = t; e.append(s) }
      this.trilho.append(e); return e
    })
    if (!itens.length && id !== 'extra') {
      r.vazia = document.createElement('div'); r.vazia.className = `gw-g vazia ${id}`; r.vazia.dataset.r = id
      r.vazia.innerHTML = `${CABIDE}<span class="cod">${{ cima: 'Nada para cima', baixo: 'Nada para baixo', pes: 'Nenhum calçado' }[id]} · adicionar</span>`; this.trilho.append(r.vazia)
    }
    r.alvo = r.pos = r.ult = Math.max(0, itens.findIndex(i => i.id === foco)); r.vel = 0; r.corrida = null; r.arrasta = false
    this.medir(); this.marcar(this.marca.sujas, this.marca.presas)
  }
  irPara(id: RodaId, peca: string | null) {
    const r = this.rodas[id], i = r.itens.findIndex(x => x.id === peca); if (i < 0 || this.girando) return
    const d = perto(i - mod(r.alvo, r.itens.length), r.itens.length); if (d) { r.alvo += d; this.andar() }
  }
  marcar(sujas: Set<string>, presas: Partial<Record<RodaId, boolean>>) {
    this.marca = { sujas, presas }
    for (const id of IDS) { const r = this.rodas[id], a = this.atual(r); r.els.forEach((e, i) => { e.classList.toggle('suja', sujas.has(r.itens[i].id)); e.classList.toggle('presa', Boolean(presas[id]) && r.itens[i] === a) }) }
  }
  /** Corre as rodas pedidas até as peças sorteadas. */
  girar(alvos: Partial<Record<RodaId, string>>) {
    this.destravarSom(); if (this.girando) return
    const agora = performance.now(); let mexeu = false
    for (const id of IDS) {
      const r = this.rodas[id], n = r.itens.length, i = r.itens.findIndex(x => x.id === alvos[id]); if (alvos[id] == null || i < 0 || n < 2) continue
      let k = mod(i - mod(r.alvo, n), n); const min = { cima: 13, baixo: 17, pes: 15, extra: 11 }[id]; while (k < min) k += n
      r.alvo += k; mexeu = true
      if (this.quieto) { r.pos = r.alvo; r.ult = Math.round(r.pos) } else r.corrida = { de: r.pos, para: r.alvo, t0: agora, dur: { cima: 1500, baixo: 2150, pes: 2600, extra: 1900 }[id] + Math.min(700, k * 9) }
    }
    if (!mexeu || this.quieto) { this.desenhar(); this.av.parou(); return }
    this.girando = true; this.G.sepAlvo = Math.max(5, this.G.p * .022); this.andar()
  }

  // ---------- medidas ----------
  private medir() {
    const b = this.palco.getBoundingClientRect(), G = this.G; if (!b.width) return
    G.W = b.width; G.H = b.height
    const total = CIMA + BAIXO - 2 * OV - .12 + PES, y0 = 34, y1 = G.H - Math.max(26, G.H * .06), estreito = G.W < 560
    G.p = Math.min(estreito ? G.W * .58 : Math.min(460, G.W * .5), (y1 - y0) / total)
    G.cx = G.W / 2 - (estreito ? G.W * .045 : G.p * .1)
    G.cy = y0 + (y1 - y0 - total * G.p) / 2 + (CIMA - OV) * G.p
    G.yP = G.cy + (BAIXO - OV - .12 + PES + .05) * G.p; G.pP = G.p * .56
    G.pE = G.p * .5; G.yE = G.cy - G.p * .04; G.xE = G.W - Math.max(40, G.p * (estreito ? .2 : .26))
    const { cima, baixo, pes, extra } = this.rodas
    cima.R = this.n(cima) * G.p / (2 * Math.PI); baixo.R = this.n(baixo) * G.p / (2 * Math.PI); pes.R = this.n(pes) * G.pP / (2 * Math.PI); extra.R = this.n(extra) * G.pE / (2 * Math.PI)
    for (const r of [cima, baixo, pes, extra]) {
      r.els.forEach((_, i) => this.tamanho(r, i))
      const n = this.n(r), z = n * 5, m = 2 * r.R / z, fase = { cima: Math.PI / 2, baixo: -Math.PI / 2 + Math.PI / z, pes: -Math.PI / 2, extra: Math.PI }[r.id], dentro = r.R - m * 2.6
      r.g.innerHTML = `<path class="corpo" d="${dentes(r.R, z, fase)}"/><circle class="passo" r="${r.R.toFixed(1)}"/><circle r="${dentro.toFixed(1)}"/><circle r="${(G.p * .12).toFixed(1)}"/>${raios(n, dentro, r.id === 'cima' ? Math.max(G.p * .12, dentro - G.p * 1.25) : G.p * .12, fase)}`
      if (r.vazia) { const w = G.p * (r.id === 'pes' ? .3 : .46); r.vazia.style.width = `${w}px`; r.vazia.style.height = `${w * .6}px`
        r.vazia.style.transform = `translate(${G.cx - w / 2}px, ${r.id === 'cima' ? G.cy - .45 * G.p : r.id === 'baixo' ? G.cy + .25 * G.p : G.yP - w * .75}px)` }
    }
    this.palco.style.setProperty('--gw-x', `${G.cx}px`); this.palco.style.setProperty('--gw-y', `${G.cy}px`); this.palco.style.setProperty('--gw-p', `${G.p}px`)
    this.desenhar()
  }
  private tamanho(r: Roda, i: number) {
    const e = r.els[i], m = e._m, G = this.G; if (!m) return
    let w: number
    if (r.id === 'cima') w = m.photo ? .6 * G.p : .5 * G.p / m.bw
    else if (r.id === 'baixo') w = m.photo ? .6 * G.p : .4 * G.p / m.ww
    else { const cx = r.id === 'pes' ? .42 * G.p : .36 * G.p, cy = r.id === 'pes' ? .27 * G.p : .4 * G.p; w = Math.min(cx, cy * m.w / m.h) * (r.itens[i].src ? 1 : .6) }
    let h = w * m.h / m.w; const teto = r.id === 'baixo' ? BAIXO * G.p : r.id === 'cima' ? CIMA * G.p : h; if (h > teto) { w *= teto / h; h = teto }
    e._w = w; e._h = h; e.style.width = `${w}px`; e.style.height = `${h}px`
    e.style.transformOrigin = r.id === 'cima' ? `${m.ax * w}px ${h}px` : r.id === 'baixo' ? `${m.ax * w}px 0` : r.id === 'pes' ? `50% ${h}px` : '50% 50%'
  }
  private desenhar() {
    const G = this.G
    for (const id of IDS) {
      const r = this.rodas[id], n = r.itens.length, N = this.n(r)
      for (let i = 0; i < n; i++) {
        const e = r.els[i]; let d = i - r.pos; d -= n * Math.round(d / n); const ad = Math.abs(d)
        if (ad > 2.25 || !e._w || !e._h) { e.style.visibility = 'hidden'; continue }
        const th = d * 2 * Math.PI / N, s = 1 - .24 * Math.min(ad, 1) - .08 * Math.min(Math.max(ad - 1, 0), 1), m = e._m!
        let o = ad < 1 ? 1 - .5 * ad : Math.max(0, .5 * (1.9 - ad) / .9)
        if (n < 5) o *= Math.max(0, Math.min(1, (n / 2 - ad) / .4)) // em roda pequena, a peça some de um lado antes de voltar pelo outro
        const lado = r.R * Math.sin(th), sobe = r.R * (1 - Math.cos(th)); let x: number, y: number, g: number
        if (id === 'cima') { x = G.cx + lado - m.ax * e._w; y = G.cy - G.sep - sobe + OV * G.p - e._h * (1 - m.dy); g = -.5 * th }
        else if (id === 'baixo') { x = G.cx + lado - m.ax * e._w; y = G.cy + G.sep + sobe - OV * G.p; g = .4 * th }
        else if (id === 'pes') { x = G.cx + lado - e._w / 2; y = G.yP + G.sep + sobe - e._h; g = .7 * th }
        else { x = G.xE + sobe - e._w / 2; y = G.yE + lado - e._h / 2; g = -.4 * th }
        e.style.visibility = o < .02 ? 'hidden' : 'visible'; e.style.opacity = o.toFixed(3)
        e.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${g.toFixed(4)}rad) scale(${s.toFixed(4)})`
        e.style.zIndex = String({ cima: 30, baixo: 20, pes: 26, extra: 38 }[id] - Math.round(ad * 4)); e.style.setProperty('--f', Math.min(1, ad * 3).toFixed(2))
      }
      const c = { cima: [G.cx, G.cy - G.sep - r.R, 1], baixo: [G.cx, G.cy + G.sep + r.R, -1], pes: [G.cx, G.yP + G.sep + r.R, -1], extra: [G.xE + r.R, G.yE, 1] }[id]
      r.g.setAttribute('transform', `translate(${c[0].toFixed(1)} ${c[1].toFixed(1)}) rotate(${(c[2] * r.pos * 360 / N).toFixed(3)})`)
    }
  }

  // ---------- movimento ----------
  private andar() { if (this.rodando) return; this.rodando = true; this.trilho.classList.add('anda'); this.antes = performance.now(); requestAnimationFrame(this.quadro) }
  private quadro = (ts: number) => {
    if (!this.vivo) return
    const dt = Math.min(.034, (ts - this.antes) / 1000 || .016), G = this.G; this.antes = ts; let ativo = false
    for (const id of IDS) {
      const r = this.rodas[id]
      if (r.arrasta) ativo = true
      else if (r.corrida) {
        const u = Math.max(0, Math.min(1, (ts - r.corrida.t0) / r.corrida.dur)); r.pos = r.corrida.de + (r.corrida.para - r.corrida.de) * (1 - (1 - u) ** 4); r.vel = 0; ativo = true
        if (u >= 1) { r.pos = r.alvo; r.corrida = null; this.clique(id, true) }
      } else if (this.quieto) { r.pos = r.alvo; r.vel = 0 }
      else { r.vel += (150 * (r.alvo - r.pos) - 20 * r.vel) * dt; r.pos += r.vel * dt; if (Math.abs(r.alvo - r.pos) < .0006 && Math.abs(r.vel) < .004) { r.pos = r.alvo; r.vel = 0 } else ativo = true }
      const q = Math.round(r.pos); if (q !== r.ult) { r.ult = q; this.clique(id) }
    }
    const ds = G.sepAlvo - G.sep; if (Math.abs(ds) > .05) { G.sep += ds * Math.min(1, dt * 14); ativo = true } else G.sep = G.sepAlvo
    this.desenhar()
    if (this.girando && IDS.every(i => !this.rodas[i].corrida)) { this.girando = false; G.sepAlvo = 0; ativo = true; this.av.parou() }
    if (ativo) requestAnimationFrame(this.quadro); else { this.rodando = false; this.trilho.classList.remove('anda') }
  }
  private virar(r: Roda, d: number) { if (r.itens.length < 2 || this.girando) return; r.alvo += d; this.andar(); this.av.mudou(r.id, this.atual(r)!.id) }
  destravarSom() { if (this.ac || !this.som) return; try { this.ac = new AudioContext(); if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}) } catch { this.ac = null } }
  private clique(id: RodaId, para = false) {
    const ac = this.ac; if (!ac || !this.som || ac.state !== 'running') return
    const t = ac.currentTime; if (!para) { if (t - this.ultClique < .026) return; this.ultClique = t }
    const agudo = { cima: 1, baixo: .66, pes: .85, extra: 1.25 }[id], o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), dur = para ? .16 : .05
    o.type = 'square'; o.frequency.setValueAtTime((para ? 520 : 1900) * agudo, t); o.frequency.exponentialRampToValueAtTime((para ? 180 : 700) * agudo, t + dur * .6)
    f.type = 'bandpass'; f.frequency.value = para ? 600 : 2400 * agudo; f.Q.value = para ? 1.2 : 3
    g.gain.setValueAtTime(para ? .11 : .05, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    o.connect(f); f.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + .01)
  }

  // ---------- gestos: arrastar cada roda; tocar na vizinha traz para o meio; tocar na do meio abre a ficha ----------
  private gestos() {
    const { palco } = this, G = this.G, signal = this.fim.signal
    const zona = (e: PointerEvent | WheelEvent): Roda => {
      const g = (e.target as Element).closest?.<HTMLElement>('.gw-g'); if (g?.dataset.r) return this.rodas[g.dataset.r as RodaId]
      const b = palco.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top
      return this.rodas[x > G.xE - G.p * .2 && Math.abs(y - G.yE) < G.p * .75 ? 'extra' : y < G.cy ? 'cima' : y > G.yP - G.p * .28 ? 'pes' : 'baixo']
    }
    let a: { r: Roda; ini: number; mexeu: boolean; p0: number; ult: number; t: number; v: number; el: HTMLElement | null } | null = null
    const eixo = (r: Roda, e: PointerEvent) => r.id === 'extra' ? e.clientY : e.clientX
    const passo = (r: Roda) => 1 / ({ cima: G.p, baixo: G.p, pes: G.pP, extra: G.pE }[r.id] * .9)
    palco.addEventListener('pointerdown', e => {
      if (e.button || this.girando || (e.target as Element).closest('button')) return
      const r = zona(e); a = { r, ini: eixo(r, e), mexeu: false, p0: 0, ult: eixo(r, e), t: performance.now(), v: 0, el: (e.target as Element).closest<HTMLElement>('.gw-g') }
      try { palco.setPointerCapture(e.pointerId) } catch { /* ponteiro já solto */ }
    }, { signal })
    palco.addEventListener('pointermove', e => {
      if (!a || a.r.itens.length < 2) return
      const c = eixo(a.r, e), k = passo(a.r)
      if (!a.mexeu) { if (Math.abs(c - a.ini) < 6) return; a.mexeu = true; a.p0 = a.r.pos; a.ini = c; a.r.arrasta = true; a.r.vel = 0; if (a.r.id !== 'extra') G.sepAlvo = Math.max(6, G.p * .028); palco.classList.add('arrasta'); this.destravarSom() }
      const t = performance.now(); if (t > a.t) a.v = .7 * a.v + .3 * (-(c - a.ult) * k / ((t - a.t) / 1000))
      a.ult = c; a.t = t; a.r.pos = a.p0 - (c - a.ini) * k; this.andar()
    }, { signal })
    const solta = (e: PointerEvent) => {
      if (!a) return; const d = a; a = null; palco.classList.remove('arrasta')
      if (d.mexeu) {
        d.r.arrasta = false; G.sepAlvo = 0; const impulso = performance.now() - d.t < 90 ? Math.max(-2.5, Math.min(2.5, d.v * .16)) : 0
        d.r.alvo = Math.round(d.r.pos + impulso); d.r.vel = 0; this.andar(); this.av.mudou(d.r.id, this.atual(d.r)!.id)
      } else if (e.type === 'pointerup' && d.el) {
        this.destravarSom(); if (d.el.classList.contains('vazia')) return this.av.vazia()
        const i = Number(d.el.dataset.i), dl = perto(i - mod(d.r.alvo, d.r.itens.length), d.r.itens.length)
        if (dl) this.virar(d.r, dl); else if (d.r.itens[i].id) this.av.tocou(d.r.id, d.r.itens[i].id)
      }
    }
    palco.addEventListener('pointerup', solta, { signal }); palco.addEventListener('pointercancel', solta, { signal })
    let soma = 0, ultPasso = 0, ultRoda = 0
    palco.addEventListener('wheel', e => {
      if (innerWidth < 1000) return
      e.preventDefault(); const t = performance.now(); if (t - ultRoda > 220) soma = 0; ultRoda = t
      soma += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (Math.abs(soma) > 46 && t - ultPasso > 115) { this.virar(zona(e), soma > 0 ? 1 : -1); soma = 0; ultPasso = t }
    }, { passive: false, signal })
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); this.virar(this.rodas[e.shiftKey ? 'baixo' : 'cima'], e.key === 'ArrowRight' ? 1 : -1) }
    }, { signal })
  }
}
