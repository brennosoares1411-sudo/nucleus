'use client'
// Apartamento em 3D (estilo casa de bonecas): paredes cortadas na altura do peito, cada lado com a cor real do cômodo,
// chão pintado pelas rotinas, móveis montados com caixas arredondadas e alfinetes flutuando sobre o que tem pendência.
// Carregado só no navegador (next/dynamic), para o three.js não pesar no iPhone quando a planta 2D basta.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { limites, type Abertura, type Movel, type Planta, type Sala } from '@/lib/planta'

export type Alvo = { tipo: 'sala' | 'movel' | 'pin'; id: string }
export type Pin = { id: string; x: number; y: number; z: number; n: number; cor: string }
export type Chao = Record<string, 'emdia' | 'quase' | 'atrasada' | null>
type Props = { planta: Planta; chao: Chao; pins: Pin[]; sel: Alvo | null; tocar: (a: Alvo | null) => void; altura?: number | string }

const H = 1.25 // altura das paredes cortadas
const E = .06  // meia espessura (cada cômodo pinta o seu lado)
const CHAO: Record<string, string> = { emdia: '#5dbb63', quase: '#f2c230', atrasada: '#e5533d' }

// ---------- Peças ----------
const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .78, metalness: .02, ...extra })
function caixa(w: number, h: number, d: number, cor: string | THREE.Material, x = 0, y = 0, z = 0, raio = .03) {
  const r = Math.max(.002, Math.min(raio, w / 2.2, h / 2.2, d / 2.2))
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), typeof cor === 'string' ? mat(cor) : cor)
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true
  return m
}
function cilindro(r: number, h: number, cor: string, x = 0, y = 0, z = 0, topo = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(topo, r, h, 20), mat(cor)); m.position.set(x, y + h / 2, z); m.castShadow = true; return m
}
const escurecer = (cor: string, k = .75) => `#${new THREE.Color(cor).multiplyScalar(k).getHexString()}`
const clarear = (cor: string, k = .35) => `#${new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), k).getHexString()}`

/** Modelo de cada tipo, em coordenadas locais: centro no chão, frente para +z. */
function modelo(m: Movel): THREE.Group {
  const g = new THREE.Group(), { w, d, h, cor } = m
  const add = (...o: THREE.Object3D[]) => g.add(...o)
  switch (m.tipo) {
    case 'sofa':
      add(caixa(w, h * .45, d, cor, 0, .06, 0, .06), caixa(w, h * .55, d * .28, cor, 0, h * .45, -d * .36, .06),
        caixa(.16, h * .65, d, escurecer(cor, .9), -w / 2 + .08, .06, 0, .06), caixa(.16, h * .65, d, escurecer(cor, .9), w / 2 - .08, .06, 0, .06))
      for (const k of [-1, 1]) add(caixa(w / 2 - .2, .12, d * .62, clarear(cor, .12), k * (w / 4 - .02), h * .45 + .06, d * .1, .05))
      break
    case 'poltrona':
      add(caixa(w, h * .45, d, cor, 0, .05, 0, .06), caixa(w, h * .5, d * .25, cor, 0, h * .45, -d * .38, .06)); break
    case 'cama':
      add(caixa(w, .25, d, '#8a6a4f', 0, 0, 0, .03), caixa(w - .04, .2, d - .06, cor, 0, .25, .02, .06), caixa(w + .04, .95, .08, '#6e4a2f', 0, 0, -d / 2 - .02, .03))
      for (const k of [-1, 1]) add(caixa(w / 2 - .12, .1, .32, '#ffffff', k * w / 4, .45, -d / 2 + .25, .05))
      add(caixa(w - .02, .04, d * .55, '#9cb4d8', 0, .45, d * .2, .02))
      break
    case 'rack':
      add(caixa(w, h, d, cor, 0, 0, 0, .02), caixa(w * .78, .62, .05, '#111318', 0, h + .08, -d * .1, .01), caixa(.2, .08, .14, '#2a2a2a', 0, h, -d * .1))
      break
    case 'aparador':
      add(caixa(w, h, d, cor, 0, .1, 0, .02), caixa(w * .45, .12, d * .8, '#6fae9b', -w * .12, h + .1, 0, .02))
      for (const x of [-w / 2 + .05, w / 2 - .05]) for (const z of [-d / 2 + .05, d / 2 - .05]) add(cilindro(.015, .1, '#3a3a3a', x, 0, z))
      { const disco = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .01, 32), mat('#151515')); disco.position.set(-w * .12, h + .23, 0); add(disco) }
      add(caixa(.18, .3, .18, '#d8b25a', w * .3, h + .1, 0, .04))
      break
    case 'bar':
      add(caixa(w, h, d, cor, 0, 0, 0, .02))
      for (const [x, c] of [[-.15, '#2e7d4f'], [0, '#7b2d26'], [.15, '#c9a227']] as const) add(cilindro(.035, .28, c, x, h, 0, .02))
      break
    case 'luminaria':
      for (const a of [0, 2.1, 4.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, h), mat('#7a5a3a')); p.position.set(Math.cos(a) * .12, h / 2, Math.sin(a) * .12); p.rotation.set(Math.sin(a) * .16, 0, -Math.cos(a) * .16); add(p) }
      { const c = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, .3, 24, 1, true), mat(cor, { side: THREE.DoubleSide, emissive: '#ffd58a', emissiveIntensity: .35 })); c.position.y = h; add(c) }
      break
    case 'planta':
      add(cilindro(w * .38, h * .35, '#c86f4a', 0, 0, 0, w * .45))
      for (const [x, y, z, r] of [[0, .62, 0, .22], [.1, .75, .05, .16], [-.1, .7, -.04, .17]] as const) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(r * w / .4, 1), mat(cor, { flatShading: true })); f.position.set(x, y * h, z); f.castShadow = true; add(f) }
      break
    case 'estante':
      add(caixa(w, h, d, cor, 0, 0, 0, .015))
      for (let k = 1; k < 5; k++) for (let b = 0; b < 7; b++) add(caixa(.07, .22, d * .7, ['#c0392b', '#2c3e50', '#d4a017', '#16a085', '#8e44ad'][(k + b) % 5], -w / 2 + .12 + b * .12, k * h / 5 - .2, .03, .005))
      break
    case 'geladeira':
      add(caixa(w, h, d, cor, 0, 0, 0, .05), caixa(w - .02, .01, .01, '#c9c9c9', 0, h * .66, d / 2), caixa(.03, .3, .03, '#bdbdbd', w * .35, h * .72, d / 2 + .01), caixa(.03, .4, .03, '#bdbdbd', w * .35, h * .2, d / 2 + .01))
      break
    case 'fogao': {
      // Com altura do chão (z), é cooktop: placa de vidro em cima da bancada, sem forno.
      const z0 = m.z ?? 0, cook = z0 > 0
      add(caixa(w, h, d, cook ? '#151517' : cor, 0, z0, 0, cook ? .01 : .02))
      for (const x of [-.12, .12]) for (const z of [-.12, .12]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .006, 20), mat(cook ? '#3a3a3e' : '#111')); q.position.set(x, z0 + h + .004, z); add(q) }
      if (!cook) add(caixa(w * .8, .3, .01, '#555', 0, h * .25, d / 2 + .005, .005))
      break
    }
    case 'bancada':
      add(caixa(w, h - .04, d, cor, 0, 0, 0, .015), caixa(w + .02, .04, d + .02, '#f4f1ea', 0, h - .04, 0, .01), caixa(.45, .02, .35, '#b8bcc2', -w * .2, h - .01, 0, .03))
      for (let k = 0; k < Math.round(w / .4); k++) add(caixa(.01, h * .7, .005, escurecer(cor), -w / 2 + (k + 1) * w / Math.round(w / .4), .08, d / 2 + .003, 0))
      break
    case 'armario-alto':
      add(caixa(w, h, d, cor, 0, m.z ?? 1.5, 0, .015))
      for (let k = 1; k < Math.round(w / .5); k++) add(caixa(.01, h - .04, .005, escurecer(cor), -w / 2 + k * w / Math.round(w / .5), (m.z ?? 1.5) + .02, d / 2 + .003, 0))
      return g
    case 'maquina':
      add(caixa(w, h, d, cor, 0, 0, 0, .04))
      { const o = new THREE.Mesh(new THREE.TorusGeometry(.18, .03, 12, 32), mat('#9aa3ab', { metalness: .4, roughness: .3 })); o.position.set(0, h * .45, d / 2 + .01); add(o)
        const v = new THREE.Mesh(new THREE.CircleGeometry(.16, 32), mat('#3b4d5c', { roughness: .15 })); v.position.set(0, h * .45, d / 2 + .012); add(v) }
      break
    case 'armario-limpeza': case 'guarda-roupa': case 'sapateira':
      add(caixa(w, h, d, cor, 0, 0, 0, .02))
      { const portas = Math.max(1, Math.round(w / .5))
        for (let k = 1; k < portas; k++) add(caixa(.012, h - .06, .006, escurecer(cor, .7), -w / 2 + k * w / portas, .03, d / 2 + .003, 0))
        for (let k = 0; k < portas; k++) add(caixa(.02, .16, .02, '#d9d4c7', -w / 2 + (k + .5) * w / portas + (k % 2 ? -.08 : .08), h * .5, d / 2 + .012, .005)) }
      break
    case 'arara':
      for (const x of [-w / 2 + .03, w / 2 - .03]) add(cilindro(.015, h, cor, x, 0, 0))
      { const b = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, w), mat(cor)); b.rotation.z = Math.PI / 2; b.position.y = h - .05; add(b) }
      for (let k = 0; k < 7; k++) add(caixa(.05, .7 + (k % 3) * .12, .38, ['#2c3e50', '#c0392b', '#ecf0f1', '#7f8c8d', '#d4a373', '#34495e', '#e9c46a'][k], -w / 2 + .15 + k * (w - .3) / 6, h - .85 - (k % 3) * .12, 0, .02))
      break
    case 'escrivaninha':
      add(caixa(w, .04, d, cor, 0, h - .04, 0, .01))
      for (const x of [-w / 2 + .04, w / 2 - .04]) for (const z of [-d / 2 + .04, d / 2 - .04]) add(caixa(.04, h - .04, .04, '#2a2a2a', x, 0, z, .005))
      add(caixa(.6, .36, .03, '#141518', 0, h + .12, -d * .25, .01), caixa(.08, .12, .08, '#2a2a2a', 0, h, -d * .25), caixa(.42, .02, .14, '#333', 0, h, d * .12, .005))
      break
    case 'cadeira-escritorio':
      add(cilindro(.03, .42, '#222'), caixa(w * .85, .1, d * .85, cor, 0, .42, 0, .04), caixa(w * .8, h - .55, .1, cor, 0, .55, -d * .36, .04))
      for (let k = 0; k < 5; k++) { const p = caixa(.04, .03, .3, '#222', Math.cos(k * 1.256) * .13, 0, Math.sin(k * 1.256) * .13, .005); p.rotation.y = -k * 1.256 + Math.PI / 2; add(p) }
      break
    case 'cadeira':
      add(caixa(w, .05, d, cor, 0, .43, 0, .01), caixa(w, h - .48, .04, cor, 0, .48, -d / 2 + .02, .01))
      for (const x of [-w / 2 + .03, w / 2 - .03]) for (const z of [-d / 2 + .03, d / 2 - .03]) add(caixa(.035, .43, .035, escurecer(cor), x, 0, z, .005))
      break
    case 'mesa':
      add(caixa(w, .05, d, cor, 0, h - .05, 0, .015))
      for (const x of [-w / 2 + .06, w / 2 - .06]) for (const z of [-d / 2 + .06, d / 2 - .06]) add(caixa(.05, h - .05, .05, escurecer(cor), x, 0, z, .01))
      break
    case 'criado':
      add(caixa(w, h, d, cor, 0, 0, 0, .02), caixa(.12, .25, .12, '#f3e6c8', 0, h, 0, .05)); break
    case 'vaso':
      add(caixa(w * .9, h * .9, d * .6, cor, 0, 0, d * .12, .1), caixa(w, .3, .18, cor, 0, h * .9, -d / 2 + .09, .04)); break
    case 'pia-banheiro':
      add(caixa(w, h - .05, d, '#7a6a5a', 0, 0, 0, .015), caixa(w + .02, .05, d + .02, cor, 0, h - .05, 0, .01), caixa(.4, .05, .3, '#ffffff', 0, h, 0, .08),
        caixa(w * .9, .8, .02, '#cfe4ee', 0, h + .35, -d / 2 + .01, .01))
      break
    case 'box':
      add(caixa(w, .04, d, '#eeeeee', 0, 0, 0, .01))
      { const vidro = mat(cor, { transparent: true, opacity: .28, roughness: .05 })
        add(caixa(w, h, .015, vidro, 0, .04, d / 2), caixa(.015, h, d, vidro, -w / 2, .04, 0)) }
      add(cilindro(.015, h, '#b0b0b0', w / 2 - .08, 0, -d / 2 + .08))
      break
    case 'tapete':
      { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(cor, { roughness: 1 })); t.position.y = h / 2 + .005; t.receiveShadow = true; add(t) }
      return g
    default:
      add(caixa(w, h, d, cor, 0, m.z ?? 0, 0, .03))
  }
  return g
}

// ---------- Texto como textura ----------
function rotulo(texto: string, cor = '#1b1b1b', fundo: string | null = null, px = 56) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d')!
  ctx.font = `800 ${px}px Archivo, system-ui, sans-serif`
  const w = Math.ceil(ctx.measureText(texto).width) + px, h = Math.ceil(px * 1.5)
  c.width = w; c.height = h
  ctx.font = `800 ${px}px Archivo, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  if (fundo) { ctx.fillStyle = fundo; ctx.beginPath(); ctx.roundRect(0, 0, w, h, h / 2); ctx.fill() }
  ctx.fillStyle = cor; ctx.fillText(texto, w / 2, h / 2 + 2)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return { t, aspecto: w / h }
}

// ---------- Paredes: cada cômodo pinta o lado de dentro; portas abrem vão, janelas e cortinas cortam no peitoril ----------
function paredes(s: Sala, aberturas: Abertura[], grupo: THREE.Group) {
  const alto = s.externo ? .45 : H
  const m = mat(s.parede), topo = mat(clarear(s.parede, .5))
  const lados: { x0: number; y0: number; x1: number; y1: number; nx: number; ny: number }[] = [
    { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y, nx: 0, ny: 1 }, { x0: s.x, y0: s.y + s.h, x1: s.x + s.w, y1: s.y + s.h, nx: 0, ny: -1 },
    { x0: s.x, y0: s.y, x1: s.x, y1: s.y + s.h, nx: 1, ny: 0 }, { x0: s.x + s.w, y0: s.y, x1: s.x + s.w, y1: s.y + s.h, nx: -1, ny: 0 },
  ]
  for (const l of lados) {
    const horiz = l.y0 === l.y1, ini = horiz ? l.x0 : l.y0, fim = horiz ? l.x1 : l.y1
    // Aberturas nesta linha.
    const vaos = aberturas.filter(a => (horiz ? a.rot % 180 === 0 && Math.abs(a.y - l.y0) < .1 : a.rot % 180 === 90 && Math.abs(a.x - l.x0) < .1))
      .map(a => { const c = horiz ? a.x : a.y; return { a, de: Math.max(ini, c - a.w / 2), ate: Math.min(fim, c + a.w / 2) } }).filter(v => v.ate > v.de).sort((p, q) => p.de - q.de)
    const pedaco = (de: number, ate: number, y0: number, y1: number, material = m) => {
      if (ate - de < .01 || y1 - y0 < .01) return
      const len = ate - de, meio = (de + ate) / 2
      const geo = new THREE.BoxGeometry(horiz ? len : E, y1 - y0, horiz ? E : len)
      const p = new THREE.Mesh(geo, [material, material, topo, material, material, material])
      p.position.set(horiz ? meio : l.x0 + l.nx * E / 2, y0 + (y1 - y0) / 2, horiz ? l.y0 + l.ny * E / 2 : meio)
      p.castShadow = true; p.receiveShadow = true; grupo.add(p)
    }
    let c = ini
    for (const v of vaos) {
      pedaco(c, v.de, 0, alto)
      if (v.a.tipo === 'janela' && !s.externo) {
        pedaco(v.de, v.ate, 0, .9)
        const vidro = new THREE.Mesh(new THREE.BoxGeometry(horiz ? v.ate - v.de : .02, alto - .9, horiz ? .02 : v.ate - v.de), mat('#bfe3f2', { transparent: true, opacity: .45, roughness: .05 }))
        vidro.position.set(horiz ? (v.de + v.ate) / 2 : l.x0 + l.nx * E / 2, .9 + (alto - .9) / 2, horiz ? l.y0 + l.ny * E / 2 : (v.de + v.ate) / 2); grupo.add(vidro)
      }
      if (v.a.tipo === 'cortina' && !s.externo) {
        const pano = new THREE.Mesh(new THREE.BoxGeometry(horiz ? (v.ate - v.de) * .45 : .05, alto, horiz ? .05 : (v.ate - v.de) * .45), mat('#9a948a', { roughness: 1 }))
        pano.position.set(horiz ? v.de + (v.ate - v.de) * .22 : l.x0 + l.nx * .08, alto / 2, horiz ? l.y0 + l.ny * .08 : v.de + (v.ate - v.de) * .22); pano.castShadow = true; grupo.add(pano)
      }
      c = Math.max(c, v.ate)
    }
    pedaco(c, fim, 0, alto)
  }
}

export default function Planta3D({ planta, chao, pins, sel, tocar, altura = 520 }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const estado = useRef<{ cena: THREE.Scene; mundo: THREE.Group; camera: THREE.OrthographicCamera; render: THREE.WebGLRenderer; controles: OrbitControls; pins: THREE.Object3D[]; alvos: THREE.Object3D[] } | null>(null)
  const tocarRef = useRef(tocar); tocarRef.current = tocar

  // Cena, câmera e laço: uma vez.
  useEffect(() => {
    const el = caixaRef.current!
    const render = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    render.setPixelRatio(Math.min(2, devicePixelRatio)); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.toneMappingExposure = 1.05; render.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(render.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight('#fff8ec', '#8a7f72', 1.6))
    const sol = new THREE.DirectionalLight('#fff3df', 2.2); sol.position.set(-6, 12, -4); sol.castShadow = true
    sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 }); sol.shadow.bias = -.0004; sol.shadow.radius = 4
    cena.add(sol, sol.target)
    const mundo = new THREE.Group(); cena.add(mundo)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200)
    const controles = new OrbitControls(camera, render.domElement)
    Object.assign(controles, { enableDamping: true, dampingFactor: .08, minPolarAngle: .25, maxPolarAngle: 1.25, minZoom: .5, maxZoom: 4, screenSpacePanning: true })
    estado.current = { cena, mundo, camera, render, controles, pins: [], alvos: [] }

    const ajustar = () => {
      const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h)
      const v = 7.5, a = w / h; Object.assign(camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 }); camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()

    let laco = 0, t0 = performance.now()
    const quadro = (t: number) => {
      laco = requestAnimationFrame(quadro)
      if (document.hidden) return
      const s = estado.current!; s.controles.update()
      for (const p of s.pins) p.position.y = (p.userData.base as number) + Math.sin((t - t0) / 420 + p.userData.fase) * .06
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)

    // Toque sem arrastar = escolher (alfinete > móvel > cômodo).
    let ini: { x: number; y: number } | null = null
    const ray = new THREE.Raycaster(), ponto = new THREE.Vector2()
    const achar = (e: PointerEvent) => {
      const r = render.domElement.getBoundingClientRect()
      ponto.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ponto, camera)
      const s = estado.current!
      const hit = ray.intersectObjects([...s.pins, ...s.alvos], true)[0]
      let o: THREE.Object3D | null = hit?.object ?? null
      while (o && !o.userData.alvo) o = o.parent
      return (o?.userData.alvo as Alvo | undefined) ?? null
    }
    const desce = (e: PointerEvent) => { ini = { x: e.clientX, y: e.clientY } }
    const sobe = (e: PointerEvent) => { if (ini && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 6) tocarRef.current(achar(e)); ini = null }
    const passa = (e: PointerEvent) => { if (!ini) { const a = achar(e); render.domElement.style.cursor = a && a.tipo !== 'sala' ? 'pointer' : 'grab' } }
    render.domElement.addEventListener('pointerdown', desce); render.domElement.addEventListener('pointerup', sobe); render.domElement.addEventListener('pointermove', passa)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect(); controles.dispose()
      render.domElement.removeEventListener('pointerdown', desce); render.domElement.removeEventListener('pointerup', sobe); render.domElement.removeEventListener('pointermove', passa)
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); estado.current = null
    }
  }, [])

  // Centraliza a câmera quando a planta muda de tamanho.
  const { x0, y0, x1, y1 } = limites(planta)
  useEffect(() => {
    const s = estado.current; if (!s) return
    const cx = (x0 + x1) / 2, cz = (y0 + y1) / 2, tam = Math.max(x1 - x0, y1 - y0)
    s.controles.target.set(cx, 0, cz); s.camera.position.set(cx - 9, 11, cz + 9); s.camera.zoom = 7.5 / (tam * 1.12); s.camera.updateProjectionMatrix(); s.controles.update()
  }, [x0, y0, x1, y1])

  // Monta tudo de novo quando a planta, o chão, os alfinetes ou a escolha mudam (é barato: algumas centenas de peças).
  useEffect(() => {
    const s = estado.current; if (!s) return
    s.mundo.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
    s.mundo.clear(); s.pins = []; s.alvos = []
    // Base: a "laje" sob a casa.
    const base = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + .5, .2, y1 - y0 + .5), mat('#efe9df')); base.position.set((x0 + x1) / 2, -.12, (y0 + y1) / 2); base.receiveShadow = true; s.mundo.add(base)

    for (const sala of planta.salas) {
      const g = new THREE.Group(); g.userData.alvo = { tipo: 'sala', id: sala.id } satisfies Alvo
      const piso = new THREE.Mesh(new THREE.BoxGeometry(sala.w, .04, sala.h), mat(sala.piso, { roughness: .9 }))
      piso.position.set(sala.x + sala.w / 2, -.02, sala.y + sala.h / 2); piso.receiveShadow = true; g.add(piso)
      const est = chao[sala.id]
      if (est) { const tinta = new THREE.Mesh(new THREE.PlaneGeometry(sala.w - .14, sala.h - .14), new THREE.MeshBasicMaterial({ color: CHAO[est], transparent: true, opacity: .32, depthWrite: false }))
        tinta.rotation.x = -Math.PI / 2; tinta.position.set(sala.x + sala.w / 2, .004, sala.y + sala.h / 2); tinta.renderOrder = 1; g.add(tinta) }
      if (sel?.tipo === 'sala' && sel.id === sala.id) { const borda = new THREE.Mesh(new THREE.PlaneGeometry(sala.w - .1, sala.h - .1), new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: .25, depthWrite: false }))
        borda.rotation.x = -Math.PI / 2; borda.position.set(sala.x + sala.w / 2, .006, sala.y + sala.h / 2); borda.renderOrder = 2; g.add(borda) }
      paredes(sala, planta.aberturas, g)
      // Nome no chão.
      const { t, aspecto } = rotulo(sala.nome, '#ffffff', 'rgba(20,20,20,.55)', 48)
      const alt = .26, nome = new THREE.Mesh(new THREE.PlaneGeometry(alt * aspecto, alt), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }))
      nome.rotation.x = -Math.PI / 2; nome.position.set(sala.x + sala.w / 2, .012, sala.y + sala.h - .3); nome.renderOrder = 3; g.add(nome)
      s.mundo.add(g); s.alvos.push(g)
    }

    for (const m of planta.moveis) {
      const g = modelo(m); g.userData.alvo = { tipo: 'movel', id: m.id } satisfies Alvo
      g.position.set(m.x, 0, m.y); g.rotation.y = -m.rot * Math.PI / 180
      if (m.desejo_id) g.traverse(o => { const x = o as THREE.Mesh; if (x.material) { x.material = mat('#8f6fd6', { transparent: true, opacity: .55 }) } })
      if (sel?.tipo === 'movel' && sel.id === m.id) {
        const anel = new THREE.Mesh(new THREE.PlaneGeometry(m.w + .16, m.d + .16), new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: .6, depthWrite: false }))
        anel.rotation.x = -Math.PI / 2; anel.position.y = .008; anel.renderOrder = 2; g.add(anel)
      }
      s.mundo.add(g); s.alvos.push(g)
    }

    // Alfinetes: gota + número, balançando.
    pins.forEach((p, i) => {
      const g = new THREE.Group(); g.userData = { alvo: { tipo: 'pin', id: p.id } satisfies Alvo, base: p.z, fase: i * .9 }
      const cor = mat(p.cor, { emissive: p.cor, emissiveIntensity: .25, roughness: .4 })
      const ponta = new THREE.Mesh(new THREE.ConeGeometry(.08, .26, 20), cor); ponta.rotation.x = Math.PI; ponta.position.y = .13
      const bola = new THREE.Mesh(new THREE.SphereGeometry(.17, 24, 16), cor); bola.position.y = .36
      const { t } = rotulo(String(p.n), '#ffffff', null, 90)
      const num = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); num.scale.set(.32, .32, 1); num.position.y = .36; num.renderOrder = 10
      const sombra = new THREE.Mesh(new THREE.CircleGeometry(.12, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .18, depthWrite: false }))
      sombra.rotation.x = -Math.PI / 2; sombra.position.y = -p.z + .01
      g.add(ponta, bola, num, sombra); g.position.set(p.x, p.z, p.y); s.mundo.add(g); s.pins.push(g)
    })
  }, [planta, chao, pins, sel, x0, y0, x1, y1])

  return <div ref={caixaRef} className="p3d" style={{ height: altura }} />
}
