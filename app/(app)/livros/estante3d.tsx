'use client'
// Estante em 3D (só no PC): uma prateleira por estado (Lendo, Quero ler, Lido, Abandonei), livros de lombada para fora,
// com altura e espessura de verdade (páginas) e a lombada na cor da capa. Tocar puxa o livro e vira a capa para você;
// tocar de novo (ou "Abrir") abre o livro. Carregado só no navegador (next/dynamic).
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { capaLegivel, desenhoDe, type NaEstante, type Prateleira } from '@/lib/estante'
import { desenharCapa, desenharLombada, urlDaCapa, type Cores, type LivroCapa } from './capas'

type Livro = LivroCapa & { paginas: number | null; estado: 'quero' | 'lendo' | 'lido' | 'aband' }
type Props = { postos: NaEstante<Livro>[]; prateleiras: Prateleira[]; cores: (l: Livro) => Cores; sel: string | null; tocar: (id: string | null) => void; abrir: (id: string) => void }

const LARG_MAX = 1.6, VAO = .31, TABUA = .028, FUNDO = .27, LADO = .035
const PX = 2400 // pixels por metro nas texturas
const madeira = (() => {
  let tex: THREE.CanvasTexture | null = null
  return () => {
    if (tex) return tex
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64
    const c = cv.getContext('2d')!
    c.fillStyle = '#7b4f31'; c.fillRect(0, 0, 512, 64)
    for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${Math.random() < .5 ? '40,22,10' : '160,110,70'},${.08 + Math.random() * .12})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); const y = Math.random() * 64; c.moveTo(0, y); c.bezierCurveTo(170, y + Math.random() * 8 - 4, 340, y + Math.random() * 8 - 4, 512, y + Math.random() * 6 - 3); c.stroke() }
    tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    return tex
  }
})()
const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .75, ...extra })

function placa(texto: string) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64
  const c = cv.getContext('2d')!
  c.fillStyle = '#c9a45c'; c.fillRect(0, 0, 512, 64); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, 512, 6)
  c.fillStyle = '#2a1d0c'; c.font = "800 34px 'Archivo', system-ui, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto.toUpperCase(), 256, 35, 480)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(.26, .0325), new THREE.MeshStandardMaterial({ map: t, roughness: .35, metalness: .6 }))
}

function texturaLombada(l: Livro, p: NaEstante<Livro>, c: Cores) {
  const cv = document.createElement('canvas'); cv.width = Math.max(24, Math.round(p.espessura * PX)); cv.height = Math.round(p.altura * PX)
  desenharLombada(cv.getContext('2d')!, cv.width, cv.height, l, c)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
function texturaCapaDesenhada(l: Livro) {
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 600
  desenharCapa(cv.getContext('2d')!, 400, 600, l, desenhoDe(l))
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Ent = { g: THREE.Group; corpo: THREE.Mesh; base: THREE.Vector3; p: NaEstante<Livro>; chaveCor: string }

export default function Estante3D({ postos, prateleiras, cores, sel, tocar, abrir }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const est = useRef<{ mundo: THREE.Group; camera: THREE.PerspectiveCamera; controles: OrbitControls; livros: Map<string, Ent>; perto: string | null; render: THREE.WebGLRenderer } | null>(null)
  const ref = useRef({ tocar, abrir, sel }); ref.current = { tocar, abrir, sel }
  const loader = useRef(new THREE.TextureLoader())

  useEffect(() => {
    const el = caixaRef.current!
    const render = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    render.setPixelRatio(Math.min(2, devicePixelRatio)); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.outputColorSpace = THREE.SRGBColorSpace; el.appendChild(render.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight('#fff6ea', '#8a6a50', 1.9))
    const frente = new THREE.DirectionalLight('#fff2df', .9); frente.position.set(-.6, .8, 3); cena.add(frente)
    const luz = new THREE.DirectionalLight('#ffe9cc', 2.2); luz.position.set(1.2, 2.4, 3.2); luz.castShadow = true; luz.shadow.mapSize.set(2048, 2048)
    Object.assign(luz.shadow.camera, { left: -1.6, right: 1.6, top: 2, bottom: -2, near: .5, far: 8 }); luz.shadow.bias = -.0004; luz.shadow.normalBias = .01; cena.add(luz)
    const mundo = new THREE.Group(); cena.add(mundo)
    const camera = new THREE.PerspectiveCamera(32, 1, .05, 30)
    const controles = new OrbitControls(camera, render.domElement)
    Object.assign(controles, { enableDamping: true, dampingFactor: .08, minAzimuthAngle: -.55, maxAzimuthAngle: .55, minPolarAngle: 1.05, maxPolarAngle: 1.95, minDistance: .8, maxDistance: 6, enablePan: true, screenSpacePanning: true })
    est.current = { mundo, camera, controles, livros: new Map(), perto: null, render }
    const ajustar = () => { const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()

    let laco = 0
    const alvoPos = new THREE.Vector3()
    const quadro = () => {
      laco = requestAnimationFrame(quadro); if (document.hidden) return
      controles.update()
      const s = est.current!
      for (const [id, e] of s.livros) {
        const escolhido = ref.current.sel === id, perto = !escolhido && s.perto === id
        alvoPos.copy(e.base)
        if (escolhido) { alvoPos.z += .3; alvoPos.x *= .75 } else if (perto) alvoPos.z += .025
        e.g.position.lerp(alvoPos, .16)
        e.g.rotation.y += ((escolhido ? -Math.PI / 2 : 0) - e.g.rotation.y) * .14
        const esc = escolhido ? 1.35 : 1; e.g.scale.setScalar(e.g.scale.x + (esc - e.g.scale.x) * .14)
      }
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)

    const ray = new THREE.Raycaster(), p = new THREE.Vector2()
    const achar = (e: PointerEvent) => {
      const r = render.domElement.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, camera)
      const corpos = [...est.current!.livros.values()].map(x => x.corpo)
      return (ray.intersectObjects(corpos, false)[0]?.object.userData.id as string | undefined) ?? null
    }
    let ini: { x: number; y: number } | null = null
    const desce = (e: PointerEvent) => { ini = { x: e.clientX, y: e.clientY } }
    const sobe = (e: PointerEvent) => {
      if (ini && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 6) { const id = achar(e); if (id && id === ref.current.sel) ref.current.abrir(id); else ref.current.tocar(id) }
      ini = null
    }
    const passa = (e: PointerEvent) => { if (ini) return; const id = achar(e); est.current!.perto = id; render.domElement.style.cursor = id ? 'pointer' : 'grab' }
    const sai = () => { est.current!.perto = null }
    render.domElement.addEventListener('pointerdown', desce); render.domElement.addEventListener('pointerup', sobe); render.domElement.addEventListener('pointermove', passa); render.domElement.addEventListener('pointerleave', sai)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect(); controles.dispose()
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); est.current = null
    }
  }, [])

  // Móvel e livros: refeitos quando muda a arrumação (livro novo, estado, páginas).
  const chave = postos.map(p => `${p.livro.id}:${p.prateleira}:${p.x.toFixed(4)}:${p.livro.titulo}:${urlDaCapa(p.livro) ?? ''}:${JSON.stringify(p.livro.desenho ?? null)}`).join('|') + `#${prateleiras.length}`
  useEffect(() => {
    const s = est.current; if (!s) return
    s.mundo.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { if (x && (x as THREE.MeshStandardMaterial).map !== madeira()) (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
    s.mundo.clear(); s.livros.clear()
    // largura do móvel: a prateleira mais cheia (com folga), entre 0,9 e 1,6 m
    const LARG = Math.min(LARG_MAX, Math.max(.9, ...postos.map(p => p.x + p.espessura / 2 + .22)))
    const n = Math.max(1, prateleiras.length), alt = n * VAO + .04, W = LARG + .04
    const pau = mat('#ffffff', { map: madeira(), roughness: .6 })
    const peca = (w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pau); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; s.mundo.add(o); return o }
    // parede e chão
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), mat('#e8dfd2', { roughness: .95 })); parede.position.set(0, 2, -FUNDO / 2 - .02); parede.receiveShadow = true; s.mundo.add(parede)
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), mat('#6b4a33', { roughness: .8 })); chao.rotation.x = -Math.PI / 2; chao.position.set(0, -.08, 1); chao.receiveShadow = true; s.mundo.add(chao)
    // móvel
    const topo = n * VAO, ini = -.08, fim = topo + .035
    peca(W + LADO * 2, fim - ini, .012, 0, (fim + ini) / 2, -FUNDO / 2 + .006).material = mat('#a7774f', { roughness: .85 })
    peca(LADO, fim - ini, FUNDO, -W / 2 - LADO / 2, (fim + ini) / 2, 0); peca(LADO, fim - ini, FUNDO, W / 2 + LADO / 2, (fim + ini) / 2, 0)
    peca(W + LADO * 2 + .03, .035, FUNDO + .02, 0, topo + .0175, .005)
    peca(W + LADO * 2, .07, FUNDO, 0, -.045, 0)
    prateleiras.forEach((pr, i) => {
      const y = (n - 1 - i) * VAO // prateleira 0 em cima
      peca(W, TABUA, FUNDO, 0, y + TABUA / 2 - TABUA, 0)
      const pl = placa(pr.continua ? `${pr.nome} (cont.)` : `${pr.nome} · ${pr.total}`); pl.position.set(0, y - TABUA / 2, FUNDO / 2 + .001); s.mundo.add(pl)
    })
    const papel = mat('#efe6d2', { roughness: .95 })
    for (const p of postos) {
      const l = p.livro, c = cores(l)
      const y = (n - 1 - p.prateleira) * VAO
      const capaUrl = capaLegivel(urlDaCapa(l))
      const mCapa = mat('#ffffff', { roughness: .55, map: texturaCapaDesenhada(l) })
      if (capaUrl) loader.current.load(capaUrl, t => {
        if ((t.image as HTMLImageElement | undefined)?.naturalWidth! < 8) { t.dispose(); return } // Open Library: 1×1 = sem capa
        t.colorSpace = THREE.SRGBColorSpace; mCapa.map?.dispose(); mCapa.map = t; mCapa.needsUpdate = true
      })
      const mLombada = mat('#ffffff', { map: texturaLombada(l, p, c), roughness: .5 })
      const mVerso = mat(c.cor, { roughness: .6 })
      // faces: +x capa, -x verso, +y/-y páginas, +z lombada, -z páginas
      const corpo = new THREE.Mesh(new THREE.BoxGeometry(p.espessura, p.altura, p.largura), [mCapa, mVerso, papel, papel, mLombada, papel])
      corpo.castShadow = true; corpo.receiveShadow = true; corpo.userData.id = l.id
      const g = new THREE.Group(); g.add(corpo)
      if (l.estado === 'lendo') { const fita = new THREE.Mesh(new THREE.BoxGeometry(.004, .05, .008), mat('#ff6d4d')); fita.position.set(0, p.altura / 2 + .02, p.largura / 2 - .03); g.add(fita) }
      const base = new THREE.Vector3(-LARG / 2 + .015 + p.x, y + p.altura / 2 + .0005, FUNDO / 2 - p.largura / 2 - .012)
      g.position.copy(base); s.mundo.add(g)
      s.livros.set(l.id, { g, corpo, base, p, chaveCor: `${c.cor}${c.detalhe}` })
    }
    // câmera: a estante inteira de frente
    const cy = alt / 2 - .02, dist = Math.max(alt / (2 * Math.tan(THREE.MathUtils.degToRad(16))) * 1.2, (W + .2) / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * s.camera.aspect) * 1.05)
    s.controles.target.set(0, cy, 0); s.camera.position.set(.15, cy + .05, dist); s.controles.maxDistance = dist * 1.4; s.controles.update()
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cor da lombada chega aos poucos (lida da capa): só redesenha a lombada e o verso.
  useEffect(() => {
    const s = est.current; if (!s) return
    for (const e of s.livros.values()) {
      const c = cores(e.p.livro), k = `${c.cor}${c.detalhe}`
      if (k === e.chaveCor) continue
      e.chaveCor = k
      const ms = e.corpo.material as THREE.MeshStandardMaterial[]
      ms[4].map?.dispose(); ms[4].map = texturaLombada(e.p.livro, e.p, c); ms[4].needsUpdate = true
      ms[1].color.set(c.cor)
    }
  })

  return <div ref={caixaRef} className="lv-3d" />
}
