'use client'
// Documentos e Vencimentos: carteira (cartões que inclinam), fichário por categoria e vencimentos por faixa de cor. Sem senhas.
import { useRef, useState } from 'react'
import { Copy, ExternalLink, FileText, Paperclip, Share2 } from 'lucide-react'
import { AVISOS_PADRAO, CATEGORIAS, corDoCartao, diasPara, lerAvisos, linkDoArquivo, porVencimento, quando, urgencia, type Doc } from '@/lib/documentos'
import { Dialogo, dm, dma, useRodar } from '../mundo-comum'
import { useItens } from '../itens'
import '../cultura.css'
import './documentos.css'
import { anexarArquivo, apagarDocumento, colarLink, salvarDocumento, tirarArquivo, type DadosDoc } from './acoes'

type Aba = 'carteira' | 'fichario' | 'venc'
const CORES = ['#5b8cff', '#2dd2bf', '#34d27f', '#d38bff', '#ff6d4d', '#ffb51f']

/** Cartão que inclina com o dedo ou o mouse, com brilho que segue o ponteiro. */
function Tilt({ cor, children, aoAbrir, className = '' }: { cor: string; children: React.ReactNode; aoAbrir?: () => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const mexe = (e: React.PointerEvent) => {
    const el = ref.current!, r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    el.style.setProperty('--ry', `${(x - .5) * 22}deg`); el.style.setProperty('--rx', `${(.5 - y) * 22}deg`); el.style.setProperty('--gx', `${x * 100}%`); el.style.setProperty('--gy', `${y * 100}%`); el.classList.add('mexe')
  }
  const solta = () => { const el = ref.current!; el.classList.remove('mexe'); ;['--rx', '--ry'].forEach(p => el.style.setProperty(p, '0deg')) }
  return <div ref={ref} role={aoAbrir ? 'button' : undefined} tabIndex={aoAbrir ? 0 : undefined} className={`dc-tilt ${className}`} style={{ '--c': cor } as React.CSSProperties}
    onPointerMove={mexe} onPointerLeave={solta} onPointerUp={solta} onClick={aoAbrir} onKeyDown={e => e.key === 'Enter' && aoAbrir?.()}>{children}</div>
}

function useCopiar() {
  const { avisar } = useItens()
  return (t: string) => navigator.clipboard.writeText(t).then(() => avisar('Número copiado.'), () => avisar('Não consegui copiar.'))
}
const Pilula = ({ d, hoje }: { d: Doc; hoje: string }) => d.vence_em ? <span className={`dc-pil ${urgencia(d.vence_em, hoje)}`}>{quando(d.vence_em, hoje)}</span> : null

export function TelaDocumentos({ hoje, abrir, novo, abaInicial, docs, drive }: { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; docs: Doc[]; drive: boolean }) {
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState<string | null>(abrir)
  const [criando, setCriando] = useState(novo)
  const [cat, setCat] = useState('')
  const copiar = useCopiar()
  const categorias = [...new Set([...CATEGORIAS, ...docs.map(d => d.categoria)])]
  const doc = docs.find(d => d.id === aberto)
  const comVenc = porVencimento(docs)
  const proximos = comVenc.filter(d => diasPara(d.vence_em!, hoje) >= 0 && diasPara(d.vence_em!, hoje) <= 60).length
  const vencidos = comVenc.filter(d => diasPara(d.vence_em!, hoje) < 0).length
  const carteira = docs.filter(d => d.carteira)

  return (
    <main style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
      <div className="mu-cab">
        <h1 className="pagina titulo">Documentos<span>.</span></h1>
        <div className="segmentos">{([['carteira', 'Carteira'], ['fichario', 'Fichário'], ['venc', 'Vencimentos']] as const).map(([id, n]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</div>
        <button className="btn-hoje" onClick={() => setCriando(true)}>+ Documento</button>
      </div>
      <div className="cu-faixa">
        <div><h2 className="titulo">{aba === 'carteira' ? 'Carteira' : aba === 'fichario' ? 'Fichário' : 'Vencimentos'}</h2><p>{aba === 'carteira' ? 'identidade e cartões' : aba === 'fichario' ? 'tudo por categoria' : 'o que vence primeiro, no alto'}</p></div>
        <div className="numeros"><div><b>{docs.length}</b><span>documentos</span></div><div><b>{proximos}</b><span>vencem em 60 dias</span></div><div><b>{vencidos}</b><span>vencidos</span></div></div>
      </div>

      {!docs.length && <p className="livre">Nenhum documento. "+ Documento": só o nome é obrigatório; número, vencimento e arquivo vêm depois. Sem senhas aqui.</p>}

      {aba === 'carteira' && <>
        {docs.length > 0 && !carteira.length && <p className="livre">Marque "Mostrar na carteira" num documento (RG, CPF, CNH, cartões) para ele aparecer aqui como cartão.</p>}
        <div className="dc-cartoes">{carteira.map(d => (
          <Tilt key={d.id} cor={corDoCartao(d)} aoAbrir={() => setAberto(d.id)}>
            {d.vence_em && <span className="dc-venc"><Pilula d={d} hoje={hoje} /></span>}
            <div><small>{d.categoria}</small><h3>{d.nome}</h3></div>
            <div className="num"><span>{d.numero ?? 'sem número'}</span>{d.numero && <button className="dc-copiar" onClick={e => { e.stopPropagation(); void copiar(d.numero!) }}><Copy size={14} /> Copiar</button>}</div>
          </Tilt>))}</div>
      </>}

      {aba === 'fichario' && <div className="dc-fich">{categorias.filter(c => docs.some(d => d.categoria === c) || CATEGORIAS.includes(c)).map(c => (
        <div key={c} className="dc-pasta" data-n={c}>
          {!docs.some(d => d.categoria === c) && <p className="mu-suave" style={{ paddingBottom: 12 }}>Vazia.</p>}
          {docs.filter(d => d.categoria === c).map(d => <button key={d.id} className="mu-linha" onClick={() => setAberto(d.id)}><FileText size={18} /><span className="meio"><b>{d.nome}</b><small>{d.numero ?? (linkDoArquivo(d) ? 'arquivo no Drive' : 'só os dados')}</small></span><Pilula d={d} hoje={hoje} /></button>)}
        </div>))}</div>}

      {aba === 'venc' && <>
        <div className="mu-filtros">{['', ...categorias.filter(c => docs.some(d => d.categoria === c))].map(c => <button key={c} className="mu-filtro" aria-pressed={cat === c} onClick={() => setCat(c)}>{c || 'Tudo'}</button>)}</div>
        <div className="mu-bloco dc-lista">
          {!comVenc.length && <p className="livre">Nenhum documento com vencimento.</p>}
          {comVenc.filter(d => !cat || d.categoria === cat).map(d => <button key={d.id} className={`mu-linha ${urgencia(d.vence_em!, hoje)}`} onClick={() => setAberto(d.id)}>
            <span className="dc-dia">{Number(d.vence_em!.slice(8))}<small>{dm(d.vence_em!).split(' ')[1]}{d.vence_em!.slice(0, 4) !== hoje.slice(0, 4) ? ` ${d.vence_em!.slice(2, 4)}` : ''}</small></span>
            <span className="meio"><b>{d.nome}</b><small>{d.categoria}{linkDoArquivo(d) ? '' : ' · sem arquivo'}</small></span><Pilula d={d} hoje={hoje} /></button>)}
        </div>
        {docs.some(d => !d.vence_em) && <div className="mu-bloco" style={{ marginTop: 14 }}><div className="mu-rot">Sem vencimento<small>{docs.filter(d => !d.vence_em).length}</small></div>
          <div className="mu-chips">{docs.filter(d => !d.vence_em && (!cat || d.categoria === cat)).map(d => <button key={d.id} className="mu-chip" onClick={() => setAberto(d.id)}>{d.nome}</button>)}</div></div>}
      </>}

      {doc && <DetalheDoc key={doc.id} d={doc} hoje={hoje} drive={drive} categorias={categorias} fechar={() => setAberto(null)} />}
      {criando && <NovoDoc categorias={categorias} fechar={() => setCriando(false)} aoCriar={id => { setCriando(false); setAberto(id) }} />}
    </main>
  )
}

function Formulario({ inicial, categorias, rotulo, aoSalvar, ocupado }: { inicial: DadosDoc; categorias: string[]; rotulo: string; aoSalvar: (d: DadosDoc) => void; ocupado: boolean }) {
  const [f, setF] = useState(inicial)
  const [nova, setNova] = useState('')
  const set = <K extends keyof DadosDoc>(k: K, v: DadosDoc[K]) => setF(x => ({ ...x, [k]: v }))
  return (
    <form onSubmit={e => { e.preventDefault(); aoSalvar({ ...f, categoria: nova.trim() || f.categoria }) }}>
      <label className="mu-campo"><span>Nome</span><input value={f.nome} onChange={e => set('nome', e.target.value)} placeholder="Ex.: CNH" required /></label>
      <div className="mu-campo"><span>Categoria</span></div>
      <div className="mu-chips">{categorias.map(c => <button type="button" key={c} className="mu-chip" aria-pressed={!nova && f.categoria === c} onClick={() => { set('categoria', c); setNova('') }}>{c}</button>)}
        <input className="mu-in" style={{ width: 150, minHeight: 34 }} placeholder="+ nova categoria" value={nova} onChange={e => setNova(e.target.value)} /></div>
      <label className="mu-campo"><span>Número (opcional, para copiar em um toque)</span><input value={f.numero} onChange={e => set('numero', e.target.value)} inputMode="text" /></label>
      <div className="mu-grade2">
        <label className="mu-campo"><span>Vence em (opcional)</span><input type="date" value={f.vence_em} onChange={e => set('vence_em', e.target.value)} /></label>
        <label className="mu-campo"><span>Avisar (dias antes)</span><input value={f.avisos} onChange={e => set('avisos', e.target.value)} placeholder="60, 30, 7" /></label>
      </div>
      <label className="mu-linha" style={{ marginTop: 10 }}><input type="checkbox" checked={f.carteira} onChange={e => set('carteira', e.target.checked)} /><span className="meio"><b>Mostrar na carteira</b><small>aparece como cartão (identidade, cartões)</small></span></label>
      {f.carteira && <div className="mu-chips" style={{ marginTop: 6 }}>{CORES.map(c => <button type="button" key={c} aria-label={`Cor ${c}`} className="mu-chip" aria-pressed={f.cor === c} style={{ background: c, width: 34, height: 34, outline: f.cor === c ? '3px solid var(--tinta)' : 'none' }} onClick={() => set('cor', c)} />)}</div>}
      <label className="mu-campo"><span>Notas</span><textarea rows={2} value={f.notas} onChange={e => set('notas', e.target.value)} placeholder="Onde está o original, quem emitiu…" /></label>
      <div className="mu-acoes"><button className="botao" disabled={ocupado}>{rotulo}</button></div>
    </form>
  )
}
const vazio = (): DadosDoc => ({ nome: '', categoria: 'Identidade', numero: '', vence_em: '', avisos: AVISOS_PADRAO.join(', '), carteira: false, cor: null, notas: '' })

function NovoDoc({ categorias, fechar, aoCriar }: { categorias: string[]; fechar: () => void; aoCriar: (id: string) => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  return <Dialogo titulo="Novo documento" fechar={fechar}>
    <Formulario inicial={vazio()} categorias={categorias} rotulo="Guardar" ocupado={ocupado} aoSalvar={d => rodar(async () => { const r = await salvarDocumento(d); if (r.id) { avisar('Documento guardado. Agora você pode anexar o arquivo.'); aoCriar(r.id) } return r })} />
  </Dialogo>
}

function DetalheDoc({ d, hoje, drive, categorias, fechar }: { d: Doc; hoje: string; drive: boolean; categorias: string[]; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const copiar = useCopiar()
  const [link, setLink] = useState(d.arquivo_link ?? '')
  const url = linkDoArquivo(d)
  const compartilhar = async () => {
    try {
      if (d.arquivo_id) {
        const r = await fetch(`/api/documento?id=${d.id}`); if (!r.ok) throw new Error()
        const blob = await r.blob(), arq = new File([blob], d.arquivo_nome ?? `${d.nome}`, { type: blob.type })
        if (navigator.canShare?.({ files: [arq] })) return void await navigator.share({ files: [arq], title: d.nome })
      }
      if (url && navigator.share) return void await navigator.share({ title: d.nome, url: new URL(url, location.origin).toString() })
      avisar('Este aparelho não compartilha por aqui; use "Abrir" e compartilhe de lá.')
    } catch (e) { if ((e as Error).name !== 'AbortError') avisar('Não consegui compartilhar o arquivo.') }
  }
  return (
    <Dialogo titulo={d.nome} fechar={fechar}>
      <div className="dc-topo"><Tilt cor={corDoCartao(d)}><div><small>{d.categoria}{d.vence_em ? ` · vence ${dma(d.vence_em)}` : ''}</small><h3>{d.nome}</h3></div><div className="num"><span>{d.numero ?? 'sem número'}</span></div></Tilt></div>
      {d.vence_em && <p style={{ marginTop: 10 }}><Pilula d={d} hoje={hoje} /> <span className="mu-suave">avisos {d.avisos.join(', ')} dias antes, às 9h</span></p>}
      {d.numero && <button className="dc-numero" onClick={() => void copiar(d.numero!)}><small>Número · toque para copiar</small><b>{d.numero}</b><Copy size={22} /></button>}

      <div className="mu-bloco">
        <div className="mu-rot">Arquivo<small>{url ? (d.arquivo_nome ?? 'no Drive') : 'só os dados'}</small></div>
        {url && <div className="mu-acoes" style={{ marginTop: 0 }}>
          <a className="botao" href={d.arquivo_id ? `/api/documento?id=${d.id}` : url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir</a>
          <button className="botao secundario" onClick={() => void compartilhar()}><Share2 size={16} /> Compartilhar</button>
          <button className="botao secundario" disabled={ocupado} onClick={() => confirm('Tirar o arquivo deste documento? (O do Drive vai para a lixeira.)') && rodar(() => tirarArquivo(d.id), 'Arquivo tirado.')}>Tirar</button></div>}
        <label className="botao secundario mu-foto-btn" style={{ marginTop: url ? 10 : 0 }}><Paperclip size={16} /> {url ? 'Trocar arquivo' : 'Foto, PDF ou digitalizar'}
          <input type="file" accept="image/*,application/pdf" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const fd = new FormData(); fd.set('arquivo', f); rodar(() => anexarArquivo(d.id, fd), 'Arquivo guardado no Drive.') }} /></label>
        <p className="mu-suave" style={{ marginTop: 8 }}>No iPhone: toque, escolha "Arquivos" e depois "Digitalizar Documentos" no menu. Ou use o Atalho "Documento no Nucleus" (Ajustes).{!drive && ' Falta conectar o Google Drive em Ajustes.'}</p>
        <label className="mu-campo"><span>Ou cole o link de um arquivo que já está no seu Drive</span>
          <input value={link} onChange={e => setLink(e.target.value)} onBlur={() => link !== (d.arquivo_link ?? '') && rodar(() => colarLink(d.id, link), 'Link guardado.')} placeholder="https://drive.google.com/…" /></label>
      </div>

      <div className="mu-bloco"><div className="mu-rot">Dados</div>
        <Formulario inicial={{ id: d.id, nome: d.nome, categoria: d.categoria, numero: d.numero ?? '', vence_em: d.vence_em ?? '', avisos: d.avisos.join(', '), carteira: d.carteira, cor: d.cor, notas: d.notas ?? '' }} categorias={categorias} rotulo="Salvar dados" ocupado={ocupado}
          aoSalvar={x => rodar(() => salvarDocumento({ ...x, avisos: lerAvisos(x.avisos).join(', ') }), 'Salvo.')} /></div>
      <div className="mu-acoes"><button className="botao secundario" onClick={() => confirm(`Apagar "${d.nome}"? O arquivo também vai para a lixeira do Drive.`) && rodar(() => apagarDocumento(d.id), 'Apagado.', fechar)}>Apagar documento</button></div>
    </Dialogo>
  )
}
