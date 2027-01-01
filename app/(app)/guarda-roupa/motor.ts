// Motor das rodas do Guarda-roupa: três engrenagens desenhadas à mão (fora do React, para girar a 60 quadros).
// Parado, só a peça do meio aparece. Ao arrastar ou girar, a engrenagem e as vizinhas surgem (ver vai de 0 a 1) e depois somem.
// Mola por roda, corrida no sorteio e um clique por dente. Geometria adaptada do artifact "Hunting tooth closet".
import { cutout, loadImage, measure } from '@/lib/guarda-roupa-recorte'

export type RodaId = 'cima' | 'baixo' | 'pes'
export type ItemRoda = { id: string; src: string; nome: string }
type Medida = { w: number; h: number; bw: number; ww: number; ax: number; dy: number; photo: boolean }
type Peca = HTMLElement & { _w?: number; _h?: number; _m?: Medida }
type Roda = { id: RodaId; itens: ItemRoda[]; els: Peca[]; vazia: HTMLElement | null; pos: number; vel: number; alvo: number; ult: number; arrasta: boolean; R: number; ver: number
  corrida: { de: number; para: number; t0: number; dur: number } | null; g: SVGGElement; chave: string }
type Avisos = { mudou: (r: RodaId, id: string) => void; tocou: (r: RodaId, id: string) => void; vazia: () => void; parou: () => void; mediu: (g: Geometria) => void; passou: (r: RodaId | null) => void }
export type Geometria = { W: number; H: number; cx: number; cy: number; p: number; yP: number; sep: number; sepAlvo: number }

export const IDS: RodaId[] = ['cima', 'baixo', 'pes']
const TIPO = { cima: 'top', baixo: 'bot', pes: 'pes' } as const
const mod = (a: number, n: number) => ((a % n) + n) % n
const perto = (d: number, n: number) => { d = mod(d, n); return d > n / 2 ? d - n : d }
const CABIDE = '<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M100 34v-8a11 11 0 1 0-11-11"/><path d="M100 34 18 74a6 6 0 0 0 3 11h158a6 6 0 0 0 3-11Z"/></svg>'

/** Mede o recorte (onde fica o corpo ou a cintura). Uma vez por foto. */
const medidas = new Map<string, Promise<Medida>>()
export function medirFoto(src: string, tipo: 'top' | 'bot' | 'pes'): Promise<Medida> {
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
// Alturas em múltiplos do passo p. ALTO é o espaço reservado para a peça de cima; CIMA, o máximo que ela pode ocupar.
const OV = .035, ALTO = .76, CIMA = .94, BAIXO = 1.06, PES = .34, PASSO_PES = .62
export class Motor {
  som = true
  girando = false
  quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  private rodas: Record<RodaId, Roda>
  private G: Geometria = { W: 0, H: 0, cx: 0, cy: 0, p: 300, yP: 0, sep: 0, sepAlvo: 0 }
  private rodando = false; private antes = 0; private ac: AudioContext | null = null; private ultClique = 0
  private fim = new AbortController(); private obs: ResizeObserver; private vivo = true

  constructor(private palco: HTMLElement, private trilho: HTMLElement, svg: SVGSVGElement, private av: Avisos) {
    this.rodas = Object.fromEntries(IDS.map(id => [id, { id, itens: [], els: [], vazia: null, pos: 0, vel: 0, alvo: 0, ult: 0, arrasta: false, R: 0, ver: 0, corrida: null, g: svg.querySelector(`[data-roda="${id}"]`)!, chave: '-' }])) as unknown as Record<RodaId, Roda>
    this.obs = new ResizeObserver(() => this.medir()); this.obs.observe(palco)
    this.gestos()
  }
  destruir() { this.vivo = false; this.fim.abort(); this.obs.disconnect(); this.trilho.textContent = ''; this.ac?.close().catch(() => {}) }

  private n(r: Roda) { return Math.max(r.itens.length, r.id === 'pes' ? 8 : 7) } // roda com poucos dentes ficaria fechada demais
  private atual(r: Roda) { return r.itens.length ? r.itens[mod(r.alvo, r.itens.length)] : null }

  /** Troca as peças de uma roda, parando em `foco`. Se a lista é a mesma, só gira até lá. */
  pecas(id: RodaId, itens: ItemRoda[], foco: string | null) {
    const r = this.rodas[id], chave = itens.map(i => i.id + i.src).join()
    if (chave === r.chave) { this.irPara(id, foco); return }
    r.chave = chave; r.els.forEach(e => e.remove()); r.vazia?.remove(); r.vazia = null
    r.itens = itens
    r.els = itens.map((it, i) => {
      const e = document.createElement('div') as unknown as Peca
      e.className = 'gw-g'; e.dataset.r = id; e.dataset.i = String(i)
      const im = new Image(); im.alt = it.nome; im.draggable = false; im.decoding = 'async'; im.src = it.src; e.append(im)
      medirFoto(it.src, TIPO[id]).then(m => { if (!this.vivo || r.itens !== itens) return; e._m = m; e.classList.toggle('foto', m.photo); this.tamanho(r, i); this.desenhar() }).catch(() => {})
      this.trilho.append(e); return e
    })
    if (!itens.length) {
      r.vazia = document.createElement('button'); r.vazia.onclick = () => this.av.vazia(); r.vazia.className = 'gw-g vazia'; r.vazia.dataset.r = id
      r.vazia.innerHTML = `${CABIDE}<span>${{ cima: 'Adicionar parte de cima', baixo: 'Adicionar parte de baixo', pes: 'Adicionar calçado' }[id]}</span>`; this.trilho.append(r.vazia)
    }
    r.alvo = r.pos = r.ult = Math.max(0, itens.findIndex(i => i.id === foco)); r.vel = 0; r.corrida = null; r.arrasta = false
    this.medir()
  }
  irPara(id: RodaId, peca: string | null) {
    const r = this.rodas[id], i = r.itens.findIndex(x => x.id === peca); if (i < 0 || this.girando) return
    const d = perto(i - mod(r.alvo, r.itens.length), r.itens.length); if (d) { r.alvo += d; this.andar() }
  }
  /** Corre as rodas pedidas até as peças sorteadas. */
  girar(alvos: Partial<Record<RodaId, string>>) {
    this.destravarSom(); if (this.girando) return
    const agora = performance.now(); let mexeu = false
    for (const id of IDS) {
      const r = this.rodas[id], n = r.itens.length, i = r.itens.findIndex(x => x.id === alvos[id]); if (alvos[id] == null || i < 0 || n < 2) continue
      let k = mod(i - mod(r.alvo, n), n); const min = { cima: 9, baixo: 12, pes: 10 }[id]; while (k < min) k += n
      r.alvo += k; mexeu = true
      if (this.quieto) { r.pos = r.alvo; r.ult = Math.round(r.pos) } else r.corrida = { de: r.pos, para: r.alvo, t0: agora, dur: { cima: 1200, baixo: 1700, pes: 2100 }[id] + Math.min(700, k * 9) }
    }
    if (!mexeu || this.quieto) { this.desenhar(); this.av.parou(); return }
    this.girando = true; this.G.sepAlvo = Math.max(5, this.G.p * .022); this.andar()
  }

  // ---------- medidas ----------
  private medir() {
    const b = this.palco.getBoundingClientRect(), G = this.G; if (!b.width) return
    G.W = b.width; G.H = b.height
    const total = ALTO + BAIXO - 2 * OV - .12 + PES, margem = Math.max(14, G.H * .045)
    G.p = Math.min(G.W * .66, (G.H - 2 * margem) / total)
    G.cx = G.W / 2 - (G.W < 560 ? G.W * .07 : 0)
    G.cy = (G.H - total * G.p) / 2 + (ALTO - OV) * G.p
    G.yP = G.cy + (BAIXO - OV - .12 + PES) * G.p
    for (const id of IDS) {
      const r = this.rodas[id], n = this.n(r), z = n * 5, fase = { cima: Math.PI / 2, baixo: -Math.PI / 2 + Math.PI / z, pes: -Math.PI / 2 }[id]
      r.R = n * G.p * (id === 'pes' ? PASSO_PES : 1) / (2 * Math.PI)
      r.els.forEach((_, i) => this.tamanho(r, i))
      r.g.innerHTML = r.itens.length ? `<path class="corpo" d="${dentes(r.R, z, fase)}"/><circle r="${(r.R - 2 * r.R / z * 2.6).toFixed(1)}"/>` : ''
      if (r.vazia) { const w = Math.max(150, G.p * .5); r.vazia.style.width = `${w}px`
        r.vazia.style.transform = `translate(${G.cx - w / 2}px, ${id === 'cima' ? G.cy - .5 * G.p : id === 'baixo' ? G.cy + .25 * G.p : G.yP - .3 * G.p}px)` }
    }
    this.desenhar(); this.av.mediu({ ...G })
  }
  private tamanho(r: Roda, i: number) {
    const e = r.els[i], m = e._m, p = this.G.p; if (!m) return
    let w = r.id === 'cima' ? (m.photo ? .6 * p : .5 * p / m.bw) : r.id === 'baixo' ? (m.photo ? .6 * p : .4 * p / m.ww) : Math.min(.5 * p, .36 * p * m.w / m.h)
    let h = w * m.h / m.w; const teto = r.id === 'baixo' ? BAIXO * p : r.id === 'cima' ? CIMA * p : h; if (h > teto) { w *= teto / h; h = teto }
    e._w = w; e._h = h; e.style.width = `${w}px`; e.style.height = `${h}px`
    e.style.transformOrigin = r.id === 'cima' ? `${m.ax * w}px ${h}px` : r.id === 'baixo' ? `${m.ax * w}px 0` : `50% ${h}px`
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
        if (ad >= .5) o *= r.ver                                          // vizinhas só enquanto a roda mexe
        if (n > 1 && n < 5) o *= Math.max(0, Math.min(1, (n / 2 - ad) / .4)) // em roda pequena, a peça some de um lado antes de voltar pelo outro
        const lado = r.R * Math.sin(th), sobe = r.R * (1 - Math.cos(th)); let x: number, y: number, g: number
        if (id === 'cima') { x = G.cx + lado - m.ax * e._w; y = G.cy - G.sep - sobe + OV * G.p - e._h * (1 - m.dy); g = -.5 * th }
        else if (id === 'baixo') { x = G.cx + lado - m.ax * e._w; y = G.cy + G.sep + sobe - OV * G.p; g = .4 * th }
        else { x = G.cx + lado - e._w / 2; y = G.yP + G.sep + sobe - e._h; g = .7 * th }
        e.style.visibility = o < .02 ? 'hidden' : 'visible'; e.style.opacity = o.toFixed(3)
        e.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${g.toFixed(4)}rad) scale(${s.toFixed(4)})`
        e.style.zIndex = String({ cima: 30, baixo: 20, pes: 26 }[id] - Math.round(ad * 4))
      }
      const [cy, lado] = { cima: [G.cy - G.sep - r.R, 1], baixo: [G.cy + G.sep + r.R, -1], pes: [G.yP + G.sep + r.R, -1] }[id]
      r.g.style.opacity = r.ver.toFixed(3)
      r.g.setAttribute('transform', `translate(${G.cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(lado * r.pos * 360 / N).toFixed(3)})`)
    }
  }

  // ---------- movimento ----------
  private andar() { if (this.rodando) return; this.rodando = true; this.trilho.classList.add('anda'); this.antes = performance.now(); requestAnimationFrame(this.quadro) }
  private quadro = (ts: number) => {
    if (!this.vivo) return
    const dt = Math.min(.034, (ts - this.antes) / 1000 || .016), G = this.G; this.antes = ts; let ativo = false
    for (const id of IDS) {
      const r = this.rodas[id]; let mexe = true
      if (r.arrasta) { /* a mão manda na posição */ }
      else if (r.corrida) {
        const u = Math.max(0, Math.min(1, (ts - r.corrida.t0) / r.corrida.dur)); r.pos = r.corrida.de + (r.corrida.para - r.corrida.de) * (1 - (1 - u) ** 4); r.vel = 0
        if (u >= 1) { r.pos = r.alvo; r.corrida = null; this.clique(id, true) }
      } else if (this.quieto) { mexe = false; r.pos = r.alvo; r.vel = 0 }
      else { r.vel += (150 * (r.alvo - r.pos) - 20 * r.vel) * dt; r.pos += r.vel * dt; if (Math.abs(r.alvo - r.pos) < .003 && Math.abs(r.vel) < .02) { mexe = false; r.pos = r.alvo; r.vel = 0 } }
      const q = Math.round(r.pos); if (q !== r.ult) { r.ult = q; this.clique(id) }
      const a = mexe ? 1 : 0
      if (Math.abs(a - r.ver) > .01) { r.ver += (a - r.ver) * Math.min(1, dt * (a ? 14 : 5)); mexe = true } else r.ver = a
      if (mexe) ativo = true
    }
    const ds = G.sepAlvo - G.sep; if (Math.abs(ds) > .05) { G.sep += ds * Math.min(1, dt * 14); ativo = true } else G.sep = G.sepAlvo
    this.desenhar()
    if (this.girando && IDS.every(i => !this.rodas[i].corrida)) { this.girando = false; G.sepAlvo = 0; ativo = true; this.av.parou() }
    if (ativo) requestAnimationFrame(this.quadro); else { this.rodando = false; this.trilho.classList.remove('anda') }
  }
  virar(id: RodaId, d: number) { const r = this.rodas[id]; if (r.itens.length < 2 || this.girando) return; this.destravarSom(); r.alvo += d; this.andar(); this.av.mudou(id, this.atual(r)!.id) }
  destravarSom() { if (this.ac || !this.som) return; try { this.ac = new AudioContext(); if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}) } catch { this.ac = null } }
  private clique(id: RodaId, para = false) {
    const ac = this.ac; if (!ac || !this.som || ac.state !== 'running') return
    const t = ac.currentTime; if (!para) { if (t - this.ultClique < .026) return; this.ultClique = t }
    const agudo = { cima: 1, baixo: .66, pes: .85 }[id], o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), dur = para ? .16 : .05
    o.type = 'square'; o.frequency.setValueAtTime((para ? 520 : 1900) * agudo, t); o.frequency.exponentialRampToValueAtTime((para ? 180 : 700) * agudo, t + dur * .6)
    f.type = 'bandpass'; f.frequency.value = para ? 600 : 2400 * agudo; f.Q.value = para ? 1.2 : 3
    g.gain.setValueAtTime(para ? .11 : .05, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    o.connect(f); f.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + .01)
  }

  // ---------- gestos: arrastar cada roda; tocar numa parte mostra as opções dela ----------
  private gestos() {
    const { palco } = this, G = this.G, signal = this.fim.signal
    const zona = (e: PointerEvent | WheelEvent): Roda => {
      const g = (e.target as Element).closest?.<HTMLElement>('.gw-g'); if (g?.dataset.r) return this.rodas[g.dataset.r as RodaId]
      const y = e.clientY - palco.getBoundingClientRect().top
      return this.rodas[y < G.cy ? 'cima' : y > G.yP - G.p * PES ? 'pes' : 'baixo']
    }
    let a: { r: Roda; ini: number; mexeu: boolean; p0: number; ult: number; t: number; v: number } | null = null
    const passo = (r: Roda) => 1 / (G.p * (r.id === 'pes' ? PASSO_PES : 1) * .9)
    palco.addEventListener('pointerdown', e => {
      if (e.button || this.girando || (e.target as Element).closest('button')) return
      const r = zona(e); a = { r, ini: e.clientX, mexeu: false, p0: 0, ult: e.clientX, t: performance.now(), v: 0 }
      try { palco.setPointerCapture(e.pointerId) } catch { /* ponteiro já solto */ }
    }, { signal })
    palco.addEventListener('pointermove', e => {
      if (!a) { if (e.pointerType === 'mouse') { const el = (e.target as Element).closest?.<HTMLElement>('.gw-g:not(.vazia)'); this.av.passou((el?.dataset.r as RodaId) ?? null) } return }
      if (a.r.itens.length < 2) return
      const c = e.clientX, k = passo(a.r)
      if (!a.mexeu) { if (Math.abs(c - a.ini) < 6) return; a.mexeu = true; a.p0 = a.r.pos; a.ini = c; a.r.arrasta = true; a.r.vel = 0; G.sepAlvo = Math.max(6, G.p * .028); palco.classList.add('arrasta'); this.destravarSom() }
      const t = performance.now(); if (t > a.t) a.v = .7 * a.v + .3 * (-(c - a.ult) * k / ((t - a.t) / 1000))
      a.ult = c; a.t = t; a.r.pos = a.p0 - (c - a.ini) * k; this.andar()
    }, { signal })
    const solta = (e: PointerEvent) => {
      if (!a) return; const d = a; a = null; palco.classList.remove('arrasta')
      if (d.mexeu) {
        d.r.arrasta = false; G.sepAlvo = 0; const impulso = performance.now() - d.t < 90 ? Math.max(-2.5, Math.min(2.5, d.v * .16)) : 0
        d.r.alvo = Math.round(d.r.pos + impulso); d.r.vel = 0; this.andar(); this.av.mudou(d.r.id, this.atual(d.r)!.id)
      } else if (e.type === 'pointerup') {
        this.destravarSom(); const x = this.atual(d.r); if (x) this.av.tocou(d.r.id, x.id)
      }
    }
    palco.addEventListener('pointerup', solta, { signal }); palco.addEventListener('pointercancel', solta, { signal })
    palco.addEventListener('pointerleave', () => { if (!a) this.av.passou(null) }, { signal })
    let soma = 0, ultPasso = 0, ultRoda = 0
    palco.addEventListener('wheel', e => {
      if (innerWidth < 1000) return
      e.preventDefault(); const t = performance.now(); if (t - ultRoda > 220) soma = 0; ultRoda = t
      soma += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (Math.abs(soma) > 46 && t - ultPasso > 115) { this.virar(zona(e).id, soma > 0 ? 1 : -1); soma = 0; ultPasso = t }
    }, { passive: false, signal })
  }
}
