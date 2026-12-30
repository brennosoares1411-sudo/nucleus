'use client'
// Estudos · leitor de PDF dentro da aula (E4). Vem do leitor do app Trilhas: página como imagem, camada de texto invisível
// por cima (para selecionar e copiar) e os grifos em 4 cores, em fração da página (valem em qualquer zoom e tela).
// O pdf.js só carrega no aparelho, quando o leitor abre.
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Highlighter, MessageSquare, MousePointer2, SquareDashed, Trash2, X, ZoomIn, ZoomOut, ExternalLink, Sparkles } from 'lucide-react'
import { CORES, dentro, juntar, type Cor, type Grifo, type Ret } from '@/lib/estudos-grifos'

type Pdfjs = typeof import('pdfjs-dist')
type Doc = import('pdfjs-dist').PDFDocumentProxy
type Ferramenta = 'seta' | 'marca' | 'area'
type Balao = { tipo: 'sel'; rects: Ret[]; texto: string } | { tipo: 'grifo'; id: string; focar?: boolean } | null
export type ControlePdf = { irPara: (n: number) => void }
const NOME_COR: Record<Cor, string> = { amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', rosa: 'Rosa' }

let carregando: Promise<Pdfjs> | null = null
/** pdf.js e o worker dele, uma vez só. */
function pdfjs() {
  carregando ??= import('pdfjs-dist').then(m => {
    m.GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' })
    return m
  })
  return carregando
}

export function LeitorPdf({ url, titulo, inicial, grifos, controle, aoPagina, aoCriar, aoMudar, aoApagar, aoExplicar, aoGuardarNota, abrirFora }: {
  url: string; titulo: string; inicial: number; grifos: Grifo[]; controle?: { current: ControlePdf | null }
  aoPagina: (n: number) => void; aoCriar: (g: Pick<Grifo, 'pagina' | 'cor' | 'rects' | 'texto' | 'comentario'>) => string
  aoMudar: (id: string, d: Partial<Pick<Grifo, 'cor' | 'comentario'>>) => void; aoApagar: (id: string) => void
  aoExplicar: (g: Grifo) => Promise<{ erro?: string; texto?: string }>; aoGuardarNota: (t: string) => Promise<boolean>
  abrirFora?: string | null
}) {
  const [lib, setLib] = useState<Pdfjs | null>(null)
  const [doc, setDoc] = useState<Doc | null>(null)
  const [pagina, setPagina] = useState(Math.max(1, inicial))
  const [zoom, setZoom] = useState(1)
  const [erro, setErro] = useState<string | null>(null)
  const [largura, setLargura] = useState(0)
  const [ferr, setFerr] = useState<Ferramenta>('seta')
  const [cor, setCor] = useState<Cor>('amarelo')
  const [balao, setBalao] = useState<Balao>(null)
  const [arrasto, setArrasto] = useState<Ret | null>(null)
  // Explicação do Gemini dentro do balão do grifo (rascunho: só vira nota se guardar).
  const [versao, setVersao] = useState(0) // "Pôr no comentário" troca o texto do campo
  const [ia, setIa] = useState<{ id: string; texto: string | null; erro?: string } | null>(null)
  const explicar = async (g: Grifo) => {
    setIa({ id: g.id, texto: null })
    const r = await aoExplicar(g).catch(e => ({ erro: (e as Error).message, texto: undefined }))
    setIa(x => x?.id === g.id ? { id: g.id, texto: r.texto ?? null, erro: r.texto ? undefined : r.erro ?? 'O Gemini não respondeu.' } : x)
  }
  const tela = useRef<HTMLCanvasElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  const camada = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let vivo = true
    let tarefa: ReturnType<Pdfjs['getDocument']> | undefined
    pdfjs().then(m => {
      if (!vivo) return
      setLib(m)
      tarefa = m.getDocument({ url })
      tarefa.promise.then(d => { if (vivo) { setDoc(d); setPagina(n => Math.min(Math.max(1, n), d.numPages)) } },
        () => vivo && setErro('Não consegui abrir este PDF aqui.'))
    }, () => vivo && setErro('O leitor de PDF não carregou. Confira a internet.'))
    return () => { vivo = false; tarefa?.destroy() }
  }, [url])

  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const o = new ResizeObserver(() => setLargura(el.clientWidth))
    o.observe(el)
    setLargura(el.clientWidth)
    return () => o.disconnect()
  }, [])

  useEffect(() => {
    if (!lib || !doc || !largura || !tela.current) return
    let cancelado = false
    let tarefa: ReturnType<Awaited<ReturnType<Doc['getPage']>>['render']> | undefined
    let texto: InstanceType<Pdfjs['TextLayer']> | undefined
    doc.getPage(pagina).then(pg => {
      if (cancelado || !tela.current || !camada.current || !folha.current) return
      const base = pg.getViewport({ scale: 1 })
      const escala = ((largura - 2) / base.width) * zoom
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const vp = pg.getViewport({ scale: escala * dpr })
      const c = tela.current
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height)
      c.style.width = `${vp.width / dpr}px`; c.style.height = `${vp.height / dpr}px`
      tarefa = pg.render({ canvasContext: c.getContext('2d')!, viewport: vp, canvas: c })
      tarefa.promise.catch(() => {})
      // Camada de texto invisível por cima da imagem: é ela que deixa selecionar. PDF escaneado não tem texto (use "Área").
      folha.current.style.setProperty('--total-scale-factor', String(escala))
      camada.current.replaceChildren()
      texto = new lib.TextLayer({ textContentSource: pg.streamTextContent(), container: camada.current, viewport: pg.getViewport({ scale: escala }) })
      texto.render().catch(() => {})
    })
    return () => { cancelado = true; tarefa?.cancel(); texto?.cancel() }
  }, [lib, doc, pagina, largura, zoom])

  const daPagina = grifos.filter(g => g.pagina === pagina)
  const grifoAberto = balao?.tipo === 'grifo' ? grifos.find(g => g.id === balao.id) : undefined
  const iaAqui = ia && ia.id === grifoAberto?.id ? ia : null

  const ir = (n: number) => {
    const total = doc?.numPages ?? n
    const v = Math.min(Math.max(1, n), total)
    setPagina(v)
    setBalao(null)
    aoPagina(v)
  }
  const irRef = useRef(ir)
  irRef.current = ir
  useEffect(() => { if (controle) controle.current = { irPara: n => irRef.current(n) } }, [controle])

  // Setas e Page Up/Down trocam de página (fora de campos de texto e do balão).
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable], dialog, .es-pdf-balao')) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); irRef.current(pagRef.current + 1) }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); irRef.current(pagRef.current - 1) }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
  const pagRef = useRef(pagina)
  pagRef.current = pagina

  const criar = (rects: Ret[], texto: string, c: Cor, comentar = false) => {
    const id = aoCriar({ pagina, cor: c, rects, texto, comentario: '' })
    getSelection()?.removeAllRanges()
    setBalao(comentar ? { tipo: 'grifo', id, focar: true } : null)
  }
  const fracao = (cx: number, cy: number) => {
    const b = folha.current!.getBoundingClientRect()
    return [(cx - b.left) / b.width, (cy - b.top) / b.height]
  }
  const abrirNoPonto = (cx: number, cy: number) => {
    const [x, y] = fracao(cx, cy)
    const g = [...daPagina].reverse().find(x2 => dentro(x2, x, y))
    setBalao(g ? { tipo: 'grifo', id: g.id } : null)
  }
  /** A seleção atual dentro da página, em retângulos de fração. Nula se não houver. */
  const selecao = () => {
    const sel = getSelection()
    if (!sel || sel.isCollapsed || !camada.current?.contains(sel.anchorNode)) return null
    const b = folha.current!.getBoundingClientRect()
    const rects = juntar([...sel.getRangeAt(0).getClientRects()].filter(r => r.width > 1 && r.height > 1)
      .map(r => [(r.left - b.left) / b.width, (r.top - b.top) / b.height, r.width / b.width, r.height / b.height]))
    const texto = sel.toString().replace(/\s+/g, ' ').trim()
    return rects.length ? { rects, texto } : null
  }

  // Seta e marca-texto: ao soltar, a seleção vira balão (seta) ou grifo direto (marca-texto). Clique simples abre o grifo.
  const soltar = (e: React.MouseEvent) => {
    const s = selecao()
    if (s) { if (ferr === 'marca') criar(s.rects, s.texto, cor); else setBalao({ tipo: 'sel', ...s }); return }
    abrirNoPonto(e.clientX, e.clientY)
  }
  // No toque (iPhone), a seleção se ajusta pelas alças depois de soltar o dedo: o balão aparece quando ela para de mudar.
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return
    let t: ReturnType<typeof setTimeout> | undefined
    const mudou = () => { clearTimeout(t); t = setTimeout(() => { const s = selecao(); if (s) setBalao({ tipo: 'sel', ...s }) }, 500) }
    document.addEventListener('selectionchange', mudou)
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', mudou) }
  }, [])

  // Área: arrasta um retângulo; um toque sem arrastar abre o grifo que estiver ali.
  const inicio = useRef<number[] | null>(null)
  const baixar = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); inicio.current = fracao(e.clientX, e.clientY); setBalao(null) }
  const ret = (e: React.PointerEvent): Ret => {
    const [x0, y0] = inicio.current!, [x1, y1] = fracao(e.clientX, e.clientY)
    return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)]
  }
  const mover = (e: React.PointerEvent) => { if (inicio.current) setArrasto(ret(e)) }
  // Calcula no soltar (não lê o estado): um arraste rápido solta antes de a tela atualizar.
  const subir = (e: React.PointerEvent) => {
    if (!inicio.current) return
    const r = ret(e)
    inicio.current = null
    setArrasto(null)
    if (r[2] > 0.01 && r[3] > 0.005) criar([r], '', cor)
    else abrirNoPonto(e.clientX, e.clientY)
  }

  const ondeBalao = balao?.tipo === 'sel' ? balao.rects[balao.rects.length - 1] : grifoAberto?.rects[grifoAberto.rects.length - 1]
  const cores = (ativa: Cor | null, aoEscolher: (c: Cor) => void) => (
    <span className="es-pdf-cores" role="group" aria-label="Cor do grifo">
      {CORES.map(c => <button key={c} className={`es-pdf-cor g-${c}`} aria-pressed={ativa === c} aria-label={NOME_COR[c]} title={NOME_COR[c]} onClick={() => aoEscolher(c)} />)}
    </span>
  )

  if (erro) return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>{erro}</b><p>{abrirFora ? 'O site do PDF pode não deixar abrir dentro de outro app. Abra numa aba nova, ou envie o arquivo em Fontes e PDFs, no “…”.' : 'Tente de novo daqui a pouco.'}</p>
      {abrirFora && <a className="btn-t claro" href={abrirFora} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir em outra aba</a>}
    </div></div></div>
  )
  return (
    <div className="es-pdf">
      <div className="es-pdf-barra">
        <button className="btn-ic" onClick={() => ir(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior"><ChevronLeft size={20} /></button>
        <label className="es-pdf-pag">
          <span className="so-leitor">Página</span>
          <input type="number" min={1} max={doc?.numPages ?? 1} value={pagina} onChange={e => ir(Number(e.target.value) || 1)} />
          <span>de {doc?.numPages ?? '…'}</span>
        </label>
        <button className="btn-ic" onClick={() => ir(pagina + 1)} disabled={!doc || pagina >= doc.numPages} aria-label="Próxima página"><ChevronRight size={20} /></button>
        <span className="es-pdf-ferr" role="group" aria-label="Ferramenta">
          <button aria-pressed={ferr === 'seta'} onClick={() => setFerr('seta')} title="Selecionar texto (depois escolha a cor, comente ou copie)"><MousePointer2 size={16} /><span>Seta</span></button>
          <button aria-pressed={ferr === 'marca'} onClick={() => setFerr('marca')} title="Passe o mouse no texto e ele fica grifado"><Highlighter size={16} /><span>Marca-texto</span></button>
          <button aria-pressed={ferr === 'area'} onClick={() => setFerr('area')} title="Arraste um retângulo (bom para PDF escaneado e figuras)"><SquareDashed size={16} /><span>Área</span></button>
        </span>
        {ferr !== 'seta' && cores(cor, setCor)}
        <span className="sep" />
        <button className="btn-ic" onClick={() => setZoom(z => Math.max(0.6, +(z - 0.2).toFixed(1)))} aria-label="Diminuir"><ZoomOut size={18} /></button>
        <button className="btn-ic" onClick={() => setZoom(z => Math.min(2.4, +(z + 0.2).toFixed(1)))} aria-label="Aumentar"><ZoomIn size={18} /></button>
      </div>
      <div className="es-pdf-pagina" ref={caixa} aria-label={`${titulo}, página ${pagina}`}>
        {!doc && <div className="es-pdf-abrindo" role="status">Abrindo o PDF…</div>}
        <div className="es-pdf-folha" ref={folha} onMouseUp={ferr === 'area' ? undefined : soltar}>
          <canvas ref={tela} />
          <div className="es-pdf-grifos" aria-hidden>
            {daPagina.flatMap(g => g.rects.map(([x, y, w, h], i) => (
              <i key={g.id + i} className={`g-${g.cor}${g.comentario && i === 0 ? ' com' : ''}${g.id === grifoAberto?.id ? ' ativo' : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />
            )))}
            {arrasto && <i className={`g-${cor}`} style={{ left: `${arrasto[0] * 100}%`, top: `${arrasto[1] * 100}%`, width: `${arrasto[2] * 100}%`, height: `${arrasto[3] * 100}%` }} />}
          </div>
          <div className="textLayer" ref={camada} />
          {ferr === 'area' && <div className="es-pdf-captura" onPointerDown={baixar} onPointerMove={mover} onPointerUp={subir} />}
          {balao && ondeBalao && (
            <div className="es-pdf-balao" style={{ left: `${Math.min(ondeBalao[0], 0.5) * 100}%`, top: `${(ondeBalao[1] + ondeBalao[3]) * 100}%` }} onMouseUp={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
              {balao.tipo === 'sel' ? (
                <div className="lin">
                  {cores(null, c => criar(balao.rects, balao.texto, c))}
                  <button className="btn-t cont peq" onClick={() => criar(balao.rects, balao.texto, cor, true)}><MessageSquare size={14} />Comentar</button>
                  <button className="btn-t cont peq" onClick={() => { navigator.clipboard?.writeText(balao.texto); setBalao(null) }}><Copy size={14} />Copiar</button>
                </div>
              ) : grifoAberto && (
                <>
                  <div className="lin">
                    {cores(grifoAberto.cor, c => aoMudar(grifoAberto.id, { cor: c }))}
                    <button className="btn-t cont peq" disabled={Boolean(iaAqui && !iaAqui.texto && !iaAqui.erro)} onClick={() => explicar(grifoAberto)} title="Explicar com o Gemini"><Sparkles size={14} />Explicar</button>
                    <button className="btn-t cont peq" onClick={() => { aoApagar(grifoAberto.id); setBalao(null) }}><Trash2 size={14} />Apagar</button>
                    <button className="btn-ic" onClick={() => setBalao(null)} aria-label="Fechar"><X size={16} /></button>
                  </div>
                  <Comentario key={`${grifoAberto.id}:${versao}`} inicial={grifoAberto.comentario} focar={balao.focar} salvar={t => aoMudar(grifoAberto.id, { comentario: t })} />
                  {iaAqui && (
                    <div className="es-pdf-ia">
                      <span className="rot"><Sparkles size={13} />Gemini · rascunho</span>
                      {iaAqui.erro ? <p className="erro">{iaAqui.erro}</p> : iaAqui.texto ? <div className="es-texto">{iaAqui.texto}</div> : <p className="muted">Pensando…</p>}
                      {(iaAqui.texto || iaAqui.erro) && <div className="lin">
                        {iaAqui.texto && <button className="btn-t peq" onClick={async () => { if (await aoGuardarNota(iaAqui.texto!)) setIa(null) }}>Guardar como nota</button>}
                        {iaAqui.texto && !grifoAberto.comentario && <button className="btn-t cont peq" onClick={() => { aoMudar(grifoAberto.id, { comentario: iaAqui.texto!.slice(0, 5000) }); setVersao(v => v + 1); setIa(null) }}>Pôr no comentário</button>}
                        <button className="btn-t cont peq" onClick={() => setIa(null)}>Descartar</button>
                      </div>}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** O comentário do grifo guarda sozinho, um instante depois de parar de digitar (e ao sair do campo). */
function Comentario({ inicial, focar, salvar }: { inicial: string; focar?: boolean; salvar: (t: string) => void }) {
  const [t, setT] = useState(inicial)
  const ultimo = useRef(inicial)
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const atual = useRef(inicial)
  const gravar = (v: string) => { clearTimeout(espera.current); if (v !== ultimo.current) { ultimo.current = v; salvar(v) } }
  const gravarRef = useRef(gravar)
  gravarRef.current = gravar
  useEffect(() => () => gravarRef.current(atual.current), []) // fechou o balão no meio da digitação: guarda assim mesmo
  return <textarea autoFocus={focar} maxLength={5000} value={t} placeholder="Comentário sobre este trecho"
    onChange={e => { const v = e.target.value; setT(v); atual.current = v; clearTimeout(espera.current); espera.current = setTimeout(() => gravar(v), 900) }}
    onBlur={() => gravar(t)} />
}
