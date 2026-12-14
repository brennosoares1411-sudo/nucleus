'use client'
// Entrada no estoque: nota fiscal (QR, texto colado, foto), foto de prateleira e modo inventário. Tudo termina na mesma revisão.
import { useEffect, useRef, useState, useTransition } from 'react'
import { Camera, ClipboardPaste, QrCode, ScanLine, Trash2, X } from 'lucide-react'
import jsQR from 'jsqr'
import { COMUNS, TIPOS_ESTOQUE, VALIDADE_RAPIDA, normalizar, somarValidade, validadeSugerida, type Lugar, type TipoEstoque } from '@/lib/casa'
import { guardarEntrada, lerPrateleira, notaPorFoto, notaPorQr, notaPorTexto, type Entrada } from './acoes-entrada'
import './entrada.css'

type Comum = { hoje: string; avisar: (t: string) => void; fechar: () => void }
const LUGARES: Record<Lugar, string> = { geladeira: 'Geladeira', congelador: 'Congelador', armario: 'Armário' }
const estilo = { '--cor': 'var(--casa)' } as React.CSSProperties
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Foto para o Gemini ler: maior que a do mural (letra pequena de cupom), em JPEG. */
async function fotoParaLer(arquivo: Blob, max = 1600) {
  const bmp = await createImageBitmap(arquivo)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', .82)
}
async function qrDaFoto(arquivo: Blob) {
  const bmp = await createImageBitmap(arquivo)
  for (const max of [1400, 900, 2200]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bmp, 0, 0, c.width, c.height)
    const r = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
    if (r?.data) return r.data
  }
  return null
}

function Topo({ titulo, fechar, voltar }: { titulo: string; fechar: () => void; voltar?: () => void }) {
  return <div className="dlg-topo">{voltar ? <button type="button" className="mu-volta" onClick={voltar}>← {titulo}</button> : <span className="tipo-rotulo">{titulo}</span>}
    <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
}

// ---------- Nota fiscal ----------
type Modo = 'qr' | 'texto' | 'foto'
export function DialogoNota(p: Comum) {
  const [modo, setModo] = useState<Modo>('qr')
  const [itens, setItens] = useState<Entrada[] | null>(null)
  const [lendo, iniciar] = useTransition()
  const [txt, setTxt] = useState('')
  const ler = (f: () => Promise<{ erro?: string; itens?: Entrada[] }>) => iniciar(async () => { const r = await f(); if (r.erro) p.avisar(r.erro); else if (r.itens) setItens(r.itens) })

  if (itens) return <Revisao {...p} titulo="Itens da nota" itens={itens} voltar={() => setItens(null)} tirarDaLista />
  return (
    <div className="item-form en" style={estilo}>
      <Topo titulo="Nota fiscal" fechar={p.fechar} />
      <div className="segmentos casa-seg">
        <button type="button" aria-pressed={modo === 'qr'} onClick={() => setModo('qr')}><QrCode size={15} />QR code</button>
        <button type="button" aria-pressed={modo === 'texto'} onClick={() => setModo('texto')}><ClipboardPaste size={15} />Colar texto</button>
        <button type="button" aria-pressed={modo === 'foto'} onClick={() => setModo('foto')}><Camera size={15} />Foto da nota</button>
      </div>
      {lendo ? <p className="en-lendo"><ScanLine size={18} />Lendo a nota e limpando os nomes…</p> : <>
        {modo === 'qr' && <LerQr avisar={p.avisar} achou={c => ler(() => notaPorQr(c))} />}
        {modo === 'texto' && <>
          <p className="dica">Abra o QR da nota no navegador, toque em &quot;Selecionar tudo&quot;, copie e cole aqui. Só os produtos e as quantidades são lidos.</p>
          <textarea className="en-texto" rows={8} value={txt} onChange={e => setTxt(e.target.value)} placeholder="LEITE UHT INT 1L (Código: …) Qtde.:2 UN: UN …" />
          <div className="dlg-rodape"><button type="button" className="botao" disabled={!txt.trim()} onClick={() => ler(() => notaPorTexto(txt))}>Ler itens</button></div>
        </>}
        {modo === 'foto' && <>
          <p className="dica">Cupom esticado, com luz. Se for comprido, tire até 4 fotos em ordem. O Gemini lê só produtos e quantidades (preços e dados da loja são ignorados).</p>
          <label className="botao en-arquivo"><Camera size={17} />Tirar ou escolher fotos
            <input type="file" accept="image/*" multiple onChange={async e => {
              const fs = [...e.target.files ?? []].slice(0, 4); e.target.value = ''
              if (!fs.length) return
              try { const fotos = await Promise.all(fs.map(f => fotoParaLer(f))); ler(() => notaPorFoto(fotos)) } catch { p.avisar('A foto não abriu.') }
            }} /></label>
        </>}
      </>}
    </div>
  )
}

/** Câmera ao vivo procurando o QR; se a câmera não abrir, foto do QR. */
function LerQr({ avisar, achou }: { avisar: (t: string) => void; achou: (conteudo: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [estado, setEstado] = useState<'abrindo' | 'vendo' | 'sem'>('abrindo')
  useEffect(() => {
    let fluxo: MediaStream | null = null, laco = 0, fim = false
    const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true })!
    const olhar = () => {
      if (fim) return
      const v = video.current
      if (v && v.readyState >= 2 && v.videoWidth) {
        const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k)
        ctx.drawImage(v, 0, 0, c.width, c.height)
        const r = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' })
        if (r?.data) { fim = true; fluxo?.getTracks().forEach(t => t.stop()); achou(r.data); return }
      }
      laco = requestAnimationFrame(olhar)
    }
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(s => {
      if (fim) { s.getTracks().forEach(t => t.stop()); return }
      fluxo = s
      if (video.current) { video.current.srcObject = s; video.current.play().catch(() => null) }
      setEstado('vendo'); laco = requestAnimationFrame(olhar)
    }).catch(() => setEstado('sem')) ?? setEstado('sem')
    return () => { fim = true; cancelAnimationFrame(laco); fluxo?.getTracks().forEach(t => t.stop()) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return <>
    {estado !== 'sem' && <div className="en-camera"><video ref={video} playsInline muted /><span className="en-mira" />{estado === 'abrindo' && <p>Abrindo a câmera…</p>}</div>}
    <p className="dica">{estado === 'sem' ? 'A câmera não abriu aqui. Tire uma foto do QR code:' : 'Aponte para o QR code no pé da nota. O Nucleus abre a nota no site da Fazenda e lê os itens.'}</p>
    <label className="botao secundario en-arquivo"><Camera size={17} />Foto do QR code
      <input type="file" accept="image/*" onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (!f) return
        const c = await qrDaFoto(f).catch(() => null)
        if (c) achou(c); else avisar('Não achei o QR na foto. Chegue mais perto, com luz.')
      }} /></label>
  </>
}

// ---------- Revisão (nota, prateleira e inventário terminam aqui) ----------
export function Revisao({ itens: iniciais, titulo, hoje, avisar, fechar, voltar, tirarDaLista: tirarInicial = false }: Comum & { itens: Entrada[]; titulo: string; voltar?: () => void; tirarDaLista?: boolean }) {
  const [itens, setItens] = useState(iniciais)
  const [tirar, setTirar] = useState(tirarInicial)
  const [ocupado, iniciar] = useTransition()
  const mudar = (k: number, m: Partial<Entrada>) => setItens(l => l.map((x, i) => {
    if (i !== k) return x
    const n = { ...x, ...m }
    // Trocar tipo ou lugar refaz a validade presumida (comida); o que não é comida não vence.
    if (m.tipo || m.lugar) n.validade = n.tipo === 'comida' ? validadeSugerida(n.nome, n.lugar, hoje) : null
    return n
  }))
  const salvar = () => iniciar(async () => {
    const r = await guardarEntrada(itens, tirar)
    if (r.erro) return avisar(r.erro)
    avisar(`${r.guardados} ${r.guardados === 1 ? 'item guardado' : 'itens guardados'}${r.daLista ? ` · ${r.daLista} saíram da lista` : ''}`); fechar()
  })
  const comida = itens.filter(i => i.tipo === 'comida').length
  return (
    <div className="item-form en" style={estilo}>
      <Topo titulo={titulo} fechar={fechar} voltar={voltar} />
      <p className="dica">{itens.length} {itens.length === 1 ? 'item' : 'itens'} · {comida} de comida, {itens.length - comida} de limpeza e casa. Corrija o que precisar: o Nucleus lembra os nomes da nota para a próxima.</p>
      <div className="guardar">{itens.map((it, k) => (
        <div key={k} className="g-item en-item">
          <span className="en-nome">
            <input value={it.nome} onChange={e => mudar(k, { nome: e.target.value })} aria-label="Nome" />
            {it.bruto && <small>{it.lembrado ? 'lembrado · ' : 'na nota: '}{it.bruto}</small>}
          </span>
          <span className="g-qtd"><input type="number" min={0} step="any" value={it.quantidade} onChange={e => mudar(k, { quantidade: Number(e.target.value) })} aria-label="Quantidade" />
            <input value={it.unidade} onChange={e => mudar(k, { unidade: e.target.value })} aria-label="Unidade" />
            <button type="button" className="btn-icone" onClick={() => setItens(l => l.filter((_, i) => i !== k))} aria-label={`Tirar ${it.nome}`}><Trash2 size={16} /></button></span>
          <span className="en-segs">
          <span className="segmentos mini">{(Object.keys(TIPOS_ESTOQUE) as TipoEstoque[]).map(t => (
            <button type="button" key={t} aria-pressed={it.tipo === t} onClick={() => mudar(k, { tipo: t })}>{TIPOS_ESTOQUE[t]}</button>))}</span>
          {it.tipo === 'comida' && <span className="segmentos mini">{(Object.keys(LUGARES) as Lugar[]).map(l => (
              <button type="button" key={l} aria-pressed={it.lugar === l} onClick={() => mudar(k, { lugar: l })}>{LUGARES[l]}</button>))}</span>}
          </span>
          {it.tipo === 'comida' && <Validade valor={it.validade} hoje={hoje} mudar={v => mudar(k, { validade: v })} />}
        </div>))}</div>
      <div className="dlg-rodape en-rodape">
        <label className="en-tirar"><input type="checkbox" checked={tirar} onChange={e => setTirar(e.target.checked)} />Tirar da lista do mercado o que bater</label>
        <button type="button" className="botao" disabled={ocupado || !itens.length} onClick={salvar}>{ocupado ? 'Guardando…' : `Guardar ${itens.length}`}</button>
      </div>
    </div>
  )
}

/** Data presumida + toques para somar. */
export function Validade({ valor, hoje, mudar }: { valor: string | null; hoje: string; mudar: (v: string | null) => void }) {
  return <span className="en-val">
    <label className="val-in">Vence<input type="date" value={valor ?? ''} onChange={e => mudar(e.target.value || null)} /></label>
    {VALIDADE_RAPIDA.map(([r, n]) => <button type="button" key={r} className="en-mais" onClick={() => mudar(somarValidade(valor, hoje, n))}>{r}</button>)}
    {valor && <small className="dica">{dm(valor)}</small>}
  </span>
}

// ---------- Foto de prateleira ----------
const ONDE: [Lugar | 'limpeza', string][] = [['geladeira', 'Geladeira'], ['congelador', 'Congelador'], ['armario', 'Armário'], ['limpeza', 'Limpeza e higiene']]
export function DialogoPrateleira(p: Comum) {
  const [onde, setOnde] = useState<Lugar | 'limpeza'>('geladeira')
  const [itens, setItens] = useState<Entrada[] | null>(null)
  const [lendo, iniciar] = useTransition()
  if (itens) return <Revisao {...p} titulo={`Na foto (${ONDE.find(o => o[0] === onde)![1]})`} itens={itens} voltar={() => setItens(null)} />
  return (
    <div className="item-form en" style={estilo}>
      <Topo titulo="Foto da prateleira" fechar={p.fechar} />
      <p className="dica">Para começar o estoque: escolha o lugar e fotografe as prateleiras (até 4 fotos). O Gemini lista o que dá para ver; você confere antes de guardar.</p>
      <div className="segmentos casa-seg">{ONDE.map(([l, n]) => <button type="button" key={l} aria-pressed={onde === l} onClick={() => setOnde(l)}>{n}</button>)}</div>
      {lendo ? <p className="en-lendo"><ScanLine size={18} />Olhando as prateleiras…</p>
        : <label className="botao en-arquivo"><Camera size={17} />Tirar ou escolher fotos
          <input type="file" accept="image/*" multiple onChange={async e => {
            const fs = [...e.target.files ?? []].slice(0, 4); e.target.value = ''
            if (!fs.length) return
            try {
              const fotos = await Promise.all(fs.map(f => fotoParaLer(f, 1280)))
              iniciar(async () => { const r = await lerPrateleira(fotos, onde); if (r.erro) p.avisar(r.erro); else if (r.itens) setItens(r.itens) })
            } catch { p.avisar('A foto não abriu.') }
          }} /></label>}
    </div>
  )
}

// ---------- Modo inventário ----------
type Secao = Lugar | 'limpeza' | 'higiene'
const SECOES: [Secao, string][] = [['geladeira', 'Geladeira'], ['congelador', 'Congelador'], ['armario', 'Armário'], ['limpeza', 'Limpeza'], ['higiene', 'Higiene']]
export function DialogoInventario(p: Comum & { jaTem: string[] }) {
  const [secao, setSecao] = useState<Secao>('geladeira')
  const [marcados, setMarcados] = useState<Map<string, Secao>>(new Map())
  const [extras, setExtras] = useState<Record<Secao, string[]>>({ geladeira: [], congelador: [], armario: [], limpeza: [], higiene: [] })
  const [outro, setOutro] = useState('')
  const [rever, setRever] = useState<Entrada[] | null>(null)
  const ja = new Set(p.jaTem.map(normalizar))
  const alternar = (nome: string) => setMarcados(m => { const n = new Map(m); if (n.has(nome)) n.delete(nome); else n.set(nome, secao); return n })
  const lista = [...COMUNS[secao], ...extras[secao]]
  const pronto = () => setRever([...marcados].map(([nome, s]) => {
    const tipo: TipoEstoque = s === 'limpeza' || s === 'higiene' ? s : 'comida'
    const lugar: Lugar = tipo === 'comida' ? s as Lugar : 'armario'
    return { bruto: null, nome, quantidade: 1, unidade: 'un', tipo, lugar, validade: tipo === 'comida' ? validadeSugerida(nome, lugar, p.hoje) : null }
  }))
  if (rever) return <Revisao {...p} titulo="Inventário" itens={rever} voltar={() => setRever(null)} />
  return (
    <div className="item-form en" style={estilo}>
      <Topo titulo="Inventário" fechar={p.fechar} />
      <p className="dica">Abra cada lugar e toque no que tem. Na próxima tela dá para acertar quantidades e validades.</p>
      <div className="segmentos casa-seg en-secoes">{SECOES.map(([s, n]) => {
        const qtd = [...marcados.values()].filter(x => x === s).length
        return <button type="button" key={s} aria-pressed={secao === s} onClick={() => setSecao(s)}>{n}{qtd > 0 && <span className="badge">{qtd}</span>}</button>
      })}</div>
      <div className="en-comuns">{lista.map(nome => {
        const tem = ja.has(normalizar(nome))
        return <button type="button" key={nome} className="pote" aria-pressed={marcados.has(nome)} disabled={tem} onClick={() => alternar(nome)}>{nome}{tem && <small>já tem</small>}</button>
      })}</div>
      <form className="en-outro" onSubmit={e => { e.preventDefault(); const n = outro.trim(); if (!n) return
        setExtras(x => ({ ...x, [secao]: [...x[secao], n[0].toUpperCase() + n.slice(1)] })); setMarcados(m => new Map(m).set(n[0].toUpperCase() + n.slice(1), secao)); setOutro('') }}>
        <input placeholder="Outro item aqui" value={outro} onChange={e => setOutro(e.target.value)} aria-label="Outro item" /><button className="botao secundario" disabled={!outro.trim()}>Pôr</button>
      </form>
      <div className="dlg-rodape"><button type="button" className="botao" disabled={!marcados.size} onClick={pronto}>Conferir {marcados.size}</button></div>
    </div>
  )
}

