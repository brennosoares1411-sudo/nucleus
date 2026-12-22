'use client'
// Mural · o canvas livre (o geral, o de uma música, o de um projeto). Tudo se move no aparelho e grava sozinho, só o que mudou.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Copy, Disc3, Ellipsis, ExternalLink, FolderInput, Image as ImgIc, Link2, ListChecks, Maximize, Minus, Palette, Pause, PenLine, Play, Plus, Smile, SquareDashed, StickyNote, Trash2, Type, Undo2, Volume2 } from 'lucide-react'
import { fotoMundo, useRodar } from '../mundo-comum'
import { cor, Painel, tempo } from '../base-musica'
import { useFonte } from '../estudio/fonte'
import { corClara, CORES_NOTA, dentroDe, diferenca, lerColado, linhaDaSeta, paleta, TAMANHO, tamanhoAlvo, vazia, type Peca, type Quadro, type Seta, type TipoPeca } from '@/lib/mural'
import { apagarParede, editarParede, gravarMural, limparImagens, moverPecas, previaLink, subirImagemMural } from './acoes'
import type { AudioMural, DadosMural, Lugar } from './dados'
import './mural.css'

async function prepararImagem(f: Blob) {
  const bmp = await createImageBitmap(f), t = tamanhoAlvo(bmp.width, bmp.height)
  const c = document.createElement('canvas'); c.width = t.w; c.height = t.h
  c.getContext('2d')!.drawImage(bmp, 0, 0, t.w, t.h)
  let url = c.toDataURL('image/webp', .85)
  if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', .85)
  const p = document.createElement('canvas'); p.width = 64; p.height = Math.max(1, Math.round(64 * t.h / t.w))
  const pc = p.getContext('2d')!; pc.drawImage(bmp, 0, 0, p.width, p.height)
  return { imagem: url, paleta: paleta(pc.getImageData(0, 0, p.width, p.height).data), forma: t.h / t.w }
}

const ESCREVE: TipoPeca[] = ['frase', 'texto', 'lista', 'secao']
const FERRAMENTAS: [TipoPeca, typeof Plus, string][] = [['frase', StickyNote, 'Nota'], ['texto', Type, 'Texto'], ['lista', ListChecks, 'Lista'], ['imagem', ImgIc, 'Imagem'], ['link', Link2, 'Link'], ['audio', Volume2, 'Áudio'], ['cor', Palette, 'Cores'], ['secao', SquareDashed, 'Seção'], ['cartao', Disc3, 'Música'], ['emoji', Smile, 'Emoji']]
const EMOJIS = ['🔥', '🌙', '⭐', '💿', '🌧️', '🌊', '💔', '❤️', '🎹', '🎸', '🥁', '🎤', '✨', '🌻', '🚬', '🍷', '🚗', '🏙️', '👀', '⚡', '🕯️', '🦋', '✅', '❓']
type Abrir = null | 'link' | 'audio' | 'cor' | 'cartao' | 'emoji' | 'mover' | 'grupo'

export function Mural({ d, geral = false }: { d: DadosMural; geral?: boolean }) {
  const { rodar, ocupado, avisar } = useRodar(), router = useRouter()
  const [q, setQ] = useState<Quadro>(d.inicial)
  const atual = useRef(d.inicial), salvo = useRef(d.salvo), desfaz = useRef<Quadro[]>([]), relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), indo = useRef<Promise<boolean> | null>(null), fotosFora = useRef(new Set<string>())
  const [erro, setErro] = useState(false), [sel, setSel] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null), [liga, setLiga] = useState<string | null>(null), [abrir, setAbrir] = useState<Abrir>(null)
  const caixa = useRef<HTMLDivElement>(null), mundo = useRef<HTMLDivElement>(null), cam = useRef({ x: 20, y: 66, z: 1 }), arquivo = useRef<HTMLInputElement>(null)

  // ---------- gravar ----------
  const gravar = useCallback(async (): Promise<boolean> => {
    clearTimeout(relogio.current); relogio.current = undefined
    if (indo.current) await indo.current
    const agora = atual.current, dif = diferenca(salvo.current, agora)
    if (vazia(dif)) return true
    indo.current = gravarMural(d.chave, dif).then(r => r.erro ?? '', () => 'Sem conexão.').then(e => {
      indo.current = null
      if (e) { setErro(true); if (e !== 'Sem conexão.') avisar(e); relogio.current ??= setTimeout(() => void gravar(), 8000); return false }
      salvo.current = agora; setErro(false); return true
    })
    return indo.current
  }, [d.chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const por = useCallback((n: Quadro) => { atual.current = n; setQ(n); clearTimeout(relogio.current); relogio.current = setTimeout(() => void gravar(), 1200) }, [gravar])
  const lembrar = useCallback((n = atual.current) => { desfaz.current = [...desfaz.current.slice(-39), n] }, [])
  const mudar = useCallback((id: string, m: Partial<Peca>) => por({ ...atual.current, pecas: atual.current.pecas.map(p => p.id === id ? { ...p, ...m } : p) }), [por])
  useEffect(() => { if (!vazia(diferenca(salvo.current, atual.current))) por(atual.current) }, [por]) // peças acomodadas agora
  // o que chegou de fora (outro aparelho, o Atalho) entra, se nada aqui estiver por gravar
  useEffect(() => { if (!relogio.current && !indo.current && vazia(diferenca(salvo.current, atual.current)) && !vazia(diferenca(atual.current, d.inicial))) { salvo.current = d.salvo; atual.current = d.inicial; setQ(d.inicial); if (!vazia(diferenca(d.salvo, d.inicial))) por(d.inicial) } }, [d, por])
  useEffect(() => {
    const some = () => { if (document.visibilityState === 'hidden') void gravar() }
    const antes = (e: BeforeUnloadEvent) => { if (relogio.current || indo.current) { void gravar(); e.preventDefault() } }
    document.addEventListener('visibilitychange', some); window.addEventListener('beforeunload', antes)
    return () => { document.removeEventListener('visibilitychange', some); window.removeEventListener('beforeunload', antes); void gravar().then(ok => { if (ok && fotosFora.current.size) void limparImagens([...fotosFora.current]) }) }
  }, [gravar])

  // ---------- câmera ----------
  const aplica = () => { const c = cam.current, e = caixa.current; if (!e || !mundo.current) return; mundo.current.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.z})`; e.style.backgroundSize = `${26 * c.z}px ${26 * c.z}px`; e.style.backgroundPosition = `${c.x}px ${c.y}px` }
  const zoom = (f: number, cx?: number, cy?: number) => { const e = caixa.current!, c = cam.current, z = Math.max(.2, Math.min(2.5, c.z * f)), x = cx ?? e.clientWidth / 2, y = cy ?? e.clientHeight / 2; c.x = x - (x - c.x) * z / c.z; c.y = y - (y - c.y) * z / c.z; c.z = z; aplica() }
  const enquadra = () => {
    const e = caixa.current, p = atual.current.pecas
    if (!e) return
    if (!p.length) { cam.current = { x: 20, y: 66, z: 1 }; return aplica() }
    const W = e.clientWidth, H = e.clientHeight, cel = W < 700, x0 = Math.min(...p.map(a => a.x)), y0 = Math.min(...p.map(a => a.y)), x1 = Math.max(...p.map(a => a.x + a.l)), y1 = Math.max(...p.map(a => a.y + a.a))
    const z = Math.max(cel ? .42 : .3, Math.min(1.15, (W - 50) / (x1 - x0), (H - 165) / (y1 - y0)))
    cam.current = { z, x: cel ? 16 - x0 * z : Math.max(16, (W - (x1 - x0) * z) / 2) - x0 * z, y: 66 - y0 * z }; aplica()
  }
  useLayoutEffect(enquadra, [])
  useEffect(() => {
    const e = caixa.current!
    const roda = (v: WheelEvent) => {
      if ((v.target as HTMLElement).closest('.mr-fer')) return
      v.preventDefault(); const r = e.getBoundingClientRect(), k = v.deltaMode === 1 ? 18 : 1
      if (v.ctrlKey || v.metaKey) zoom(Math.exp(-v.deltaY * k / 180), v.clientX - r.left, v.clientY - r.top); else { cam.current.x -= (v.shiftKey ? v.deltaY : v.deltaX) * k; cam.current.y -= v.shiftKey ? 0 : v.deltaY * k; aplica() }
    }
    e.addEventListener('wheel', roda, { passive: false }); return () => e.removeEventListener('wheel', roda)
  }, [])

  // ---------- pôr, apagar, duplicar ----------
  const nova = useCallback((tipo: TipoPeca, m: Partial<Peca> = {}, onde?: { x: number; y: number }) => {
    const e = caixa.current!, c = cam.current, ps = atual.current.pecas, k = ps.length % 5 * 18, [l, a] = [m.l ?? TAMANHO[tipo][0], m.a ?? TAMANHO[tipo][1]]
    const x = onde ? onde.x - l / 2 : (e.clientWidth / 2 - c.x) / c.z - l / 2 + k, y = onde ? onde.y - a / 2 : (e.clientHeight / 2 - 60 - c.y) / c.z - a / 2 + k
    const p: Peca = { id: crypto.randomUUID(), tipo, texto: null, autor: null, cor: null, url: null, titulo: null, imagem: null, paleta: [], origem: null, dados: {}, ...m, z: Math.max(0, ...ps.map(o => o.z)) + 1, x: Math.round(x), y: Math.round(y), l, a }
    lembrar(); por({ ...atual.current, pecas: [...ps, p] }); setSel(p.id); setEdit(m.texto == null && (tipo === 'frase' || tipo === 'texto') || tipo === 'lista' ? p.id : null)
  }, [lembrar, por])
  const imagens = async (fs: Blob[], onde?: { x: number; y: number }) => {
    for (const f of fs.filter(x => x.type.startsWith('image/'))) {
      avisar('Guardando a imagem.')
      const i = await prepararImagem(f).catch(() => null)
      if (!i) { avisar('Não deu para abrir essa imagem aqui.'); continue }
      const r = await subirImagemMural(i.imagem).catch(() => ({ erro: 'Sem conexão: a imagem não foi guardada.' }) as { erro: string; caminho?: string })
      if (r.erro || !r.caminho) { avisar(r.erro ?? 'A imagem não subiu.'); continue }
      nova('imagem', { imagem: r.caminho, paleta: i.paleta, a: Math.max(60, Math.min(700, Math.round(280 * i.forma))) }, onde)
    }
  }
  const link = async (url: string, onde?: { x: number; y: number }) => {
    const r = await previaLink(url).catch(() => ({ erro: 'Sem conexão.' }) as { erro: string; url?: string; titulo?: string | null; capa?: string | null })
    if (r.erro || !r.url) { avisar(r.erro ?? 'Link inválido.'); return false }
    nova('link', { url: r.url, titulo: r.titulo ?? null, ...(r.capa ? { dados: { capa: r.capa } } : { a: 90 }) }, onde); return true
  }
  const colar = (t: string, onde?: { x: number; y: number }) => { const c = lerColado(t); if (!c) return false; if (c.tipo === 'link') void link(c.url, onde); else if (c.tipo === 'cor') nova('cor', { paleta: [c.cor] }, onde); else nova('frase', { texto: c.texto, cor: CORES_NOTA[atual.current.pecas.length % CORES_NOTA.length] }, onde); return true }
  const acrescentar = (t: TipoPeca) => {
    if (t === 'imagem') return arquivo.current?.click()
    if (t === 'link' || t === 'audio' || t === 'cor' || t === 'cartao' || t === 'emoji') { setSel(null); return setAbrir(t) }
    nova(t, t === 'frase' ? { cor: CORES_NOTA[atual.current.pecas.length % CORES_NOTA.length] } : t === 'lista' ? { texto: 'Lista', dados: { itens: [['', false]] } } : t === 'secao' ? { texto: 'Nova seção', cor: '#6aa5ff' } : {})
  }
  const apagar = (id: string) => { const p = atual.current.pecas.find(x => x.id === id); if (!p) return; lembrar(); if (p.imagem) fotosFora.current.add(p.imagem); por({ pecas: atual.current.pecas.filter(x => x.id !== id), setas: atual.current.setas.filter(s => !s.includes(id)) }); setSel(null); setEdit(null) }
  const desfazer = () => { const a = desfaz.current.pop(); if (!a) return avisar('Nada para desfazer.'); setEdit(null); setSel(null); por(a) }
  const duplicar = (p: Peca) => nova(p.tipo, { ...p, id: crypto.randomUUID(), origem: null }, { x: p.x + p.l / 2 + 24, y: p.y + p.a / 2 + 24 })
  const mover = async (para: string) => {
    const p = atual.current.pecas.find(x => x.id === sel)
    if (!p) return
    const vao = p.tipo === 'secao' ? [p, ...dentroDe(p, atual.current.pecas)] : [p], ids = new Set(vao.map(x => x.id))
    if (!await gravar()) return avisar('Sem conexão: a peça não mudou de mural.')
    rodar(() => moverPecas([...ids], para), `Foi para ${nomeDo(d.lugares, para)}.`, () => {
      lembrar(); const sem = (x: Quadro): Quadro => ({ pecas: x.pecas.filter(y => !ids.has(y.id)), setas: x.setas.filter(s => !ids.has(s[0]) && !ids.has(s[1])) })
      salvo.current = sem(salvo.current); por(sem(atual.current)); setSel(null); setAbrir(null)
    })
  }

  // ---------- dedos e mouse ----------
  const dedos = useRef(new Map<number, [number, number]>()), dist = useRef(0)
  const baixou = (e: React.PointerEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement, mu = e.currentTarget
    if (alvo.closest('.mr-fer, .mr-zoom, .mr-onde')) return
    const id = alvo.closest<HTMLElement>('[data-pc]')?.dataset.pc ?? null, puxa = Boolean(alvo.closest('.mr-pux'))
    if (edit && edit === id && !puxa) return
    if (document.activeElement instanceof HTMLElement && mu.contains(document.activeElement)) document.activeElement.blur()
    dedos.current.set(e.pointerId, [e.clientX, e.clientY]); dist.current = 0
    const meu = e.pointerId, x0 = e.clientX, y0 = e.clientY, c = { ...cam.current }, antes = atual.current, p = antes.pecas.find(x => x.id === id), junto = p && !puxa ? new Set([p, ...(p.tipo === 'secao' ? dentroDe(p, antes.pecas) : [])].map(x => x.id)) : null
    const topo = p && p.tipo !== 'secao' ? Math.max(0, ...antes.pecas.map(x => x.z)) + 1 : p?.z ?? 0
    let mexeu = false
    const mv = (v: PointerEvent) => {
      if (!dedos.current.has(v.pointerId)) return
      dedos.current.set(v.pointerId, [v.clientX, v.clientY])
      if (dedos.current.size > 1) {
        const [a, b] = [...dedos.current.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]), r = mu.getBoundingClientRect()
        if (dist.current) zoom(k / dist.current, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top)
        dist.current = k; mexeu = true; return
      }
      if (v.pointerId !== meu) return
      const dx = v.clientX - x0, dy = v.clientY - y0
      if (!mexeu && Math.hypot(dx, dy) < 5) return
      mexeu = true
      const z = cam.current.z
      if (p && puxa) por({ ...atual.current, pecas: atual.current.pecas.map(x => x.id === p.id ? { ...x, l: Math.round(Math.max(60, p.l + dx / z)), a: Math.round(Math.max(44, p.a + dy / z)) } : x) })
      else if (p) por({ ...atual.current, pecas: antes.pecas.map(x => junto!.has(x.id) ? { ...x, x: Math.round(x.x + dx / z), y: Math.round(x.y + dy / z), z: x.id === p.id ? topo : x.z } : x) })
      else { cam.current.x = c.x + dx; cam.current.y = c.y + dy; aplica() }
    }
    const up = (v: PointerEvent) => {
      dedos.current.delete(v.pointerId); dist.current = 0
      if (v.pointerId !== meu) return
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      if (mexeu) { if (p && antes !== atual.current) lembrar(antes); return }
      if (v.type === 'pointercancel' || alvo.closest('button, input, a')) return
      if (liga && id && id !== liga) { const nova: Seta = [liga, id]; if (!atual.current.setas.some(s => s[0] === liga && s[1] === id)) { lembrar(); por({ ...atual.current, setas: [...atual.current.setas, nova] }) } setLiga(null); setSel(null); return }
      if (id && sel === id && p && ESCREVE.includes(p.tipo)) return escrever(id)
      setSel(id); setEdit(null); setLiga(null)
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const escrever = (id: string) => { lembrar(); setSel(id); setEdit(id) }
  const noCanvas = (x: number, y: number) => { const r = caixa.current!.getBoundingClientRect(), c = cam.current; return { x: (x - r.left - c.x) / c.z, y: (y - r.top - c.y) / c.z } }

  useEffect(() => {
    const livre = (e: Event) => !(e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable], [role=dialog]') && !document.querySelector('dialog[open], .nm-p')
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && edit) { setEdit(null); return }
      if (!livre(e)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); desfazer() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); apagar(sel) }
      else if (e.key === 'Escape') { setSel(null); setLiga(null) }
      else if (e.key === 'Enter' && sel && ESCREVE.includes(atual.current.pecas.find(p => p.id === sel)?.tipo ?? 'imagem') && !(e.target as HTMLElement).closest('button, a')) { e.preventDefault(); escrever(sel) }
    }
    const cola = (e: ClipboardEvent) => { if (!livre(e)) return; const fs = [...(e.clipboardData?.files ?? [])]; if (fs.length) { e.preventDefault(); void imagens(fs) } else if (colar(e.clipboardData?.getData('text') ?? '')) e.preventDefault() }
    window.addEventListener('keydown', tecla); window.addEventListener('paste', cola)
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('paste', cola) }
  })

  const s = q.pecas.find(p => p.id === sel), porId = useMemo(() => new Map(q.pecas.map(p => [p.id, p])), [q.pecas]), ordem = useMemo(() => [...q.pecas].sort((a, b) => a.z - b.z), [q.pecas])
  const comum = { lugares: d.lugares, audios: d.audios, mudar, sair: useCallback(() => setEdit(null), []), avisar }
  const peca = (p: Peca) => <UmaPeca key={p.id} p={p} sel={sel === p.id} ed={edit === p.id} {...comum} />
  return (
    <div className="mr-mural" ref={caixa} onPointerDown={baixou} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const o = noCanvas(e.clientX, e.clientY); if (e.dataTransfer.files.length) void imagens([...e.dataTransfer.files], o); else colar(e.dataTransfer.getData('text'), o) }}>
      <div className="mr-mundo" ref={mundo}>
        {ordem.filter(p => p.tipo === 'secao').map(peca)}
        <svg aria-hidden>{q.setas.map(([a, b]) => { const A = porId.get(a), B = porId.get(b); if (!A || !B) return null; const l = linhaDaSeta(A, B); return <g key={a + b}><path d={`M${l.x1} ${l.y1}L${l.x2} ${l.y2}`} /><path className="p" d="M0 0L-13 -7L-13 7z" transform={`translate(${l.x2} ${l.y2}) rotate(${l.graus})`} /></g> })}</svg>
        {ordem.filter(p => p.tipo !== 'secao').map(peca)}
      </div>
      {!q.pecas.length && <div className="mr-nada"><h2 className="titulo">Mural vazio</h2><p>Jogue aqui imagens, notas, links e sons. Depois ligue tudo com setas.</p></div>}
      {geral && <div className="mr-onde"><select value={d.chave} aria-label="Escolher o mural" onChange={e => { const m = e.target.value; void gravar().then(() => router.push(`/estudio?aba=mural${m ? `&m=${m}` : ''}`)) }}>
        <option value="">Mural geral</option>
        {(['p', 'j', 'm'] as const).map(t => { const ls = d.lugares.filter(l => l.chave[0] === t); return ls.length > 0 && <optgroup key={t} label={{ p: 'Grupos', j: 'Projetos', m: 'Músicas' }[t]}>{ls.map(l => <option key={l.chave} value={l.chave}>{l.nome}</option>)}</optgroup> })}
      </select>{d.chave[0] === 'p' && <button className="nm-ic" onClick={() => setAbrir('grupo')} aria-label="Ajustar este grupo"><Ellipsis size={20} /></button>}</div>}
      <div className="mr-zoom">{erro && <button className="nm-bt" onClick={() => void gravar()}>Não salvou. Tentar</button>}
        <button className="nm-ic" onClick={desfazer} aria-label="Desfazer"><Undo2 size={19} /></button><button className="nm-ic" onClick={() => zoom(1 / 1.25)} aria-label="Diminuir"><Minus size={19} /></button><button className="nm-ic" onClick={() => zoom(1.25)} aria-label="Aumentar"><Plus size={19} /></button><button className="nm-ic" onClick={enquadra} aria-label="Ver tudo"><Maximize size={18} /></button></div>
      {s && !edit && <div className="mr-fer s" role="toolbar" aria-label="Esta peça">{liga ? <button className="on" onClick={() => setLiga(null)}><ArrowRight size={20} />Toque na outra peça</button> : <>
        {s.tipo === 'link' && s.url && <a href={s.url} target="_blank" rel="noreferrer"><ExternalLink size={20} />Abrir</a>}
        <button onClick={() => setLiga(s.id)}><ArrowRight size={20} />Ligar</button>
        {q.setas.some(x => x.includes(s.id)) && <button onClick={() => { lembrar(); por({ ...atual.current, setas: atual.current.setas.filter(x => !x.includes(s.id)) }) }}><Minus size={20} />Soltar setas</button>}
        {ESCREVE.includes(s.tipo) && <button onClick={() => escrever(s.id)}><PenLine size={20} />Escrever</button>}
        {(s.tipo === 'frase' || s.tipo === 'secao') && <button onClick={() => { lembrar(); mudar(s.id, { cor: CORES_NOTA[(CORES_NOTA.indexOf(s.cor ?? '') + 1) % CORES_NOTA.length] }) }}><Palette size={20} />Cor</button>}
        {s.tipo === 'cor' && <button onClick={() => setAbrir('cor')}><Palette size={20} />Cores</button>}
        {s.tipo === 'imagem' && s.paleta.length > 0 && <button onClick={() => nova('cor', { paleta: s.paleta }, { x: s.x + s.l / 2, y: s.y + s.a + 64 })}><Palette size={20} />Tirar cores</button>}
        <button onClick={() => duplicar(s)}><Copy size={20} />Duplicar</button><button onClick={() => setAbrir('mover')}><FolderInput size={20} />Mover para</button><button onClick={() => apagar(s.id)}><Trash2 size={20} />Apagar</button></>}</div>}
      {!edit && <div className="mr-fer" role="toolbar" aria-label="Pôr no mural">{FERRAMENTAS.map(([t, I, n]) => <button key={t} onClick={() => acrescentar(t)}><I size={21} />{n}</button>)}</div>}
      <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={e => { const fs = [...e.target.files ?? []]; e.target.value = ''; void imagens(fs) }} />
      {abrir === 'link' && <PainelLink fechar={() => setAbrir(null)} guardar={link} />}
      {abrir === 'cor' && <PainelCores inicial={s?.tipo === 'cor' ? s.paleta.length ? s.paleta : [s.cor ?? '#ff4fb0'] : null} fechar={() => setAbrir(null)} guardar={cs => { if (s?.tipo === 'cor') { lembrar(); mudar(s.id, { paleta: cs, cor: null }) } else nova('cor', { paleta: cs }); setAbrir(null) }} />}
      {abrir === 'emoji' && <Painel titulo="Emoji" fechar={() => setAbrir(null)}><div className="mr-emojis">{EMOJIS.map(x => <button key={x} onClick={() => { nova('emoji', { texto: x }); setAbrir(null) }}>{x}</button>)}</div>
        <input placeholder="Ou digite outro" aria-label="Outro emoji" maxLength={8} onChange={e => { const x = e.target.value.trim(); if (/\p{Extended_Pictographic}/u.test(x)) { nova('emoji', { texto: x }); setAbrir(null) } }} /></Painel>}
      {abrir === 'audio' && <Lista titulo="Áudio" vazio="Nenhuma gravação ainda. Grave uma ideia e ela aparece aqui." fechar={() => setAbrir(null)} itens={[...d.audios].sort((a, b) => Number(`m:${b.musica_id}` === d.chave) - Number(`m:${a.musica_id}` === d.chave)).map(a => ({ id: a.id, nome: a.titulo, detalhe: [a.musica_id && nomeDo(d.lugares, `m:${a.musica_id}`), tempo(a.duracao)].filter(Boolean).join(', ') }))} escolher={id => { nova('audio', { dados: { fita: id } }); setAbrir(null) }} />}
      {abrir === 'cartao' && <Lista titulo="Música ou projeto" vazio="Nenhuma música ainda." fechar={() => setAbrir(null)} itens={d.lugares.filter(l => l.chave[0] !== 'p' && l.chave !== d.chave).map(l => ({ id: l.chave, nome: l.nome, detalhe: l.chave[0] === 'j' ? 'Projeto' : '', cor: l.cor }))} escolher={c => { nova('cartao', { dados: c[0] === 'j' ? { projeto: c.slice(2) } : { musica: c.slice(2) } }); setAbrir(null) }} />}
      {abrir === 'mover' && s && <Lista titulo="Mover para" vazio="Crie uma música ou um projeto para mover esta peça." fechar={() => setAbrir(null)} itens={[...(d.chave ? [{ id: 'geral', nome: 'Mural geral', detalhe: '' }] : []), ...d.lugares.filter(l => l.chave !== d.chave).map(l => ({ id: l.chave, nome: l.nome, detalhe: { j: 'Projeto', m: '', p: 'Grupo' }[l.chave[0] as 'j'], cor: l.cor }))]} escolher={c => void mover(c === 'geral' ? '' : c)} />}
      {abrir === 'grupo' && <PainelGrupo nome={nomeDo(d.lugares, d.chave)} ocupado={ocupado} fechar={() => setAbrir(null)} salvar={n => rodar(() => editarParede(d.chave.slice(2), n), undefined, () => setAbrir(null))}
        apagar={() => confirm('Desfazer este grupo? As peças vão para o mural geral.') && void gravar().then(ok => ok && rodar(() => apagarParede(d.chave.slice(2)), 'As peças estão no mural geral.', () => router.push('/estudio?aba=mural')))} />}
    </div>
  )
}
const nomeDo = (ls: Lugar[], chave: string) => ls.find(l => l.chave === chave)?.nome ?? 'Mural geral'

type PropsPeca = { p: Peca; sel: boolean; ed: boolean; lugares: Lugar[]; audios: AudioMural[]; mudar: (id: string, m: Partial<Peca>) => void; sair: () => void; avisar: (m: string) => void }
const UmaPeca = memo(function UmaPeca(x: PropsPeca) {
  const { p, sel, ed } = x
  return <div className={`mr-pc ${p.tipo}${sel ? ' sel' : ''}${ed ? ' ed' : ''}`} data-pc={p.id} style={{ left: p.x, top: p.y, width: p.l, height: p.a, ...cor(p.cor ?? (p.tipo === 'secao' ? '#6aa5ff' : '#ffd23f')) }}>
    <Conteudo {...x} />{sel && !ed && <span className="mr-pux" />}</div>
})
function Conteudo({ p, ed, lugares, audios, mudar, sair, avisar }: PropsPeca) {
  const router = useRouter(), t = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (ed) { t.current?.focus({ preventScroll: true }); t.current?.setSelectionRange(1e6, 1e6) } }, [ed])
  if (p.tipo === 'frase' || p.tipo === 'texto') return <><textarea ref={t} value={p.texto ?? ''} readOnly={!ed} tabIndex={ed ? 0 : -1} aria-label={p.tipo === 'frase' ? 'Nota' : 'Texto'} placeholder={ed ? 'Escreva' : p.tipo === 'texto' ? 'Texto' : ''} maxLength={2000} onBlur={sair}
    onChange={e => { const f = e.target.scrollHeight + (p.autor ? 26 : 0); mudar(p.id, { texto: e.target.value, ...(f > p.a + 2 && { a: f }) }) }} />{p.autor && <small>{p.autor}</small>}</>
  if (p.tipo === 'secao') return ed ? <input className="mr-tit" autoFocus defaultValue={p.texto ?? ''} maxLength={120} aria-label="Nome da seção" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} onBlur={e => { mudar(p.id, { texto: e.target.value.trim() || 'Seção' }); sair() }} /> : <b>{p.texto}</b>
  if (p.tipo === 'emoji') return <span style={{ fontSize: Math.min(p.l, p.a) * .7 }}>{p.texto}</span>
  if (p.tipo === 'imagem') return <img src={fotoMundo(p.imagem!)} alt={p.texto ?? 'Imagem do mural'} draggable={false} loading="lazy" />
  if (p.tipo === 'cor') { const cs = p.paleta.length ? p.paleta : [p.cor ?? '#888888']; return <>{cs.map((c, i) => <i key={i} style={{ background: c, color: corClara(c) ? '#000' : '#fff' }}>{p.l / cs.length > 64 ? c : ''}</i>)}</> }
  if (p.tipo === 'lista') {
    const its = p.dados.itens ?? [], por = (itens: [string, boolean][]) => mudar(p.id, { dados: { ...p.dados, itens }, a: Math.max(p.a, 62 + itens.length * 34 + (ed ? 44 : 0)) })
    return ed ? <div className="mr-ed" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { mudar(p.id, { dados: { ...p.dados, itens: its.filter(i => i[0].trim()) } }); sair() } }}>
      <input className="mr-tit" defaultValue={p.texto ?? ''} aria-label="Título da lista" placeholder="Título" maxLength={120} onChange={e => mudar(p.id, { texto: e.target.value })} />
      {its.map((it, i) => <input key={i} value={it[0]} autoFocus={i === its.length - 1} aria-label={`Item ${i + 1}`} placeholder="Item" maxLength={200} onChange={e => por(its.map((y, j) => j === i ? [e.target.value, y[1]] : y))}
        onKeyDown={e => { if (e.key === 'Enter' && it[0].trim()) { e.preventDefault(); por([...its, ['', false]]) } else if (e.key === 'Backspace' && !it[0] && its.length > 1) { e.preventDefault(); por(its.filter((_, j) => j !== i)) } }} />)}
      <button onMouseDown={e => e.preventDefault()} onClick={() => por([...its, ['', false]])}>Mais um item</button></div>
      : <><b>{p.texto}</b>{its.map((it, i) => <label key={i} onPointerUp={e => e.stopPropagation()}><input type="checkbox" checked={it[1]} onChange={() => por(its.map((y, j) => j === i ? [y[0], !y[1]] : y))} /><span>{it[0]}</span></label>)}</>
  }
  if (p.tipo === 'link') { const host = (() => { try { return new URL(p.url!).hostname.replace(/^www\./, '') } catch { return '' } })(); return <>{p.dados.capa && <img src={p.dados.capa} alt="" draggable={false} loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} />}<p><b>{p.titulo ?? host}</b>{p.texto && <span>{p.texto}</span>}<small>{host}</small></p></> }
  if (p.tipo === 'audio') { const a = audios.find(y => y.id === p.dados.fita); return a ? <Som a={a} avisar={avisar} /> : <span className="nm-sv">Este áudio foi apagado</span> }
  const chave = p.dados.projeto ? `j:${p.dados.projeto}` : `m:${p.dados.musica}`, l = lugares.find(y => y.chave === chave)
  return l ? <><span className="mr-capa" style={{ background: l.cor ?? '#888' }}><Disc3 size={26} /></span><button onClick={() => router.push(chave[0] === 'j' ? `/estudio/projeto/${p.dados.projeto}` : `/estudio/musica/${p.dados.musica}`)}><b>{l.nome}</b><small>{chave[0] === 'j' ? 'Projeto' : 'Música'}</small></button></> : <span className="nm-sv">Não existe mais</span>
}
function Som({ a, avisar }: { a: AudioMural; avisar: (m: string) => void }) {
  const [pedido, setPedido] = useState(false), [on, setOn] = useState(false), src = useFonte(pedido ? a : null), el = useRef<HTMLAudioElement>(null)
  useEffect(() => { if (src) void el.current?.play().catch(() => null); else if (src === null && pedido) { avisar('Este áudio ainda está no aparelho onde foi gravado.'); setPedido(false) } }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>{src && <audio ref={el} src={src} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} onError={() => avisar('Não deu para tocar este áudio aqui.')} />}
    <button className="nm-play peq" aria-label={`${on ? 'Pausar' : 'Tocar'} ${a.titulo}`} onClick={() => { if (!pedido) setPedido(true); else if (el.current?.paused) void el.current.play(); else el.current?.pause() }}>{on ? <Pause size={18} /> : <Play size={18} />}</button>
    <span className="mr-som"><b>{a.titulo}</b><small className="nm-num">{tempo(a.duracao)}</small></span></>
}

function PainelLink({ fechar, guardar }: { fechar: () => void; guardar: (u: string) => Promise<boolean> }) {
  const [u, setU] = useState(''), [indo, setIndo] = useState(false)
  return <Painel titulo="Link" fechar={fechar}><form style={{ display: 'grid', gap: 12 }} onSubmit={async e => { e.preventDefault(); setIndo(true); if (await guardar(/^https?:/i.test(u.trim()) ? u.trim() : `https://${u.trim()}`)) fechar(); else setIndo(false) }}>
    <input value={u} onChange={e => setU(e.target.value)} placeholder="Vídeo, música, foto, qualquer página" aria-label="Link" inputMode="url" autoFocus required /><button className="nm-bt cheio" disabled={indo || !u.trim()}>{indo ? 'Lendo a página' : 'Pôr no mural'}</button></form></Painel>
}
function PainelCores({ inicial, fechar, guardar }: { inicial: string[] | null; fechar: () => void; guardar: (cs: string[]) => void }) {
  const [cs, setCs] = useState(inicial ?? ['#0b1030', '#6aa5ff', '#f2c14e'])
  return <Painel titulo="Cores" fechar={fechar}><div className="mr-cores">{cs.map((c, i) => <span key={i}><input type="color" value={c} aria-label={`Cor ${i + 1}`} onChange={e => setCs(cs.map((x, j) => j === i ? e.target.value : x))} /><b>{c}</b>{cs.length > 1 && <button className="nm-ic" onClick={() => setCs(cs.filter((_, j) => j !== i))} aria-label={`Tirar a cor ${i + 1}`}><Trash2 size={17} /></button>}</span>)}</div>
    {cs.length < 5 && <button className="nm-bt" onClick={() => setCs([...cs, '#ff4fb0'])}><Plus size={17} />Mais uma cor</button>}<button className="nm-bt cheio" onClick={() => guardar(cs)}>{inicial ? 'Salvar' : 'Pôr no mural'}</button></Painel>
}
function PainelGrupo({ nome, ocupado, fechar, salvar, apagar }: { nome: string; ocupado: boolean; fechar: () => void; salvar: (n: string) => void; apagar: () => void }) {
  const [n, setN] = useState(nome)
  return <Painel titulo="Grupo" fechar={fechar}><form style={{ display: 'grid', gap: 12 }} onSubmit={e => { e.preventDefault(); salvar(n) }}><input value={n} onChange={e => setN(e.target.value)} aria-label="Nome do grupo" maxLength={60} required /><button className="nm-bt cheio" disabled={ocupado || !n.trim()}>Salvar</button></form>
    <button className="nm-op nm-perigo" disabled={ocupado} onClick={apagar}>Desfazer o grupo</button></Painel>
}
export function Lista({ titulo, itens, vazio, escolher, fechar }: { titulo: string; itens: { id: string; nome: string; detalhe?: string; cor?: string | null }[]; vazio: string; escolher: (id: string) => void; fechar: () => void }) {
  const [b, setB] = useState(''), norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), vistos = itens.filter(i => norm(i.nome).includes(norm(b.trim())))
  return <Painel titulo={titulo} fechar={fechar}>{itens.length > 8 && <input type="search" value={b} onChange={e => setB(e.target.value)} placeholder="Procurar" aria-label="Procurar" />}
    {!itens.length && <p>{vazio}</p>}{itens.length > 0 && !vistos.length && <p className="nm-sv">Nada com esse nome.</p>}
    <div>{vistos.slice(0, 200).map(i => <button key={i.id} className="nm-op" onClick={() => escolher(i.id)}>{i.cor && <i className="mr-ponto" style={{ background: i.cor }} />}{i.nome}{i.detalhe && <small>{i.detalhe}</small>}</button>)}</div></Painel>
}
