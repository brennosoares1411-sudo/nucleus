'use client'
// Diálogos do Guarda-roupa: enviar fotos (também no "+"), revisar com o Gemini, ver/editar peça, registrar o look do dia.
import { useEffect, useRef, useState, useTransition } from 'react'
import { Recortar, type Recorte } from './recorte'
import { tirarFundo } from './motor'
import { useRouter } from 'next/navigation'
import { Camera, ClipboardPaste, ImagePlus, Inbox, Sparkles, Star, Trash2, X } from 'lucide-react'
import { CATEGORIAS, ESTACOES, OCASIOES, TIPOS, categoriaDoTipo, usosPorPeca, type Tipo } from '@/lib/guarda-roupa'
import { fotoUrl, type PecaLinha, type Usado } from '@/lib/guarda-roupa-dados'
import type { Palpite } from '@/lib/guarda-roupa-ia'
import { apagarPecas, apagarUso, enviarFoto, palpitar, registrarUso, salvarPecas, trocarFoto, type DadosPeca } from './acoes'

type Comum = { avisar: (t: string) => void; fechar: () => void }
const estilo = { '--cor': 'var(--casa)' } as React.CSSProperties
export const Foto = ({ p, className }: { p: { id: string; foto: string; nome?: string }; className?: string }) =>
  <img className={className ?? 'gr-foto'} src={fotoUrl(p)} alt={p.nome ?? ''} loading="lazy" draggable={false} />

/**
 * Prepara a foto no aparelho: no máximo 600 px, mantendo a transparência (WebP onde o navegador sabe gravar; senão PNG).
 * Foto comum (JPEG da câmera, sem transparência) vira JPEG, bem menor.
 * ponytail: uma imagem só (sem miniatura separada); 600 px basta para a tela. Se o armário ficar lento com centenas de peças, gerar miniatura de 200 px.
 */
export async function prepararFoto(arquivo: Blob): Promise<string> {
  const bmp = await createImageBitmap(arquivo)
  const k = Math.min(1, 600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const webp = c.toDataURL('image/webp', .86)
  if (webp.startsWith('data:image/webp')) return webp
  return arquivo.type === 'image/jpeg' ? c.toDataURL('image/jpeg', .85) : c.toDataURL('image/png')
}

/** Escolher arquivos, tirar foto ou colar um recorte. Cada foto vira um rascunho; depois, revisar. */
export function EnviarFotos({ avisar, fechar, segmentos, rascunhos }: Comum & { segmentos?: React.ReactNode; rascunhos: number }) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(0)
  const [enviadas, setEnviadas] = useState(0)
  const enviar = async (arquivos: Blob[]) => {
    const imgs = arquivos.filter(a => a.type.startsWith('image/'))
    if (!imgs.length) return avisar('Não achei imagem para colar. Copie o recorte nas Fotos e cole de novo.')
    setEnviando(imgs.length)
    let n = 0
    for (const a of imgs) {
      try { const r = await enviarFoto(await prepararFoto(a)); if (r.erro) avisar(r.erro); else n++ } catch { avisar('Uma foto não abriu.') }
      setEnviando(x => x - 1)
    }
    setEnviadas(x => x + n)
    router.refresh()
  }
  useEffect(() => {
    const colar = (e: ClipboardEvent) => { const fs = [...e.clipboardData?.files ?? []]; if (fs.length) { e.preventDefault(); enviar(fs) } }
    addEventListener('paste', colar)
    return () => removeEventListener('paste', colar)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const colarBotao = async () => {
    try {
      const itens = await navigator.clipboard.read()
      const blobs = await Promise.all(itens.flatMap(i => i.types.filter(t => t.startsWith('image/')).map(t => i.getType(t))))
      enviar(blobs)
    } catch { avisar('Toque e segure no quadro tracejado › Colar') }
  }
  const total = rascunhos + enviadas
  return (
    <div className="item-form" style={estilo}>
      <div className="dlg-topo">{segmentos ?? <span className="tipo-rotulo">Adicionar peças</span>}
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="gr-fontes">
        <label><ImagePlus /><b>Escolher fotos</b><small>Várias de uma vez. Com fundo ou já recortadas.</small>
          <input type="file" accept="image/*" multiple hidden onChange={e => { enviar([...e.target.files ?? []]); e.target.value = '' }} /></label>
        <label><Camera /><b>Tirar foto</b><small>De preferência num fundo liso.</small>
          <input type="file" accept="image/*" capture="environment" hidden onChange={e => { enviar([...e.target.files ?? []]); e.target.value = '' }} /></label>
        <button type="button" onClick={colarBotao}><ClipboardPaste /><b>Colar recorte</b><small>Nas Fotos, segure a roupa › Copiar. Volte e cole (Ctrl V no PC).</small></button>
      </div>
      <div className="gr-colar" contentEditable suppressContentEditableWarning onInput={e => { (e.target as HTMLElement).textContent = '' }} aria-label="Colar aqui">
        {enviando ? `Enviando ${enviando}…` : 'Toque e segure aqui › Colar'}</div>
      <p className="suave gr-dica">Do iPhone, em lote e já sem fundo: Atalho <b>Peças no Nucleus</b> (Compartilhar nas Fotos).</p>
      <div className="dlg-rodape">
        {total > 0 && <span className="suave" style={{ marginRight: 'auto' }}><Inbox size={15} /> {total} para revisar</span>}
        <button type="button" className="botao secundario" onClick={fechar}>Depois</button>
        <button type="button" className="botao" disabled={!total || enviando > 0} onClick={() => { fechar(); router.push(`/guarda-roupa?revisar=${Date.now()}`) }}>Revisar</button>
      </div>
    </div>
  )
}

type Ficha = DadosPeca & { foto: string; duvida: string | null }
const fichaDe = (p: PecaLinha): Ficha => ({ id: p.id, foto: p.foto, nome: p.rascunho ? '' : p.nome, tipo: p.tipo, cor: p.cor, cor_nome: p.cor_nome, estacoes: p.estacoes, ocasioes: p.ocasioes,
  tamanho: p.tamanho, material: p.material, compra: p.compra, compartimento: p.compartimento, favorita: p.favorita, duvida: null })

function Chips({ opcoes, valor, mudar }: { opcoes: readonly string[]; valor: string[]; mudar: (v: string[]) => void }) {
  return <div className="gr-chips">{opcoes.map(o => <button type="button" key={o} aria-pressed={valor.includes(o)}
    onClick={() => mudar(valor.includes(o) ? valor.filter(x => x !== o) : [...valor, o])}>{o}</button>)}</div>
}

/** Campos de uma peça. Estação e ocasião só aparecem na revisão (a sugestão do dia usa as duas). */
function CamposPeca({ f, set, completo }: { f: Ficha; set: (m: Partial<Ficha>) => void; completo?: boolean }) {
  return <>
    <input className="gr-nome" value={f.nome} placeholder={f.tipo ? TIPOS[f.tipo] : 'Nome'} onChange={e => set({ nome: e.target.value })} aria-label="Nome" />
    <div className="gr-linha">
      <select value={f.tipo ?? ''} onChange={e => set({ tipo: e.target.value as Tipo, compartimento: null })} aria-label="Tipo" className={f.tipo ? '' : 'falta'}>
        <option value="" disabled>Tipo (obrigatório)</option>
        {(Object.keys(CATEGORIAS) as (keyof typeof CATEGORIAS)[]).map(c => <optgroup key={c} label={CATEGORIAS[c]}>
          {(Object.keys(TIPOS) as Tipo[]).filter(t => categoriaDoTipo(t) === c).map(t => <option key={t} value={t}>{TIPOS[t]}</option>)}</optgroup>)}
      </select>
      <label className="gr-cor"><input type="color" value={f.cor ?? '#888888'} onChange={e => set({ cor: e.target.value })} aria-label="Cor" />
        <input value={f.cor_nome ?? ''} placeholder="cor" onChange={e => set({ cor_nome: e.target.value })} aria-label="Nome da cor" /></label>
    </div>
    {completo && <><Chips opcoes={ESTACOES} valor={f.estacoes} mudar={v => set({ estacoes: v })} />
      <Chips opcoes={OCASIOES} valor={f.ocasioes} mudar={v => set({ ocasioes: v })} /></>}
  </>
}

/** Revisão das fotos que chegaram: o Gemini sugere; nada é salvo antes do "Salvar". */
export function Revisar({ rascunhos, avisar, fechar }: Comum & { rascunhos: PecaLinha[] }) {
  const router = useRouter()
  const [fichas, setFichas] = useState<Ficha[]>(() => rascunhos.map(fichaDe))
  const [lendo, setLendo] = useState(false)
  const [cortes, setCortes] = useState<Record<string, Recorte | null>>({})
  const [ocupado, iniciar] = useTransition()
  const pedido = useRef(false)
  const aplicar = (ps: Record<string, Palpite>) => setFichas(fs => fs.map(f => {
    const p = ps[f.id]; if (!p) return f
    const tipo = f.tipo ?? p.tipo
    return { ...f, tipo, nome: f.nome || p.nome || '', cor: f.cor ?? p.cor, cor_nome: f.cor_nome ?? p.cor_nome, estacoes: f.estacoes.length ? f.estacoes : p.estacoes,
      ocasioes: f.ocasioes.length ? f.ocasioes : p.ocasioes, material: f.material ?? p.material, duvida: p.duvida }
  }))
  const lerTudo = () => { setLendo(true); palpitar(fichas.map(f => f.id)).then(r => { if (r.erro) avisar(r.erro); else if (r.palpites) aplicar(r.palpites) }).finally(() => setLendo(false)) }
  useEffect(() => { if (!pedido.current && fichas.length) { pedido.current = true; lerTudo() } }) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (id: string, m: Partial<Ficha>) => setFichas(fs => fs.map(f => f.id === id ? { ...f, ...m } : f))
  const tirar = (id: string) => iniciar(async () => { const r = await apagarPecas([id]); if (r.erro) return avisar(r.erro); setFichas(fs => fs.filter(f => f.id !== id)); router.refresh() })
  const salvar = () => {
    const falta = fichas.find(f => !f.tipo); if (falta) return avisar('Falta o tipo de uma peça (marcada em âmbar).')
    iniciar(async () => {
      for (const f of fichas) { const url = cortes[f.id]?.url; if (url) { const r = await trocarFoto(f.id, url); if (r.erro) return avisar(r.erro); setCortes(c => ({ ...c, [f.id]: null })) } }
      const r = await salvarPecas(fichas); if (r.erro) return avisar(r.erro); avisar(`${fichas.length} ${fichas.length > 1 ? 'peças' : 'peça'} no armário`); fechar(); router.refresh() })
  }
  return (
    <div className="item-form" style={estilo}>
      <div className="dlg-topo"><span className="tipo-rotulo">Revisar {fichas.length} {fichas.length === 1 ? 'peça' : 'peças'}</span>
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      {lendo && <p className="gr-lendo"><Sparkles size={16} />O Gemini está olhando as fotos…</p>}
      <div className="gr-lote">{fichas.map(f => (
        <div key={f.id} className={`gr-ficha${!f.tipo || f.duvida ? ' duvida' : ''}`}>
          <div className="gr-ficha-foto"><Recortar src={fotoUrl(f)} mudou={r => setCortes(c => ({ ...c, [f.id]: r }))} /><button type="button" onClick={() => tirar(f.id)} disabled={ocupado} aria-label="Apagar esta foto"><Trash2 size={14} /></button></div>
          <div className="gr-ficha-campos"><CamposPeca f={f} set={m => set(f.id, m)} completo />{f.duvida && <small className="gr-duvida">Confira: {f.duvida}</small>}</div>
        </div>))}
        {!fichas.length && <p className="livre">Nada para revisar.</p>}</div>
      <div className="dlg-rodape">
        <button type="button" className="botao secundario" disabled={lendo} onClick={lerTudo}><Sparkles size={16} />Sugerir de novo</button>
        <button type="button" className="botao" disabled={ocupado || !fichas.length} onClick={salvar}>{ocupado ? 'Salvando…' : `Salvar ${fichas.length}`}</button>
      </div>
    </div>
  )
}

/** Ficha da peça: foto, nome, tipo, cor, quantas vezes usou e a última vez. */
export function DialogoPeca({ peca, usados, hoje, avisar, fechar, montarCom }: Comum & { peca: PecaLinha; usados: Usado[]; hoje: string; montarCom: () => void }) {
  const router = useRouter()
  const [f, setF] = useState<Ficha>(() => fichaDe(peca))
  const [corte, setCorte] = useState<Recorte | null>(null)
  const [ocupado, iniciar] = useTransition()
  const u = usosPorPeca(usados).get(peca.id)
  const dias = u ? Math.round((Date.parse(hoje) - Date.parse(u.ultimo)) / 864e5) : null
  const rodar = (acao: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await acao().catch(() => ({ erro: 'Sem conexão.' })); if (r.erro) return avisar(r.erro); avisar(msg); fechar(); router.refresh() })
  const novaFoto = async (a: File) => { const cru = await prepararFoto(a), r = await tirarFundo(cru).catch(() => null); if (r?.nota) avisar(r.nota); return trocarFoto(peca.id, r?.url ?? cru) }
  const salvar = async () => { if (corte?.url) { const r = await trocarFoto(peca.id, corte.url); if (r.erro) return r } return salvarPecas([f]) }
  return (
    <div className="item-form" style={estilo}>
      <div className="dlg-topo"><span className="tipo-rotulo">{TIPOS[peca.tipo] ?? 'Peça'}</span>
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="gr-peca">
        <div className="gr-peca-foto"><Recortar src={fotoUrl(peca)} mudou={setCorte} />
          <button type="button" className={`gr-fav${f.favorita ? ' on' : ''}`} onClick={() => setF({ ...f, favorita: !f.favorita })} aria-label="Favorita"><Star size={18} /></button>
          <label className="botao secundario gr-trocar"><Camera size={15} />Trocar foto<input type="file" accept="image/*" hidden
            onChange={e => { const a = e.target.files?.[0]; if (a) rodar(() => novaFoto(a), 'Foto trocada') }} /></label></div>
        <div className="gr-peca-campos"><CamposPeca f={f} set={m => setF(x => ({ ...x, ...m }))} />
          <div className="gr-placar-p"><div><b className="titulo">{u?.n ?? 0}</b><span>{u?.n === 1 ? 'vez usada' : 'vezes usada'}</span></div>
            <div><b className="titulo">{dias ?? '—'}</b><span>{dias == null ? 'nunca usada' : dias === 1 ? 'dia desde a última' : 'dias desde a última'}</span></div></div></div>
      </div>
      <div className="dlg-rodape">
        <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm('Apagar esta peça?') && rodar(() => apagarPecas([peca.id]), 'Peça apagada')}><Trash2 size={16} />Apagar</button>
        <button type="button" className="botao secundario" onClick={() => { fechar(); montarCom() }}>Montar look</button>
        <button type="button" className="botao" disabled={ocupado} onClick={() => rodar(salvar, 'Peça salva')}>Salvar</button>
      </div>
    </div>
  )
}

/** Registrar o look de um dia (data, lugar em texto, ocasião). Um por dia: registrar de novo troca. */
export function DialogoUsei({ inicial, usoId, vestir, pecas, avisar, fechar }: Comum & { usoId?: string; vestir?: () => void; inicial: { data: string; look_id: string | null; pecas: string[]; lugar: string | null; ocasiao: string | null }; pecas: PecaLinha[] }) {
  const router = useRouter()
  const [u, setU] = useState(inicial)
  const [ocupado, iniciar] = useTransition()
  const ps = u.pecas.map(id => pecas.find(p => p.id === id)).filter(Boolean) as PecaLinha[]
  return (
    <form className="item-form" style={estilo} onSubmit={e => { e.preventDefault(); iniciar(async () => {
      const r = await registrarUso(u); if (r.erro) return avisar(r.erro); avisar('Look registrado'); fechar(); router.refresh() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Usei</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="gr-usei">{ps.map(p => <Foto key={p.id} p={p} />)}</div>
      <div className="campos">
        <label className="campo"><span className="rot">Dia</span><span className="val"><input type="date" value={u.data} onChange={e => setU({ ...u, data: e.target.value })} /></span></label>
        <label className="campo"><span className="rot">Lugar</span><span className="val"><input value={u.lugar ?? ''} placeholder="Clínicas, casa, bar…" onChange={e => setU({ ...u, lugar: e.target.value })} /></span></label>
      </div>
      <div className="gr-chips" style={{ marginTop: 12 }}>{OCASIOES.map(o => <button type="button" key={o} aria-pressed={u.ocasiao === o} onClick={() => setU({ ...u, ocasiao: o })}>{o}</button>)}</div>
      <p className="suave gr-dica">Conta um uso de cada peça e aparece no calendário (e no Diário, quando ele chegar).</p>
      <div className="dlg-rodape">{usoId
        ? <><button type="button" className="botao secundario" disabled={ocupado} onClick={() => iniciar(async () => { const r = await apagarUso(usoId); if (r.erro) return avisar(r.erro); avisar('Tirado do dia'); fechar(); router.refresh() })}>Tirar do dia</button>
          <button type="button" className="botao secundario" onClick={() => { fechar(); vestir?.() }}>Vestir de novo</button></>
        : <button type="button" className="botao secundario" onClick={fechar}>Cancelar</button>}<button className="botao" disabled={ocupado}>{usoId ? 'Salvar' : 'Registrar'}</button></div>
    </form>
  )
}
