'use client'
// Vitrola em 3D (só no PC): toca-discos sobre um aparador, o disco com a capa no selo, e duas prateleiras de parede com as capas.
// Tocar numa capa põe o disco na vitrola; tocar na vitrola toca/pausa (a agulha desce e o disco gira a 33⅓).
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { capaLegivel } from '@/lib/estante'

export type Disco = { id: string; titulo: string; artista: string; capa: string | null }
type Props = { discos: Disco[]; sel: Disco | null; girando: boolean; escolher: (id: string) => void; alternar: () => void }

const TOPO = .56, TX = -.38, PR = .152, CAPA = .31
const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .7, ...extra })
const hue = (s: string) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 360, 7)
const loader = new THREE.TextureLoader()

function capaDesenhada(d: Disco) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256
  const c = cv.getContext('2d')!, h = hue(d.titulo)
  const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, `hsl(${h} 62% 46%)`); g.addColorStop(1, `hsl(${h + 40} 58% 18%)`)
  c.fillStyle = g; c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#fff'; c.font = "italic 900 30px 'Archivo', system-ui"; c.textBaseline = 'bottom'
  c.fillText(d.titulo.toUpperCase().slice(0, 16), 16, 220, 224); c.font = "700 16px 'Archivo', system-ui"; c.fillText(d.artista.slice(0, 26), 16, 242, 224)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t
}
/** Material com a capa: desenhada já, a real quando carregar. */
function materialCapa(d: Disco) {
  const m = new THREE.MeshStandardMaterial({ map: capaDesenhada(d), roughness: .45 })
  const u = capaLegivel(d.capa)
  if (u) loader.load(u, t => { t.colorSpace = THREE.SRGBColorSpace; m.map?.dispose(); m.map = t; m.needsUpdate = true })
  return m
}
function sulcos() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512
  const c = cv.getContext('2d')!
  c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, 512, 512)
  for (let r = 90; r < 254; r += 1.6) { c.strokeStyle = `rgba(255,255,255,${.025 + Math.random() * .035})`; c.lineWidth = .8; c.beginPath(); c.arc(256, 256, r, 0, Math.PI * 2); c.stroke() }
  for (const r of [150, 200]) { c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(256, 256, r, 0, Math.PI * 2); c.stroke() } // intervalo entre faixas
  const g = c.createConicGradient(0, 256, 256); [0, .12, .25, .5, .62, .75, 1].forEach((p, i) => g.addColorStop(p, `rgba(255,255,255,${i % 3 === 1 ? .12 : 0})`))
  c.fillStyle = g; c.beginPath(); c.arc(256, 256, 254, 0, Math.PI * 2); c.fill()
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t
}

type Est = { camera: THREE.PerspectiveCamera; controles: OrbitControls; capas: THREE.Group; selo: THREE.MeshStandardMaterial; disco: THREE.Group; braco: THREE.Group; alvos: THREE.Object3D[]; perto: string | null }

export default function Vitrola3D({ discos, sel, girando, escolher, alternar }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const est = useRef<Est | null>(null)
  const ref = useRef({ escolher, alternar, girando, sel }); ref.current = { escolher, alternar, girando, sel }

  useEffect(() => {
    const el = caixaRef.current!
    const render = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    render.setPixelRatio(Math.min(2, devicePixelRatio)); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.outputColorSpace = THREE.SRGBColorSpace; el.appendChild(render.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight('#fff1e0', '#4a3428', 1.5))
    const luz = new THREE.DirectionalLight('#ffe4c2', 2.4); luz.position.set(-1.2, 2.6, 2); luz.castShadow = true; luz.shadow.mapSize.set(2048, 2048)
    Object.assign(luz.shadow.camera, { left: -1.4, right: 1.4, top: 1.8, bottom: -.4, near: .5, far: 6 }); luz.shadow.bias = -.0004; luz.shadow.normalBias = .01; cena.add(luz)
    const abajur = new THREE.PointLight('#ffb36b', 1.2, 2.5, 1.5); abajur.position.set(.95, 1.05, .1); cena.add(abajur)
    const add = <T extends THREE.Object3D>(o: T, sombra = true) => { o.traverse(x => { if ((x as THREE.Mesh).isMesh) { x.castShadow = sombra; x.receiveShadow = true } }); cena.add(o); return o }
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = .012) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m); o.position.set(x, y + h / 2, z); return o }

    // parede, chão, aparador
    add(new THREE.Mesh(new THREE.PlaneGeometry(6, 4), mat('#2f3b39', { roughness: .95 })), false).position.set(0, 1.5, -.27)
    const chao = add(new THREE.Mesh(new THREE.PlaneGeometry(6, 4), mat('#6b4a33', { roughness: .85 })), false); chao.rotation.x = -Math.PI / 2; chao.position.z = 1.5
    const nogueira = mat('#6a3f24', { roughness: .55 }), escuro = mat('#1b1714', { roughness: .5 }), metal = mat('#c9c9cc', { metalness: .9, roughness: .25 })
    add(caixa(1.7, TOPO - .1, .46, nogueira, 0, .1, 0))
    for (const x of [-.75, .75]) for (const z of [-.17, .17]) add(new THREE.Mesh(new THREE.CylinderGeometry(.014, .01, .1, 10), escuro)).position.set(x, .05, z)
    for (const x of [-.43, 0, .43]) add(caixa(.4, .34, .01, mat('#7a4a2b', { roughness: .5 }), x, .18, .231, .004))
    // toca-discos
    add(caixa(.47, .085, .37, mat('#2a2522', { roughness: .4 }), TX, TOPO, 0, .01))
    add(new THREE.Mesh(new THREE.CylinderGeometry(PR + .006, PR + .006, .02, 64), metal)).position.set(TX - .04, TOPO + .095, .01)
    const disco = new THREE.Group(); disco.position.set(TX - .04, TOPO + .107, .01)
    const vinil = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, .003, 96), [mat('#0c0c0e', { roughness: .3 }), new THREE.MeshStandardMaterial({ map: sulcos(), roughness: .25, metalness: .2 }), mat('#0c0c0e')])
    const selo = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 })
    const seloM = new THREE.Mesh(new THREE.CircleGeometry(.05, 48), selo); seloM.rotation.x = -Math.PI / 2; seloM.position.y = .0017
    const eixo = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0035, .02, 12), metal); eixo.position.y = .008
    disco.add(vinil, seloM, eixo); add(disco)
    // braço
    const braco = new THREE.Group(); braco.position.set(TX + .17, TOPO + .1, -.12)
    braco.add(new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, .03, 24), metal))
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, .25, 12), metal); haste.rotation.x = Math.PI / 2; haste.position.set(0, .03, .125); braco.add(haste)
    const cabeca = new THREE.Mesh(new THREE.BoxGeometry(.022, .008, .04), escuro); cabeca.position.set(-.006, .026, .258); cabeca.rotation.y = .35; braco.add(cabeca)
    const peso = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .03, 20), escuro); peso.rotation.x = Math.PI / 2; peso.position.set(0, .03, -.03); braco.add(peso)
    braco.traverse(x => { x.castShadow = true }); cena.add(braco)
    add(new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .012, 20), metal)).position.set(TX + .17, TOPO + .09, .13) // botão 33/45
    // caixa de som
    const som = caixa(.22, .34, .22, mat('#3a2a20', { roughness: .6 }), .7, TOPO, 0); add(som)
    for (const [y, r] of [[.1, .055], [.25, .03]] as const) { const cone = new THREE.Mesh(new THREE.CircleGeometry(r, 32), escuro); cone.position.set(.7, TOPO + y, .111); add(cone, false) }
    // prateleiras de parede
    for (const y of [.98, 1.42]) add(caixa(1.38, .025, .09, nogueira, .2, y, -.225, .006))
    const capas = new THREE.Group(); cena.add(capas)

    const camera = new THREE.PerspectiveCamera(38, 1, .05, 20)
    const controles = new OrbitControls(camera, render.domElement)
    Object.assign(controles, { enableDamping: true, dampingFactor: .08, minAzimuthAngle: -.6, maxAzimuthAngle: .6, minPolarAngle: .7, maxPolarAngle: 1.55, minDistance: .8, maxDistance: 3.4, enablePan: false })
    camera.position.set(.1, 1.32, 2.7); controles.target.set(.1, .93, -.05); controles.update()
    est.current = { camera, controles, capas, selo, disco, braco, alvos: [disco, vinil], perto: null }
    const ajustar = () => { const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()

    let laco = 0, antes = 0, vel = 0
    const quadro = (t: number) => {
      laco = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - (antes || t)) / 1000); antes = t; if (document.hidden) return
      controles.update()
      const toca = ref.current.girando
      vel += ((toca ? 3.49 : 0) - vel) * Math.min(1, dt * (toca ? 2.5 : 1.2)) // 33⅓ rpm, com arranque e freio
      disco.rotation.y -= vel * dt
      braco.rotation.y += ((toca ? -.42 : 0) - braco.rotation.y) * Math.min(1, dt * 3)
      for (const c of capas.children) {
        const alvoZ = c.userData.id === ref.current.sel?.id ? .07 : c.userData.id === est.current!.perto ? .035 : 0
        c.position.z += (c.userData.z0 + alvoZ - c.position.z) * Math.min(1, dt * 10)
      }
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)

    const ray = new THREE.Raycaster(), p = new THREE.Vector2()
    const achar = (e: PointerEvent): string | null => {
      const r = render.domElement.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, camera)
      let o: THREE.Object3D | null = ray.intersectObjects([...capas.children, disco], true)[0]?.object ?? null
      while (o && !o.userData.id && o !== disco) o = o.parent
      return o === disco ? '@vitrola' : (o?.userData.id as string | undefined) ?? null
    }
    let ini: { x: number; y: number } | null = null
    const desce = (e: PointerEvent) => { ini = { x: e.clientX, y: e.clientY } }
    const sobe = (e: PointerEvent) => {
      if (ini && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 6) { const id = achar(e); if (id === '@vitrola') ref.current.alternar(); else if (id) ref.current.escolher(id) }
      ini = null
    }
    const passa = (e: PointerEvent) => { if (ini) return; const id = achar(e); est.current!.perto = id; render.domElement.style.cursor = id ? 'pointer' : 'grab' }
    render.domElement.addEventListener('pointerdown', desce); render.domElement.addEventListener('pointerup', sobe); render.domElement.addEventListener('pointermove', passa)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect(); controles.dispose()
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); est.current = null
    }
  }, [])

  // Capas nas prateleiras (até 8: 4 em cada), encostadas na parede.
  const chave = discos.slice(0, 8).map(d => `${d.id}:${d.capa ?? ''}`).join('|')
  useEffect(() => {
    const s = est.current; if (!s) return
    s.capas.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
    s.capas.clear()
    const lado = mat('#d9d2c4', { roughness: .8 })
    discos.slice(0, 8).forEach((d, i) => {
      const fila = Math.floor(i / 4), k = i % 4
      const g = new THREE.Group(); g.userData = { id: d.id, z0: -.205 }
      const capa = new THREE.Mesh(new THREE.BoxGeometry(CAPA, CAPA, .005), [lado, lado, lado, lado, materialCapa(d), lado])
      capa.position.y = CAPA / 2; capa.castShadow = true; capa.receiveShadow = true
      g.add(capa); g.rotation.x = -.1
      g.position.set(-.27 + k * .335, (fila === 0 ? 1.42 : .98) + .025, -.205)
      s.capas.add(g)
    })
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  // Selo do disco = capa do álbum na vitrola.
  const selChave = sel ? `${sel.id}:${sel.capa ?? ''}` : ''
  useEffect(() => {
    const s = est.current; if (!s) return
    s.selo.map?.dispose(); s.selo.map = null
    if (sel) {
      s.selo.map = capaDesenhada(sel)
      const u = capaLegivel(sel.capa), id = sel.id
      if (u) loader.load(u, t => { t.colorSpace = THREE.SRGBColorSpace; if (est.current === s && ref.current.sel?.id === id) { s.selo.map?.dispose(); s.selo.map = t; s.selo.needsUpdate = true } else t.dispose() })
    }
    s.selo.needsUpdate = true
  }, [selChave]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={caixaRef} className="mv-3d" />
}
