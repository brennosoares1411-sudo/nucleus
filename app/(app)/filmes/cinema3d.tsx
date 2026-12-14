'use client'
// Sala de cinema em 3D (só no PC): a tela mostra a imagem de fundo do TMDB do título escolhido; a cortina fecha e abre
// a cada troca; letreiro com lâmpadas em cima; poltronas na frente. Mexer o mouse inclina um pouco a vista.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { capaLegivel } from '@/lib/estante'

export type NaTela = { id: string; titulo: string; fundo: string | null; poster: string | null }
type Props = { naTela: NaTela | null; letreiro: string }

const TW = 6.4, TH = 3.6, TY = 2.9, VAO = TW / 2 + .45
const VELUDO = '#8c1020'

const carregar = (url: string | null) => new Promise<HTMLImageElement | null>(res => {
  const u = capaLegivel(url); if (!u) return res(null)
  const i = new Image(); i.onload = () => res(i.naturalWidth > 8 ? i : null); i.onerror = () => res(null); i.src = u
})
/** O que vai na tela (1280×720): o fundo do TMDB; sem fundo, o pôster no meio sobre ele mesmo desfocado; sem nada, o título. */
async function quadroDe(t: NaTela | null) {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720
  const c = cv.getContext('2d')!
  c.fillStyle = '#0b0b10'; c.fillRect(0, 0, 1280, 720)
  if (t) {
    const fundo = await carregar(t.fundo ? `https://image.tmdb.org/t/p/w1280${t.fundo}` : null)
    if (fundo) {
      const k = Math.max(1280 / fundo.naturalWidth, 720 / fundo.naturalHeight)
      c.drawImage(fundo, (1280 - fundo.naturalWidth * k) / 2, (720 - fundo.naturalHeight * k) / 2, fundo.naturalWidth * k, fundo.naturalHeight * k)
    } else {
      const poster = await carregar(t.poster ? `https://image.tmdb.org/t/p/w500${t.poster}` : null)
      if (poster) {
        c.filter = 'blur(28px) brightness(.55)'; c.drawImage(poster, -80, -400, 1440, 2160); c.filter = 'none'
        const h = 640, w = h * poster.naturalWidth / poster.naturalHeight
        c.shadowColor = '#000'; c.shadowBlur = 40; c.drawImage(poster, (1280 - w) / 2, 40, w, h); c.shadowBlur = 0
      } else {
        const g = c.createRadialGradient(640, 360, 40, 640, 360, 720); g.addColorStop(0, '#3a2440'); g.addColorStop(1, '#0b0b10'); c.fillStyle = g; c.fillRect(0, 0, 1280, 720)
        c.fillStyle = '#fff'; c.font = "italic 900 86px 'Archivo', system-ui"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.titulo.toUpperCase(), 640, 360, 1160)
      }
    }
  }
  const t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 4
  return t2
}

function cortina(largura: number, altura: number, lado: 1 | -1) {
  const g = new THREE.PlaneGeometry(largura, altura, 90, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin((x + largura / 2) * 9) * .07 + Math.sin((x + largura / 2) * 23) * .015) }
  g.translate(lado * largura / 2, 0, 0); g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: VELUDO, roughness: .85, side: THREE.DoubleSide, emissive: '#2a0006', emissiveIntensity: .4 }))
  m.castShadow = true
  return m
}

function placaLetreiro(texto: string) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160
  const c = cv.getContext('2d')!
  c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, 1024, 160)
  c.fillStyle = '#16121a'; c.font = "italic 900 92px 'Archivo', system-ui"; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(texto.toUpperCase(), 512, 86, 960)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export default function Cinema3D({ naTela, letreiro }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const est = useRef<{ tela: THREE.MeshBasicMaterial; placa: THREE.MeshBasicMaterial; fechar: (sim: boolean) => void; fechada: () => boolean; brilho: THREE.PointLight } | null>(null)

  useEffect(() => {
    const el = caixaRef.current!
    const render = new THREE.WebGLRenderer({ antialias: true })
    render.setPixelRatio(Math.min(2, devicePixelRatio)); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.outputColorSpace = THREE.SRGBColorSpace; el.appendChild(render.domElement)
    const cena = new THREE.Scene(); cena.background = new THREE.Color('#0c0709'); cena.fog = new THREE.Fog('#0c0709', 12, 22)
    cena.add(new THREE.HemisphereLight('#4a3040', '#0a0506', .9))
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 40)
    const base = new THREE.Vector3(0, 2.05, 9.6), olhar = new THREE.Vector3(0, 3.05, 0)

    const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .9, ...extra })
    const add = <T extends THREE.Object3D>(o: T) => { cena.add(o); return o }
    // sala
    const chao = add(new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat('#1a0c10'))); chao.rotation.x = -Math.PI / 2; chao.position.z = 4; chao.receiveShadow = true
    const fundoSala = add(new THREE.Mesh(new THREE.PlaneGeometry(16, 9), mat('#22121a'))); fundoSala.position.set(0, 4.5, -.3)
    for (const x of [-7.5, 7.5]) { const p = add(new THREE.Mesh(new THREE.PlaneGeometry(14, 9), mat('#2a141c'))); p.position.set(x, 4.5, 4); p.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2 }
    // arandelas nas paredes
    for (const x of [-7.4, 7.4]) for (const z of [1.5, 4.5, 7.5]) {
      const a = add(new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcf8a' }))); a.position.set(x, 3.2, z); a.rotation.z = x < 0 ? -Math.PI / 2 : Math.PI / 2
      const l = add(new THREE.PointLight('#ff9d4d', 1.4, 3.2, 1.6)); l.position.set(x * .97, 3.3, z)
    }
    // palco, moldura e tela
    const palco = add(new THREE.Mesh(new RoundedBoxGeometry(TW + 2.4, .55, 1.3, 2, .04), mat('#2b1418'))); palco.position.set(0, .275, .4); palco.receiveShadow = true
    const moldura = add(new THREE.Mesh(new THREE.PlaneGeometry(TW + .3, TH + .3), new THREE.MeshBasicMaterial({ color: '#050405' }))); moldura.position.set(0, TY, -.02)
    const tela = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const telaM = add(new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), tela)); telaM.position.set(0, TY, 0)
    const brilho = add(new THREE.PointLight('#b9c6ff', 9, 14, 1.2)); brilho.position.set(0, TY, 2)
    // cortinas e bambinela
    const esq = add(cortina(VAO, TH + 1.5, 1)), dir = add(cortina(VAO, TH + 1.5, -1))
    esq.position.set(-VAO, TY - .2, .18); dir.position.set(VAO, TY - .2, .18)
    const bamb = add(cortina(VAO * 2 + .6, .75, 1)); bamb.geometry.translate(-(VAO * 2 + .6) / 2, 0, 0); bamb.position.set(0, TY + TH / 2 + .45, .3)
    const franja = add(new THREE.Mesh(new THREE.BoxGeometry(VAO * 2 + .6, .06, .05), mat('#d4a64a', { metalness: .7, roughness: .3 }))); franja.position.set(0, TY + TH / 2 + .08, .36)
    // letreiro com lâmpadas
    const placa = new THREE.MeshBasicMaterial({ map: placaLetreiro(''), toneMapped: false })
    const quadroL = add(new THREE.Mesh(new RoundedBoxGeometry(4.6, .9, .12, 2, .05), mat('#3b0d16', { metalness: .3 }))); quadroL.position.set(0, TY + TH / 2 + 1.35, .35)
    const placaM = add(new THREE.Mesh(new THREE.PlaneGeometry(4.2, .62), placa)); placaM.position.set(0, TY + TH / 2 + 1.35, .42)
    const lampadas: THREE.MeshBasicMaterial[] = []
    const bola = new THREE.SphereGeometry(.045, 10, 8)
    for (let i = 0; i < 46; i++) {
      const per = 2 * (4.4 + .78), d = (i / 46) * per
      const [x, y] = d < 4.4 ? [-2.2 + d, .39] : d < 4.4 + .78 ? [2.2, .39 - (d - 4.4)] : d < 8.8 + .78 ? [2.2 - (d - 4.4 - .78), -.39] : [-2.2, -.39 + (d - 8.8 - .78)]
      const m = new THREE.MeshBasicMaterial({ color: '#ffd88a' }); lampadas.push(m)
      const b = add(new THREE.Mesh(bola, m)); b.position.set(x, TY + TH / 2 + 1.35 + y, .44)
    }
    // poltronas (de costas para a câmera)
    const veludo = mat('#8a1a2a', { roughness: .8 }), braco = mat('#1d0d10')
    const encosto = new RoundedBoxGeometry(.56, .72, .14, 3, .06), assento = new RoundedBoxGeometry(.56, .12, .5, 2, .04)
    for (const [z, y0] of [[5, 0], [6.1, .18], [7.2, .36]] as const) for (let k = -6; k <= 6; k++) {
      if (k === 0) continue // corredor
      const x = k * .64 - Math.sign(k) * .32
      const e = add(new THREE.Mesh(encosto, veludo)); e.position.set(x, y0 + .82, z + .18); e.rotation.x = -.12; e.castShadow = true
      const a = add(new THREE.Mesh(assento, veludo)); a.position.set(x, y0 + .45, z - .08)
      const b = add(new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .5), braco)); b.position.set(x + .31, y0 + .3, z)
    }
    for (const [z, y0] of [[6.1, .18], [7.2, .36]] as const) { const d = add(new THREE.Mesh(new THREE.BoxGeometry(15, y0, 1.1), mat('#160a0d'))); d.position.set(0, y0 / 2, z) }
    // luz nas cortinas
    for (const x of [-4.2, 4.2]) { const s = add(new THREE.SpotLight('#ffb070', 30, 10, .5, .6, 1.5)); s.position.set(x * .4, 6.5, 4); s.target.position.set(x, TY, 0); cena.add(s.target) }

    let fechado = 1, alvo = 1
    est.current = { tela, placa, brilho, fechar: sim => { alvo = sim ? 1 : 0 }, fechada: () => fechado >= 1 }
    const ajustar = () => { const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h); camera.aspect = w / h; camera.fov = camera.aspect < 1.5 ? 50 : 42; camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()
    const mouse = new THREE.Vector2()
    const mexe = (e: PointerEvent) => { const r = el.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5) }
    el.addEventListener('pointermove', mexe)
    let laco = 0, antes = 0
    const quadro = (t: number) => {
      laco = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - (antes || t)) / 1000); antes = t; if (document.hidden) return
      // tempo fixo, seja qual for o ritmo de quadros: fecha em 0,6 s, abre em 0,9 s
      fechado = alvo > fechado ? Math.min(1, fechado + dt / .6) : Math.max(0, fechado - dt / .9)
      const e = fechado * fechado * (3 - 2 * fechado)
      const s = .14 + (1 - .14) * e
      esq.scale.x = s; dir.scale.x = s
      esq.rotation.z = (1 - e) * -.02; dir.rotation.z = (1 - e) * .02
      brilho.intensity = 9 * (1 - e * .8)
      lampadas.forEach((m, i) => m.color.setRGB(1, .85, .55).multiplyScalar(.55 + .45 * (Math.sin(t / 180 - i * .9) > -.2 ? 1 : .25)))
      camera.position.set(base.x + mouse.x * .9, base.y - mouse.y * .35, base.z)
      camera.lookAt(olhar)
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect(); el.removeEventListener('pointermove', mexe)
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); est.current = null
    }
  }, [])

  // Letreiro
  useEffect(() => { const s = est.current; if (!s) return; s.placa.map?.dispose(); s.placa.map = placaLetreiro(letreiro); s.placa.needsUpdate = true }, [letreiro])

  // Troca de título: fecha a cortina, troca a imagem quando fechou, abre.
  const chave = naTela ? `${naTela.id}:${naTela.fundo ?? ''}:${naTela.poster ?? ''}` : ''
  useEffect(() => {
    const s = est.current; if (!s) return
    let vivo = true
    s.fechar(true)
    const pronta = quadroDe(naTela)
    const esperar = () => new Promise<void>(res => { const f = () => !vivo || s.fechada() ? res() : requestAnimationFrame(f); f() })
    void Promise.all([pronta, esperar()]).then(([tex]) => {
      if (!vivo) { tex.dispose(); return }
      s.tela.map?.dispose(); s.tela.map = tex; s.tela.needsUpdate = true
      setTimeout(() => vivo && s.fechar(false), 180)
    })
    return () => { vivo = false }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={caixaRef} className="cn-3d" />
}
