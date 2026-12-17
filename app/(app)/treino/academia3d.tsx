'use client'
// Academia em 3D, simples: os aparelhos marcados em fileiras (não é a planta real). Os do treino de hoje acendem.
// Tocar num aparelho escolhe ele: o aparelho sobe e a evolução dos exercícios feitos nele aparece ao lado. Carregado só no navegador (next/dynamic).
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { APARELHOS, type Modelo3D } from '@/lib/treino-plano'

type Props = { aparelhos: string[]; acesos: Record<string, number>; sel: string | null; tocar: (key: string | null) => void; altura?: number
  /** Painel que flutua ao lado do aparelho escolhido (a evolução dos exercícios feitos nele). */ lado?: React.ReactNode }

const METAL = '#2b2d31', ESTOFADO = '#3c3f46', ACESO = '#ff8a3d'
const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .6, metalness: .15, ...extra })
function caixa(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = .02) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.max(.002, Math.min(r, w / 2.2, h / 2.2, d / 2.2))), m)
  o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; return o
}
function tubo(h: number, m: THREE.Material, x: number, y: number, z: number, r = .035, deitado?: 'x' | 'z') {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), m); o.castShadow = true
  if (deitado === 'x') { o.rotation.z = Math.PI / 2; o.position.set(x, y, z) } else if (deitado === 'z') { o.rotation.x = Math.PI / 2; o.position.set(x, y, z) } else o.position.set(x, y + h / 2, z)
  return o
}
function anilha(r: number, m: THREE.Material, x: number, y: number, z: number) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 24), m); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); o.castShadow = true; return o }

/** Modelo de cada tipo: centro no chão, cabe em ~1,6 × 1,4 m. */
function modelo(tipo: Modelo3D, estofado: THREE.Material): THREE.Group {
  const g = new THREE.Group(), metal = mat(METAL, { metalness: .5, roughness: .4 }), preto = mat('#16171a'), add = (...o: THREE.Object3D[]) => g.add(...o)
  const banco = (x = 0, z = 0, comp = 1.2) => { add(caixa(.32, .08, comp, estofado, x, .42, z, .03), tubo(.42, metal, x, 0, z - comp / 2 + .15), tubo(.42, metal, x, 0, z + comp / 2 - .15), caixa(.5, .04, .08, metal, x, 0, z - comp / 2 + .15), caixa(.5, .04, .08, metal, x, 0, z + comp / 2 - .15)) }
  const barra = (y: number, z: number, larg = 1.6) => { add(tubo(larg, metal, 0, y, z, .018, 'x'), anilha(.2, preto, -larg / 2 + .15, y, z), anilha(.2, preto, larg / 2 - .15, y, z)) }
  const pilha = (x: number, z: number) => { add(caixa(.08, 1.9, .08, metal, x - .2, 0, z), caixa(.08, 1.9, .08, metal, x + .2, 0, z), caixa(.48, .06, .14, metal, x, 1.9, z), caixa(.3, .6, .12, preto, x, .05, z, .01)) }
  switch (tipo) {
    case 'banco': banco(0, .1); add(tubo(1.1, metal, -.3, 0, -.45), tubo(1.1, metal, .3, 0, -.45)); barra(1.05, -.45, 1.5); break
    case 'rack':
      for (const x of [-.6, .6]) for (const z of [-.5, .5]) add(caixa(.07, 2.2, .07, metal, x, 0, z))
      add(caixa(1.27, .07, .07, metal, 0, 2.17, -.5), caixa(1.27, .07, .07, metal, 0, 2.17, .5), caixa(.07, .07, 1.07, metal, -.6, 2.17, 0), caixa(.07, .07, 1.07, metal, .6, 2.17, 0))
      barra(1.35, -.4, 1.9); add(caixa(1.4, .02, 1.2, mat('#1d1f22'), 0, 0, 0)); break
    case 'smith':
      for (const x of [-.65, .65]) add(caixa(.08, 2.1, .08, metal, x, 0, 0), caixa(.08, .08, .7, metal, x, 0, 0))
      add(caixa(1.38, .08, .1, metal, 0, 2.06, 0)); barra(1.2, 0, 1.6); banco(0, .25, 1); break
    case 'maquina':
      add(caixa(1.1, .06, 1.2, metal, 0, 0, 0), caixa(.5, .1, .5, estofado, 0, .48, .2, .04), caixa(.5, .6, .1, estofado, 0, .55, -.05, .04), tubo(.45, metal, 0, 0, .2))
      pilha(0, -.45); add(tubo(.7, metal, 0, 1.1, .15, .025, 'x'), caixa(.12, .12, .12, estofado, -.35, 1.04, .15), caixa(.12, .12, .12, estofado, .35, 1.04, .15)); break
    case 'legpress': {
      add(caixa(.9, .1, 1.7, metal, 0, 0, 0))
      const rampa = caixa(.75, .06, 1.4, metal, 0, .45, -.2); rampa.rotation.x = -.5; add(rampa)
      add(caixa(.55, .1, .55, estofado, 0, .3, .55, .04)); const enc = caixa(.55, .6, .1, estofado, 0, .35, .78, .04); enc.rotation.x = -.6; add(enc)
      const pe = caixa(.7, .55, .06, mat('#5a5f66'), 0, .55, -.55); pe.rotation.x = -.5; add(pe); add(anilha(.22, preto, -.45, .75, -.6), anilha(.22, preto, .45, .75, -.6)); break
    }
    case 'polia':
      pilha(-.6, 0); pilha(.6, 0); add(caixa(1.6, .08, .1, metal, 0, 2.1, 0))
      add(tubo(1.1, mat('#888'), -.6, .8, .2, .006), tubo(1.1, mat('#888'), .6, .8, .2, .006), caixa(.1, .06, .06, preto, -.6, .76, .2), caixa(.1, .06, .06, preto, .6, .76, .2)); break
    case 'halteres':
      add(caixa(1.5, .5, .1, metal, 0, 0, -.2), caixa(1.5, .5, .1, metal, 0, 0, .2), caixa(1.5, .04, .5, metal, 0, .5, 0), caixa(1.5, .04, .5, metal, 0, .25, 0))
      for (let k = 0; k < 6; k++) for (const [y, r] of [[.6, .055 + k * .008], [.35, .07 + k * .008]] as const) {
        const x = -.6 + k * .24; add(tubo(.22, metal, x, y, 0, .015, 'z'), new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 14), preto).translateX(x).translateY(y).translateZ(-.11).rotateX(Math.PI / 2), new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 14), preto).translateX(x).translateY(y).translateZ(.11).rotateX(Math.PI / 2))
      }
      break
    case 'barra':
      for (const x of [-.55, .55]) add(caixa(.08, 2.3, .08, metal, x, 0, 0), caixa(.08, .06, 1, metal, x, 0, 0))
      add(tubo(1.3, metal, 0, 2.2, .15, .02, 'x'), caixa(.5, .08, .4, estofado, 0, .9, 0), caixa(.07, .07, .4, metal, -.25, 1.2, .25), caixa(.07, .07, .4, metal, .25, 1.2, .25)); break
    case 'colchonete': add(caixa(1.4, .04, .7, estofado, 0, 0, 0, .02)); { const roda = new THREE.Mesh(new THREE.TorusGeometry(.1, .03, 10, 20), preto); roda.position.set(.5, .13, .2); add(roda, tubo(.35, metal, .5, .13, .2, .015, 'z')) } break
    case 'esteira':
      add(caixa(.8, .2, 1.7, metal, 0, 0, .1), caixa(.6, .03, 1.45, preto, 0, .2, .15), caixa(.06, 1.1, .06, metal, -.35, 0, -.65), caixa(.06, 1.1, .06, metal, .35, 0, -.65), caixa(.8, .3, .2, preto, 0, 1.05, -.65), caixa(.6, .18, .02, mat('#4cc2ff', { emissive: '#1a6fa0', emissiveIntensity: .6 }), 0, 1.12, -.54)); break
    case 'bike':
      add(caixa(.25, .06, 1, metal, 0, 0, 0), tubo(.75, metal, 0, 0, .2), caixa(.3, .08, .3, estofado, 0, .75, .25, .04), tubo(.95, metal, 0, 0, -.3), caixa(.5, .06, .08, metal, 0, .95, -.3))
      { const vol = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .08, 28), preto); vol.rotation.z = Math.PI / 2; vol.position.set(0, .35, -.3); add(vol) } break
  }
  return g
}

function rotulo(texto: string, cor: string, fundo: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, f = 44
  x.font = `800 ${f}px Archivo, system-ui, sans-serif`
  const w = Math.ceil(x.measureText(texto).width) + 40; c.width = w; c.height = f + 30
  x.font = `800 ${f}px Archivo, system-ui, sans-serif`; x.fillStyle = fundo; x.beginPath(); x.roundRect(0, 0, w, f + 30, 20); x.fill()
  x.fillStyle = cor; x.textBaseline = 'middle'; x.fillText(texto, 20, (f + 30) / 2 + 2)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.renderOrder = 10
  const alt = .26; s.scale.set(alt * w / (f + 30), alt, 1); return s
}

/** Posições: cardio na fileira do fundo, o resto em fileiras de 4. */
export function arranjo(aparelhos: string[]) {
  const lista = APARELHOS.filter(a => aparelhos.includes(a.key)), cardio = lista.filter(a => a.modelo === 'esteira' || a.modelo === 'bike'), resto = lista.filter(a => !cardio.includes(a))
  const pos: { key: string; nome: string; modelo: Modelo3D; x: number; z: number }[] = []
  const col = 4, dx = 2.3, dz = 2.3
  cardio.forEach((a, i) => pos.push({ ...a, x: (i - (cardio.length - 1) / 2) * dx, z: 0 }))
  resto.forEach((a, i) => { const linha = Math.floor(i / col), n = Math.min(col, resto.length - linha * col); pos.push({ ...a, x: ((i % col) - (n - 1) / 2) * dx, z: (linha + (cardio.length ? 1 : 0)) * dz }) })
  return pos
}

function limites(pos: { x: number; z: number }[]) {
  const xs = pos.map(p => p.x), zs = pos.map(p => p.z)
  return { x0: Math.min(0, ...xs) - 1.6, x1: Math.max(0, ...xs) + 1.6, z0: Math.min(0, ...zs) - 1.6, z1: Math.max(0, ...zs) + 1.6 }
}

export default function Academia3D({ aparelhos, acesos, sel, tocar, altura = 480, lado }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const est = useRef<{ mundo: THREE.Group; camera: THREE.OrthographicCamera; controles: OrbitControls; alvos: THREE.Object3D[]; luzes: THREE.Object3D[] } | null>(null)
  const tocarRef = useRef(tocar); tocarRef.current = tocar
  const selRef = useRef(sel); selRef.current = sel
  const ladoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = caixaRef.current!, leve = matchMedia('(pointer: coarse)').matches
    const render = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    render.setPixelRatio(Math.min(leve ? 1.5 : 2, devicePixelRatio)); render.shadowMap.enabled = !leve; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.outputColorSpace = THREE.SRGBColorSpace; el.appendChild(render.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight('#ffffff', '#5b5550', 1.5))
    const sol = new THREE.DirectionalLight('#fff4e6', 2); sol.position.set(-6, 12, 6); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024)
    Object.assign(sol.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sol.shadow.bias = -.0005; cena.add(sol)
    const mundo = new THREE.Group(); cena.add(mundo)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200)
    const controles = new OrbitControls(camera, render.domElement)
    Object.assign(controles, { enableDamping: true, dampingFactor: .08, minPolarAngle: .3, maxPolarAngle: 1.2, minZoom: .5, maxZoom: 3.5, screenSpacePanning: true })
    est.current = { mundo, camera, controles, alvos: [], luzes: [] }
    const ajustar = () => { const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h); const v = 8, a = w / h; Object.assign(camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 }); camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()
    let laco = 0
    const quadro = (t: number) => {
      laco = requestAnimationFrame(quadro); if (document.hidden) return
      controles.update()
      for (const l of est.current!.luzes) (l as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = .35 + Math.sin(t / 380) * .15
      // O escolhido sobe um pouco; o painel ao lado segue a posição dele na tela.
      for (const g of est.current!.alvos) {
        const on = g.userData.key === selRef.current, k = .16
        g.position.y += ((on ? .25 : 0) - g.position.y) * k; g.scale.setScalar(g.scale.x + ((on ? 1.08 : 1) - g.scale.x) * k)
        if (on && ladoRef.current && el.clientWidth > 640) {
          const v = new THREE.Vector3(g.position.x + 1, 1.4, g.position.z).project(camera)
          const x = Math.min(el.clientWidth - 300, Math.max(8, (v.x + 1) / 2 * el.clientWidth + 16)), y = Math.min(el.clientHeight - 200, Math.max(8, (1 - v.y) / 2 * el.clientHeight - 90))
          ladoRef.current.style.transform = `translate(${x}px, ${y}px)`
        }
      }
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)
    let ini: { x: number; y: number } | null = null
    const ray = new THREE.Raycaster(), p = new THREE.Vector2()
    const achar = (e: PointerEvent) => {
      const r = render.domElement.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, camera)
      let o: THREE.Object3D | null = ray.intersectObjects(est.current!.alvos, true)[0]?.object ?? null
      while (o && !o.userData.key) o = o.parent
      return (o?.userData.key as string | undefined) ?? null
    }
    const desce = (e: PointerEvent) => { ini = { x: e.clientX, y: e.clientY } }
    const sobe = (e: PointerEvent) => { if (ini && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 6) tocarRef.current(achar(e)); ini = null }
    const passa = (e: PointerEvent) => { if (!ini) render.domElement.style.cursor = achar(e) ? 'pointer' : 'grab' }
    render.domElement.addEventListener('pointerdown', desce); render.domElement.addEventListener('pointerup', sobe); render.domElement.addEventListener('pointermove', passa)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect(); controles.dispose()
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); est.current = null
    }
  }, [])

  const chave = aparelhos.join(',')
  useEffect(() => {
    const s = est.current; if (!s) return
    s.mundo.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
    s.mundo.clear(); s.alvos = []; s.luzes = []
    const pos = arranjo(aparelhos), { x0, x1, z0, z1 } = limites(pos)
    const piso = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .1, z1 - z0), mat('#4a4d52', { roughness: .95 })); piso.position.set((x0 + x1) / 2, -.05, (z0 + z1) / 2); piso.receiveShadow = true; s.mundo.add(piso)
    const parede = mat('#e9e4dc'); s.mundo.add(caixa(x1 - x0, 1.6, .12, parede, (x0 + x1) / 2, 0, z0), caixa(.12, 1.6, z1 - z0, parede, x0, 0, (z0 + z1) / 2))
    const espelho = caixa(x1 - x0 - .6, 1.1, .02, mat('#cfe3ec', { metalness: .9, roughness: .05 }), (x0 + x1) / 2, .4, z0 + .08); s.mundo.add(espelho)
    for (const a of pos) {
      const n = acesos[a.key] ?? 0, aceso = n > 0, escolhido = sel === a.key
      const g = modelo(a.modelo, aceso ? mat(ACESO, { emissive: ACESO, emissiveIntensity: .35, roughness: .5 }) : mat(ESTOFADO)); g.userData.key = a.key
      g.position.set(a.x, 0, a.z); s.mundo.add(g); s.alvos.push(g)
      const alvo = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.5), new THREE.MeshBasicMaterial({ visible: false })); alvo.position.y = 1.1; g.add(alvo)
      if (aceso || escolhido) {
        const anel = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: escolhido ? '#ffffff' : ACESO, transparent: true, opacity: .45, depthWrite: false }))
        anel.rotation.x = -Math.PI / 2; anel.position.set(a.x, .012, a.z); anel.renderOrder = 1; s.mundo.add(anel); if (aceso && !escolhido) s.luzes.push(anel)
      }
      const r = rotulo(aceso ? `${a.nome} · ${n}` : a.nome, aceso ? '#000' : '#fff', aceso ? ACESO : 'rgba(20,20,24,.72)')
      r.position.set(a.x, 2.55, a.z); s.mundo.add(r)
    }
  }, [chave, acesos, sel]) // eslint-disable-line react-hooks/exhaustive-deps

  // Câmera só se ajeita quando muda a lista de aparelhos (girar e dar zoom não voltam ao tocar).
  useEffect(() => {
    const s = est.current; if (!s) return
    const { x0, x1, z0, z1 } = limites(arranjo(aparelhos)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tam = Math.max(x1 - x0, z1 - z0)
    s.controles.target.set(cx, .5, cz); s.camera.position.set(cx + 9, 11, cz + 12); s.camera.zoom = 8 / (tam * 1.05); s.camera.updateProjectionMatrix(); s.controles.update()
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="ac3d-palco" style={{ height: altura }}>
    <div ref={caixaRef} className="ac3d" style={{ height: altura }} />
    {sel && lado && <div ref={ladoRef} className="ac-lado" key={sel}>{lado}</div>}
  </div>
}
