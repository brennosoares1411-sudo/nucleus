'use client'
// M82 Mural: paredes livres (e "Sem parede"). Imagem, frase, cor e link.
// PC: cortiça (arrastar, girar, mudar o tamanho; as posições ficam salvas). iPhone: mosaico.
// Paleta de 5 cores tirada da imagem no aparelho: tocar copia; botão direito fixa como cor. Ctrl V cola. Sem IA.
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, Link2, Palette, Plus, Quote, Settings2, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { corClara, dentro, lerColado, paleta, PAREDE, tamanhoAlvo } from '@/lib/mural'
import { apagarItemMural, apagarParede, editarItemMural, editarParede, moverItem, novaParede, novoItemMural, type NovoItemMural } from './acoes'
import '../estudio/estudio.css'
import './mural.css'

export type Parede = { id: string; nome: string; ordem: number; musica_id: string | null; projeto_id: string | null }
export type ItemMural = { id: string; parede_id: string | null; tipo: 'imagem' | 'frase' | 'cor' | 'link'; texto: string | null; autor: string | null; cor: string | null; url: string | null
  titulo: string | null; imagem: string | null; paleta: string[]; x: number; y: number; giro: number; largura: number; z: number; origem: string | null }
type Props = { pronto: boolean; paredes: Parede[]; itens: ItemMural[]; musicas: { id: string; titulo: string }[]; projetos: { id: string; nome: string }[]; inicial: string | null }

/** Imagem → WebP (JPEG se o aparelho não gera WebP) de até 1600 px, e a paleta. */
async function prepararImagem(f: Blob) {
  const bmp = await createImageBitmap(f)
  const t = tamanhoAlvo(bmp.width, bmp.height)
  const c = document.createElement('canvas'); c.width = t.w; c.height = t.h
  const ctx = c.getContext('2d')!; ctx.drawImage(bmp, 0, 0, t.w, t.h)
  let url = c.toDataURL('image/webp', .85)
  if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', .85)
  const p = document.createElement('canvas'); p.width = 64; p.height = Math.max(1, Math.round(64 * t.h / t.w))
  const pc = p.getContext('2d')!; pc.drawImage(bmp, 0, 0, p.width, p.height)
  return { imagem: url, paleta: paleta(pc.getImageData(0, 0, p.width, p.height).data) }
}

export function TelaMural(p: Props) {
  const { rodar, avisar, ocupado } = useRodar()
  const router = useRouter()
  const [aqui, setAqui] = useState<string>(p.inicial && (p.inicial === 'sem' || p.paredes.some(x => x.id === p.inicial)) ? p.inicial : p.paredes[0]?.id ?? 'sem')
  const [itens, setItens] = useState(p.itens)
  useEffect(() => setItens(p.itens), [p.itens])
  const [pc, setPc] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setPc(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const [dlg, setDlg] = useState<null | 'frase' | 'link' | 'cor' | 'parede' | 'nova'>(null)
  const [sel, setSel] = useState<string | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  const parede = p.paredes.find(x => x.id === aqui) ?? null
  const paredeId = aqui === 'sem' ? null : aqui
  const visiveis = itens.filter(i => (i.parede_id ?? 'sem') === aqui)

  const criar = (d: NovoItemMural, msg = 'No mural.') => rodar(() => novoItemMural({ ...d, parede_id: paredeId }), msg, () => { setDlg(null); router.refresh() })
  const imagens = async (fs: File[]) => {
    for (const f of fs.filter(x => x.type.startsWith('image/'))) {
      try { const r = await prepararImagem(f); criar({ tipo: 'imagem', ...r }) } catch { avisar('Não deu para abrir essa imagem aqui.') }
    }
  }
  // Ctrl V: imagem, link, cor (#a1b2c3) ou frase.
  useEffect(() => {
    const f = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]') || !p.pronto) return
      const fs = [...(e.clipboardData?.files ?? [])]
      if (fs.length) { e.preventDefault(); void imagens(fs); return }
      const c = lerColado(e.clipboardData?.getData('text') ?? '')
      if (!c) return
      e.preventDefault()
      criar(c.tipo === 'link' ? { tipo: 'link', url: c.url } : c.tipo === 'cor' ? { tipo: 'cor', cor: c.cor } : { tipo: 'frase', texto: c.texto })
    }
    window.addEventListener('paste', f); return () => window.removeEventListener('paste', f)
  })

  const salvarPosicao = (i: ItemMural) => {
    const z = Math.max(0, ...itens.map(x => x.z)) + 1
    setItens(l => l.map(x => x.id === i.id ? { ...i, z } : x))
    rodar(() => moverItem(i.id, { x: i.x, y: i.y, largura: i.largura, giro: i.giro, z }))
  }
  const fixarCor = (cor: string) => criar({ tipo: 'cor', cor }, `${cor} no mural.`)
  const copiar = (cor: string) => navigator.clipboard.writeText(cor).then(() => avisar(`${cor} copiada.`), () => avisar(cor))

  if (!p.pronto) return <main className="est mu-main" data-faixa="estudio"><h1 className="titulo">Mural</h1><div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0045_mural.sql</code> no Supabase.</div></main>

  return (
    <main className="est mu-main" data-faixa="estudio" onClick={e => { if (e.target === e.currentTarget) setSel(null) }}>
      <div className="fi-cab">
        <h1 className="titulo">Mural</h1>
        <div className="est-bts">
          <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={e => { void imagens([...(e.target.files ?? [])]); e.target.value = '' }} />
          <button className="botao secundario" onClick={() => arquivo.current?.click()}><ImagePlus size={16} /> Imagem</button>
          <button className="botao secundario" onClick={() => setDlg('frase')}><Quote size={16} /> Frase</button>
          <button className="botao secundario" onClick={() => setDlg('link')}><Link2 size={16} /> Link</button>
          <button className="botao secundario" onClick={() => setDlg('cor')}><Palette size={16} /> Cor</button>
        </div>
      </div>
      <div className="mu-paredes" role="tablist" aria-label="Paredes">
        {p.paredes.map(x => <button key={x.id} role="tab" aria-selected={aqui === x.id} onClick={() => { setAqui(x.id); setSel(null) }}>{x.nome}</button>)}
        <button role="tab" aria-selected={aqui === 'sem'} onClick={() => { setAqui('sem'); setSel(null) }}>Sem parede</button>
        <button className="mu-mais" onClick={() => setDlg('nova')} aria-label="Nova parede"><Plus size={15} /></button>
        {parede && <button className="mu-mais" onClick={() => setDlg('parede')} aria-label={`Ajustar a parede ${parede.nome}`}><Settings2 size={15} /></button>}
      </div>
      {parede && (parede.musica_id || parede.projeto_id) && <p className="est-dica">Ligada a {[p.musicas.find(m => m.id === parede.musica_id)?.titulo, p.projetos.find(m => m.id === parede.projeto_id)?.nome].filter(Boolean).join(' e ')}.</p>}

      {!visiveis.length && <div className="est-vazio"><b>Parede vazia</b>Cole (Ctrl V) uma imagem, um link, uma cor ou uma frase, ou use os botões acima. Do iPhone, o Atalho &quot;Salvar no mural&quot; manda para &quot;Sem parede&quot;.</div>}
      {visiveis.length > 0 && (pc
        ? <div className="mu-cortica-rolo"><div className="mu-cortica" style={{ width: PAREDE.w, height: PAREDE.h }} onPointerDown={e => { if (e.target === e.currentTarget) setSel(null) }}>
          {visiveis.map(i => <NaCortica key={i.id} i={i} sel={sel === i.id} escolher={() => setSel(i.id)} mudar={n => setItens(l => l.map(x => x.id === i.id ? n : x))} soltar={salvarPosicao}>
            <Cartao i={i} copiar={copiar} fixar={fixarCor} /></NaCortica>)}
        </div></div>
        : <div className="mu-mosaico">{visiveis.map(i => <div key={i.id} className={`mu-tile${sel === i.id ? ' sel' : ''}`} onClick={() => setSel(sel === i.id ? null : i.id)}><Cartao i={i} copiar={copiar} fixar={fixarCor} /></div>)}</div>)}

      {sel && (() => { const i = itens.find(x => x.id === sel); return i && (
        <div className="mu-barra" role="toolbar" aria-label="Item escolhido">
          <select className="fi-sel" value={i.parede_id ?? ''} aria-label="Mover para a parede" onChange={e => rodar(() => editarItemMural(i.id, { parede_id: e.target.value || null }), 'Movido.', () => { setSel(null); router.refresh() })}>
            <option value="">Sem parede</option>{p.paredes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
          <button className="botao secundario" disabled={ocupado} onClick={() => confirm('Tirar do mural?') && rodar(() => apagarItemMural(i.id), 'Tirado.', () => { setSel(null); router.refresh() })}><Trash2 size={15} /> Tirar</button>
        </div>) })()}

      {(dlg === 'frase' || dlg === 'link' || dlg === 'cor') && <DialogoItem tipo={dlg} fechar={() => setDlg(null)} criar={criar} ocupado={ocupado} />}
      {dlg === 'nova' && <DialogoParede fechar={() => setDlg(null)} salvar={nome => rodar(async () => { const r = await novaParede(nome); if (r.id) setAqui(r.id); return r }, 'Parede criada.', () => { setDlg(null); router.refresh() })} />}
      {dlg === 'parede' && parede && <DialogoParede parede={parede} musicas={p.musicas} projetos={p.projetos} fechar={() => setDlg(null)}
        salvar={(nome, musica_id, projeto_id) => rodar(() => editarParede(parede.id, { nome, musica_id, projeto_id }), 'Parede salva.', () => { setDlg(null); router.refresh() })}
        apagar={() => confirm(`Apagar a parede "${parede.nome}"? Os itens vão para "Sem parede".`) && rodar(() => apagarParede(parede.id), 'Parede apagada.', () => { setDlg(null); setAqui('sem'); router.refresh() })} />}
    </main>
  )
}

function Cartao({ i, copiar, fixar }: { i: ItemMural; copiar: (c: string) => void; fixar: (c: string) => void }) {
  if (i.tipo === 'imagem') return (
    <figure className="mu-img">
      {i.imagem && <img src={`/api/foto-mundo?c=${encodeURIComponent(i.imagem)}`} alt={i.texto ?? ''} draggable={false} />}
      {i.paleta.length > 0 && <div className="mu-paleta">{i.paleta.map(c => <button key={c} style={{ background: c }} title={`${c} · toque copia, botão direito fixa como cor`} aria-label={`Copiar ${c}`}
        onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); copiar(c) }} onContextMenu={e => { e.preventDefault(); fixar(c) }} />)}</div>}
      {i.texto && <figcaption>{i.texto}</figcaption>}
    </figure>
  )
  if (i.tipo === 'cor') return <div className="mu-cor" style={{ background: i.cor ?? '#000', color: corClara(i.cor ?? '#000000') ? '#111' : '#fff' }}><b>{i.cor}</b></div>
  if (i.tipo === 'link') { let host = ''; try { host = new URL(i.url ?? '').hostname.replace(/^www\./, '') } catch { /* sem host */ }
    return <a className="mu-link" href={i.url ?? '#'} target="_blank" rel="noreferrer" draggable={false} onClick={e => e.stopPropagation()}><b>{i.titulo ?? host}</b><small>{host}</small>{i.texto && <p>{i.texto}</p>}</a> }
  return <blockquote className="mu-frase"><p>{i.texto}</p>{(i.autor || i.origem) && <cite>{i.autor ?? ''}{i.origem ? ` · de ${i.origem === 'livros' ? 'Livros' : i.origem === 'filmes' ? 'Filmes' : 'Atalho'}` : ''}</cite>}</blockquote>
}

/** Um item na cortiça: arrastar pelo corpo, girar pela bolinha de cima, tamanho pela de baixo. */
function NaCortica({ i, sel, escolher, mudar, soltar, children }: { i: ItemMural; sel: boolean; escolher: () => void; mudar: (n: ItemMural) => void; soltar: (n: ItemMural) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const atual = useRef(i); atual.current = i
  const pegar = (modo: 'mover' | 'girar' | 'tamanho') => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation(); escolher()
    const ini = { px: e.clientX, py: e.clientY, ...i }, el = ref.current!
    const caixa = el.getBoundingClientRect(), cx = caixa.left + caixa.width / 2, cy = caixa.top + caixa.height / 2
    let mexeu = false
    const mover = (ev: PointerEvent) => {
      const dx = ev.clientX - ini.px, dy = ev.clientY - ini.py
      if (Math.abs(dx) + Math.abs(dy) > 3) mexeu = true
      const n = modo === 'mover' ? { ...ini, ...dentro({ ...ini, x: ini.x + dx, y: ini.y + dy }) }
        : modo === 'tamanho' ? { ...ini, ...dentro({ ...ini, largura: ini.largura + dx }) }
          : { ...ini, ...dentro({ ...ini, giro: Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90 }) }
      mudar({ ...atual.current, x: n.x, y: n.y, largura: n.largura, giro: n.giro })
    }
    const fim = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fim); if (mexeu || modo !== 'mover') soltar(atual.current) }
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fim)
  }
  return (
    <div ref={ref} className={`mu-item${sel ? ' sel' : ''}`} style={{ left: i.x, top: i.y, width: i.largura, zIndex: i.z, transform: `rotate(${i.giro}deg)` }} onPointerDown={pegar('mover')}>
      {children}
      {sel && <><span className="mu-giro" onPointerDown={pegar('girar')} title="Girar" /><span className="mu-tam" onPointerDown={pegar('tamanho')} title="Tamanho" /></>}
    </div>
  )
}

function DialogoItem({ tipo, fechar, criar, ocupado }: { tipo: 'frase' | 'link' | 'cor'; fechar: () => void; criar: (d: NovoItemMural) => void; ocupado: boolean }) {
  const [d, setD] = useState({ texto: '', autor: '', url: '', cor: '#ff4fb0' })
  return (
    <Dialogo titulo={tipo === 'frase' ? 'Frase' : tipo === 'link' ? 'Link' : 'Cor'} fechar={fechar}>
      <form className="est-form" onSubmit={e => { e.preventDefault(); criar(tipo === 'frase' ? { tipo, texto: d.texto, autor: d.autor } : tipo === 'link' ? { tipo, url: d.url, texto: d.texto } : { tipo, cor: d.cor }) }}>
        {tipo === 'frase' && <><Campo nome="Frase"><textarea value={d.texto} onChange={e => setD({ ...d, texto: e.target.value })} rows={4} maxLength={2000} autoFocus required /></Campo>
          <Campo nome="De quem (opcional)"><input value={d.autor} onChange={e => setD({ ...d, autor: e.target.value })} maxLength={120} /></Campo></>}
        {tipo === 'link' && <><Campo nome="Link"><input value={d.url} onChange={e => setD({ ...d, url: e.target.value })} inputMode="url" placeholder="https://…" autoFocus required /></Campo>
          <Campo nome="Nota (opcional)"><input value={d.texto} onChange={e => setD({ ...d, texto: e.target.value })} maxLength={2000} /></Campo></>}
        {tipo === 'cor' && <Campo nome="Cor"><input type="color" value={d.cor} onChange={e => setD({ ...d, cor: e.target.value })} /></Campo>}
        <div className="est-bts"><button className="botao" disabled={ocupado}>Pôr no mural</button></div>
      </form>
    </Dialogo>
  )
}

function DialogoParede({ parede, musicas = [], projetos = [], fechar, salvar, apagar }: { parede?: Parede; musicas?: { id: string; titulo: string }[]; projetos?: { id: string; nome: string }[]
  fechar: () => void; salvar: (nome: string, musica: string | null, projeto: string | null) => void; apagar?: () => void }) {
  const [d, setD] = useState({ nome: parede?.nome ?? '', musica: parede?.musica_id ?? '', projeto: parede?.projeto_id ?? '' })
  return (
    <Dialogo titulo={parede ? 'Parede' : 'Nova parede'} fechar={fechar}>
      <form className="est-form" onSubmit={e => { e.preventDefault(); salvar(d.nome, d.musica || null, d.projeto || null) }}>
        <Campo nome="Nome"><input value={d.nome} onChange={e => setD({ ...d, nome: e.target.value })} maxLength={60} autoFocus required placeholder="Ex.: clima do disco" /></Campo>
        {parede && <><Campo nome="Ligada à música"><select value={d.musica} onChange={e => setD({ ...d, musica: e.target.value })}><option value="">nenhuma</option>{musicas.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}</select></Campo>
          <Campo nome="Ligada ao projeto"><select value={d.projeto} onChange={e => setD({ ...d, projeto: e.target.value })}><option value="">nenhum</option>{projetos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></Campo></>}
        <div className="est-bts"><button className="botao">Salvar</button>{apagar && <button type="button" className="botao secundario" onClick={apagar}><Trash2 size={15} /> Apagar</button>}</div>
      </form>
    </Dialogo>
  )
}
