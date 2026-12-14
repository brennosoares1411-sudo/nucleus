'use client'
// TV de tubo em 3D (só no PC): móvel de madeira, tela curva com a arte do jogo (linhas de varredura, vinheta, "CH 03"),
// chiado de estática a cada troca de canal, antena e botões (o de canal gira). Na mesa, um controle velho com fio:
// clicar nas setas troca o canal, no A abre o jogo, no B sorteia um canal.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { capaLegivel } from '@/lib/estante'
import { imgIgdb } from '@/lib/jogos'

export type NoCanal = { id: string; num: number; titulo: string; fundo: string | null; capa: string | null; sub: string }
export type Botao = 'esq' | 'dir' | 'a' | 'b'
type Props = { noCanal: NoCanal | null; aoBotao: (b: Botao) => void }

const W = 640, H = 480, SW = 1.06, SH = .8 // canvas e tela (4:3)

const carregar = (url: string | null) => new Promise<HTMLImageElement | null>(res => {
  const u = capaLegivel(url); if (!u) return res(null)
  const i = new Image(); i.onload = () => res(i.naturalWidth > 8 ? i : null); i.onerror = () => res(null); i.src = u
})
const cobrir = (c: CanvasRenderingContext2D, i: HTMLImageElement, w: number, h: number) => {
  const k = Math.max(w / i.naturalWidth, h / i.naturalHeight); c.drawImage(i, (w - i.naturalWidth * k) / 2, (h - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k)
}

/** O quadro do canal: arte (ou capa sobre ela mesma desfocada, ou barras coloridas), legenda embaixo e o número do canal. */
export async function quadroDoCanal(t: NoCanal | null) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const c = cv.getContext('2d')!
  c.fillStyle = '#05060a'; c.fillRect(0, 0, W, H)
  if (t) {
    const fundo = await carregar(imgIgdb(t.fundo, 'screenshot_big'))
    const capa = fundo ? null : await carregar(imgIgdb(t.capa, 'cover_big'))
    if (fundo) cobrir(c, fundo, W, H)
    else if (capa) {
      c.filter = 'blur(22px) brightness(.5)'; cobrir(c, capa, W, H); c.filter = 'none'
      const h = 380, w = h * capa.naturalWidth / capa.naturalHeight
      c.shadowColor = '#000'; c.shadowBlur = 30; c.drawImage(capa, (W - w) / 2, 26, w, h); c.shadowBlur = 0
    } else {
      // barras de teste
      const cores = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']
      cores.forEach((cor, i) => { c.fillStyle = cor; c.fillRect(i * W / 7, 0, W / 7 + 1, H * .68) })
      c.fillStyle = '#111'; c.fillRect(0, H * .68, W, H * .32)
    }
    // legenda (canto de baixo), como num menu de videogame antigo
    const g = c.createLinearGradient(0, H - 150, 0, H); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000c'); c.fillStyle = g; c.fillRect(0, H - 150, W, 150)
    c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.font = "italic 900 40px 'Archivo', system-ui"
    c.shadowColor = '#000'; c.shadowBlur = 6; c.fillText(t.titulo.toUpperCase(), 30, H - 50, W - 60)
    c.font = "700 18px ui-monospace, monospace"; c.fillStyle = '#9dff9d'; c.fillText(t.sub.toUpperCase(), 32, H - 22, W - 60)
    // canal (verde, canto de cima)
    c.font = "800 44px ui-monospace, monospace"; c.fillStyle = '#62ff62'; c.textAlign = 'right'; c.shadowColor = '#0a3a0a'; c.shadowBlur = 0
    c.fillText(`CH ${String(t.num).padStart(2, '0')}`, W - 28, 62); c.textAlign = 'left'
  } else {
    c.font = "800 34px ui-monospace, monospace"; c.fillStyle = '#62ff62'; c.textAlign = 'center'; c.fillText('SEM SINAL', W / 2, H / 2); c.textAlign = 'left'
  }
  // linhas de varredura e vinheta
  c.fillStyle = 'rgb(0 0 0 / .22)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1)
  const v = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .78); v.addColorStop(0, '#0000'); v.addColorStop(1, '#0008'); c.fillStyle = v; c.fillRect(0, 0, W, H)
  // cor média, para a luz que a tela joga na sala
  const p = document.createElement('canvas'); p.width = p.height = 1; const pc = p.getContext('2d')!; pc.drawImage(cv, 0, 0, 1, 1)
  const [r, gg, b] = pc.getImageData(0, 0, 1, 1).data
  return { cv, media: new THREE.Color(r / 255, gg / 255, b / 255) }
}

/** Alguns quadros de chiado prontos (sortear um por quadro sai bem mais barato que gerar ruído toda vez). */
function chiados() {
  return Array.from({ length: 6 }, () => {
    const cv = document.createElement('canvas'); cv.width = W / 2; cv.height = H / 2
    const c = cv.getContext('2d')!, img = c.createImageData(cv.width, cv.height)
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
    c.putImageData(img, 0, 0)
    return cv
  })
}

function telaCurva() {
  const g = new THREE.PlaneGeometry(SW, SH, 32, 24)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / SW * 2, y = p.getY(i) / SH * 2; p.setZ(i, .045 * (1 - x * x * .6 - y * y * .6)) }
  g.computeVertexNormals()
  return g
}

export default function TV3D({ noCanal, aoBotao }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const botaoRef = useRef(aoBotao); botaoRef.current = aoBotao
  const est = useRef<{ trocar: (cv: HTMLCanvasElement, media: THREE.Color) => void; chiar: (seg: number) => void; girar: () => void } | null>(null)

  useEffect(() => {
    const el = caixaRef.current!
    const render = new THREE.WebGLRenderer({ antialias: true })
    render.setPixelRatio(Math.min(2, devicePixelRatio)); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap
    render.toneMapping = THREE.ACESFilmicToneMapping; render.outputColorSpace = THREE.SRGBColorSpace; el.appendChild(render.domElement)
    const cena = new THREE.Scene(); cena.background = new THREE.Color('#1b1420')
    cena.add(new THREE.HemisphereLight('#7c6a8a', '#1a1010', 1.1))
    const camera = new THREE.PerspectiveCamera(36, 1, .05, 30)
    const base = new THREE.Vector3(.05, 1.28, 3.15), olhar = new THREE.Vector3(.05, .9, 0)
    const mat = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .8, ...extra })
    const add = <T extends THREE.Object3D>(o: T, pai: THREE.Object3D = cena) => { pai.add(o); return o }

    // quarto: parede com papel listrado, rodapé, chão de taco e tapete
    const papel = document.createElement('canvas'); papel.width = 256; papel.height = 16
    { const c = papel.getContext('2d')!; c.fillStyle = '#3a2c44'; c.fillRect(0, 0, 256, 16); c.fillStyle = '#433351'; for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 14, 16) }
    const tPapel = new THREE.CanvasTexture(papel); tPapel.wrapS = THREE.RepeatWrapping; tPapel.repeat.set(6, 1); tPapel.colorSpace = THREE.SRGBColorSpace
    const parede = add(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), mat('#ffffff', { map: tPapel }))); parede.position.set(0, 2.2, -.75); parede.receiveShadow = true
    const rodape = add(new THREE.Mesh(new THREE.BoxGeometry(9, .12, .03), mat('#2a1d18'))); rodape.position.set(0, .06, -.735)
    const taco = document.createElement('canvas'); taco.width = taco.height = 256
    { const c = taco.getContext('2d')!; for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 128) { c.fillStyle = `hsl(25 38% ${24 + ((x * 7 + y * 3) % 9)}%)`; c.fillRect(x + (y / 32 % 2) * 64, y, 127, 31); c.fillRect(x + (y / 32 % 2) * 64 - 256, y, 127, 31) } }
    const tTaco = new THREE.CanvasTexture(taco); tTaco.wrapS = tTaco.wrapT = THREE.RepeatWrapping; tTaco.repeat.set(5, 4); tTaco.colorSpace = THREE.SRGBColorSpace
    const chao = add(new THREE.Mesh(new THREE.PlaneGeometry(9, 7), mat('#ffffff', { map: tTaco, roughness: .6 }))); chao.rotation.x = -Math.PI / 2; chao.position.z = 2.6; chao.receiveShadow = true
    const tapete = add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), mat('#6b2a3a', { roughness: 1 }))); tapete.rotation.x = -Math.PI / 2; tapete.position.set(0, .004, 1.1); tapete.scale.y = .62; tapete.receiveShadow = true

    // rack baixo de madeira
    const madeira = mat('#6b4426', { roughness: .55 }), escura = mat('#3d2514', { roughness: .6 })
    const rack = add(new THREE.Mesh(new RoundedBoxGeometry(1.9, .08, .9, 2, .02), madeira)); rack.position.set(0, .46, -.2); rack.castShadow = rack.receiveShadow = true
    const rackB = add(new THREE.Mesh(new RoundedBoxGeometry(1.84, .04, .84, 2, .015), escura)); rackB.position.set(0, .16, -.2)
    for (const x of [-.86, .86]) for (const z of [-.58, .18]) { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.025, .02, .44, 10), escura)); p.position.set(x, .22, z); p.castShadow = true }
    // fitas/cartuchos na prateleira de baixo
    const corFita = ['#c8463c', '#3c6ec8', '#e0b84a', '#2f9a64', '#8b4fc8']
    corFita.forEach((cor, i) => { const f = add(new THREE.Mesh(new RoundedBoxGeometry(.12, .2, .16, 2, .01), mat(cor, { roughness: .5 }))); f.position.set(-.7 + i * .135, .28, -.1); f.rotation.y = (i % 2 - .5) * .1; f.castShadow = true })

    // TV: grupo apoiado no rack
    const tv = add(new THREE.Group()); tv.position.set(-.08, .5, -.35)
    const gab = add(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.08, .78, 4, .07), madeira), tv); gab.position.set(0, .54, 0); gab.castShadow = gab.receiveShadow = true
    const traseira = add(new THREE.Mesh(new RoundedBoxGeometry(1.1, .82, .5, 3, .08), mat('#2b2522')), tv); traseira.position.set(-.1, .52, -.5)
    const painel = add(new THREE.Mesh(new RoundedBoxGeometry(1.36, .96, .04, 3, .03), mat('#201c1c', { roughness: .4 })), tv); painel.position.set(0, .54, .39)
    const moldura = add(new THREE.Mesh(new RoundedBoxGeometry(SW + .12, SH + .12, .04, 4, .05), mat('#111', { roughness: .35 })), tv); moldura.position.set(-.13, .56, .39)
    const telaMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const tela = add(new THREE.Mesh(telaCurva(), telaMat), tv); tela.position.set(-.13, .56, .41)
    const vidro = add(new THREE.Mesh(telaCurva(), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .08, roughness: .05, clearcoat: 1 })), tv); vidro.position.set(-.13, .56, .418)
    // lateral direita do painel: alto-falante e botões
    const grade = document.createElement('canvas'); grade.width = 64; grade.height = 128
    { const c = grade.getContext('2d')!; c.fillStyle = '#1a1616'; c.fillRect(0, 0, 64, 128); c.fillStyle = '#3b3434'; for (let y = 4; y < 128; y += 8) c.fillRect(4, y, 56, 3) }
    const tGrade = new THREE.CanvasTexture(grade); tGrade.colorSpace = THREE.SRGBColorSpace
    const falante = add(new THREE.Mesh(new THREE.PlaneGeometry(.16, .34), new THREE.MeshStandardMaterial({ map: tGrade, roughness: .9 })), tv); falante.position.set(.55, .38, .412)
    const metal = mat('#c9c2b4', { metalness: .7, roughness: .3 })
    const botoes: THREE.Group[] = []
    for (const [y, r] of [[.86, .052], [.68, .045]] as const) {
      const b = add(new THREE.Group(), tv); b.position.set(.55, y, .42)
      const k = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, .05, 24), metal), b); k.rotation.x = Math.PI / 2; k.position.z = .025
      const marca = add(new THREE.Mesh(new THREE.BoxGeometry(.008, r * .8, .006), mat('#1a1a1a')), b); marca.position.set(0, r * .45, .053)
      botoes.push(b)
    }
    const led = new THREE.MeshBasicMaterial({ color: '#ff3b2f' })
    const ledM = add(new THREE.Mesh(new THREE.SphereGeometry(.01, 10, 8), led), tv); ledM.position.set(.55, .14, .415)
    // antena em V
    const antena = add(new THREE.Group(), tv); antena.position.set(.1, 1.08, -.1)
    add(new THREE.Mesh(new THREE.SphereGeometry(.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#222', { roughness: .4 })), antena)
    for (const lado of [-1, 1]) {
      const haste = add(new THREE.Group(), antena); haste.rotation.z = lado * -.5; haste.rotation.x = -.15
      const h = add(new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, .7, 8), metal), haste); h.position.y = .35
      const ponta = add(new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), metal), haste); ponta.position.y = .7
    }

    // controle (no rack, na frente da TV, virado para a câmera)
    const ctrl = add(new THREE.Group()); ctrl.position.set(.4, .5, .12); ctrl.rotation.y = -.28; ctrl.scale.setScalar(1.45)
    const corpo = add(new THREE.Mesh(new RoundedBoxGeometry(.4, .035, .17, 3, .012), mat('#c7c3bd', { roughness: .5 })), ctrl); corpo.position.y = .0175; corpo.castShadow = true
    const face = add(new THREE.Mesh(new RoundedBoxGeometry(.37, .006, .12, 2, .003), mat('#1d1d1f', { roughness: .4 })), ctrl); face.position.set(0, .036, .01)
    const preto = mat('#0f0f10', { roughness: .45 })
    const cruz = add(new THREE.Group(), ctrl); cruz.position.set(-.115, .04, .012); cruz.name = 'cruz'
    add(new THREE.Mesh(new RoundedBoxGeometry(.075, .014, .025, 2, .004), preto), cruz)
    add(new THREE.Mesh(new RoundedBoxGeometry(.025, .014, .075, 2, .004), preto), cruz)
    const vermelho = mat('#c4232b', { roughness: .35 })
    const bB = add(new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .014, 24), vermelho), ctrl); bB.position.set(.088, .042, .026); bB.name = 'b'
    const bA = add(new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .014, 24), vermelho), ctrl); bA.position.set(.138, .042, .02); bA.name = 'a'
    for (const x of [-.015, .03]) { const s = add(new THREE.Mesh(new RoundedBoxGeometry(.032, .008, .011, 2, .004), mat('#3a3a3c')), ctrl); s.position.set(x, .04, .03); s.rotation.y = .2 }
    const etq = document.createElement('canvas'); etq.width = 128; etq.height = 32
    { const c = etq.getContext('2d')!; c.fillStyle = '#c4232b'; c.font = 'italic 900 22px Archivo, system-ui'; c.fillText('B        A', 50, 24) }
    const tEtq = new THREE.CanvasTexture(etq); tEtq.colorSpace = THREE.SRGBColorSpace
    const rot = add(new THREE.Mesh(new THREE.PlaneGeometry(.13, .032), new THREE.MeshBasicMaterial({ map: tEtq, transparent: true })), ctrl); rot.rotation.x = -Math.PI / 2; rot.position.set(.092, .04, .058)
    // fio do controle até a TV
    const fio = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(.33, .52, .06), new THREE.Vector3(.38, .505, -.04), new THREE.Vector3(.75, .51, -.12), new THREE.Vector3(.86, .49, -.4), new THREE.Vector3(.7, .54, -.62)]), 40, .006, 6), mat('#2a2a2a'))); fio.castShadow = true

    // luzes: abajur quente à esquerda e o brilho da tela
    const abajur = add(new THREE.PointLight('#ffb36b', 6, 6, 1.6)); abajur.position.set(-1.6, 1.6, .6); abajur.castShadow = true; abajur.shadow.mapSize.set(1024, 1024)
    const brilho = add(new THREE.PointLight('#9fc0ff', 2.2, 3.5, 1.4)); brilho.position.set(-.2, 1.06, .8)
    const frente = add(new THREE.DirectionalLight('#ffffff', .5)); frente.position.set(.5, 2.4, 3)

    // telas: canal atual e chiado
    // a textura nasce já com o tamanho final (o WebGL não deixa trocar o tamanho depois)
    const tela2 = document.createElement('canvas'); tela2.width = W; tela2.height = H
    const c2 = tela2.getContext('2d')!; c2.fillStyle = '#05060a'; c2.fillRect(0, 0, W, H)
    const tex = new THREE.CanvasTexture(tela2); tex.colorSpace = THREE.SRGBColorSpace
    telaMat.map = tex
    const ruidos = chiados()
    let atual: HTMLCanvasElement | null = null, chiado = 0, esperando = false, mediaAlvo = new THREE.Color('#9fc0ff')
    const desenhar = () => { c2.fillStyle = '#05060a'; c2.fillRect(0, 0, W, H); if (atual) c2.drawImage(atual, 0, 0); tex.needsUpdate = true }
    let giro = 0
    est.current = {
      trocar: (cv, media) => { atual = cv; esperando = false; mediaAlvo = media.clone().lerp(new THREE.Color('#ffffff'), .35); if (chiado <= 0) desenhar() },
      chiar: seg => { chiado = Math.max(chiado, seg); esperando = true },
      girar: () => { giro += Math.PI / 6 },
    }

    const ajustar = () => { const w = el.clientWidth, h = el.clientHeight; render.setSize(w, h); camera.aspect = w / h; camera.fov = camera.aspect < 1.4 ? 46 : 36; camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(ajustar); ro.observe(el); ajustar()

    // clique no controle
    const ray = new THREE.Raycaster(), ponto = new THREE.Vector2(), mouse = new THREE.Vector2()
    const alvos = [cruz, bA, bB]
    let inicio: { x: number; y: number } | null = null, apertado: { o: THREE.Object3D; ate: number } | null = null
    const acertar = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(); ponto.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ponto, camera); return ray.intersectObjects(alvos, true)[0] ?? null
    }
    const mexe = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5)
      el.style.cursor = acertar(e) ? 'pointer' : 'default'
    }
    const desce = (e: PointerEvent) => { inicio = { x: e.clientX, y: e.clientY } }
    const sobe = (e: PointerEvent) => {
      if (!inicio || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 6) { inicio = null; return }
      inicio = null
      const h = acertar(e); if (!h) return
      let o: THREE.Object3D | null = h.object; while (o && !o.name) o = o.parent
      if (!o) return
      if (o.name === 'cruz') {
        const p = cruz.worldToLocal(h.point.clone())
        botaoRef.current(Math.abs(p.x) >= Math.abs(p.z) ? (p.x < 0 ? 'esq' : 'dir') : (p.z < 0 ? 'dir' : 'esq'))
      } else botaoRef.current(o.name as Botao)
      apertado = { o, ate: performance.now() + 140 }
    }
    el.addEventListener('pointermove', mexe); el.addEventListener('pointerdown', desce); el.addEventListener('pointerup', sobe)

    let laco = 0, antes = 0, giroAgora = 0
    const quadro = (t: number) => {
      laco = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - (antes || t)) / 1000); antes = t; if (document.hidden) return
      if (chiado > 0 || esperando) {
        chiado -= dt
        const r = ruidos[Math.floor(Math.random() * ruidos.length)]
        c2.imageSmoothingEnabled = false; c2.drawImage(r, 0, (Math.random() - .5) * 40, W, H)
        c2.fillStyle = 'rgb(255 255 255 / .08)'; c2.fillRect(0, (t / 3) % H, W, 30)
        tex.needsUpdate = true
        brilho.color.setRGB(.85, .88, 1); brilho.intensity = 1.6 + Math.random() * 1.2
        if (chiado <= 0 && !esperando) desenhar()
      } else {
        brilho.color.lerp(mediaAlvo, Math.min(1, dt * 6))
        brilho.intensity = 2.2 + Math.sin(t / 70) * .05
      }
      telaMat.color.setScalar(.94 + Math.sin(t / 37) * .02 + (Math.random() < .02 ? .04 : 0))
      giroAgora += (giro - giroAgora) * Math.min(1, dt * 10); botoes[0].rotation.z = -giroAgora
      led.color.set((chiado > 0 || esperando) && Math.floor(t / 80) % 2 ? '#ff9b6a' : '#ff3b2f')
      for (const o of alvos) o.position.y = (o === cruz ? .04 : .042) - (apertado?.o === o && t < apertado.ate ? .005 : 0)
      camera.position.set(base.x + mouse.x * .5, base.y - mouse.y * .22, base.z)
      camera.lookAt(olhar)
      render.render(cena, camera)
    }
    laco = requestAnimationFrame(quadro)
    return () => {
      cancelAnimationFrame(laco); ro.disconnect()
      el.removeEventListener('pointermove', mexe); el.removeEventListener('pointerdown', desce); el.removeEventListener('pointerup', sobe)
      cena.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose() }) })
      render.dispose(); el.removeChild(render.domElement); est.current = null
    }
  }, [])

  // Troca de canal: chiado já, a imagem nova entra quando carregar (e o chiado durar pelo menos 0,4 s).
  const chave = noCanal ? `${noCanal.id}:${noCanal.fundo ?? ''}:${noCanal.capa ?? ''}:${noCanal.num}` : ''
  const primeira = useRef(true)
  useEffect(() => {
    const s = est.current; if (!s) return
    let vivo = true
    s.chiar(primeira.current ? .25 : .45); if (!primeira.current) s.girar(); primeira.current = false
    void quadroDoCanal(noCanal).then(({ cv, media }) => { if (vivo) s.trocar(cv, media) })
    return () => { vivo = false }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={caixaRef} className="jg-3d" />
}
