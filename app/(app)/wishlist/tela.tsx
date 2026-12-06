'use client'
// Wishlist: etiquetas penduradas, item com lojas e histórico, adicionar e arquivo.
import { useState } from 'react'
import Link from 'next/link'
import { menorPreco, perguntar, queda } from '@/lib/mundo'
import { Campo, Dialogo, EscolherFoto, brl, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { prepararFoto } from '../guarda-roupa/dialogos'
import { ainda, apagarItem, apagarLoja, baixarImagem, comprei, fotoItem, lerLink, salvarItem, salvarLoja, voltarParaLista, type DadosItem, type DadosLoja } from './acoes'

export type Loja = { id: string; nome: string; link: string | null; preco: number | null; favorita: boolean; automatico: boolean; conferido_em: string | null }
export type Item = { id: string; nome: string; categoria: string | null; prioridade: number; roupa: boolean; foto: string | null; estado: 'quero' | 'comprado' | 'desistido'; pago: number | null; resolvido_em: string | null; confirmado_em: string | null; criado_em: string; lojas: Loja[]; precos: { data: string; valor: number }[] }
const PRIORIDADES: Record<number, string> = { 1: 'Quero muito', 2: 'Quero', 3: 'Um dia' }
const LOJA_VAZIA: DadosLoja = { nome: '', link: '', preco: '', favorita: false }
const diasNaLista = (i: Item, hoje: string) => Math.max(0, Math.round((Date.parse(hoje) - Date.parse(i.criado_em.slice(0, 10))) / 864e5))
const Foto = ({ i }: { i: Item }) => i.foto ? <img className="obj" src={fotoMundo(i.foto)} alt="" loading="lazy" /> : <span className="obj">sem foto</span>

export function TelaWishlist({ hoje, abrir, novo, itens, caixinha }: { hoje: string; abrir: string | null; novo: boolean; itens: Item[]; caixinha: number | null }) {
  const [aba, setAba] = useState<'lista' | 'arquivo'>('lista')
  const [aberto, setAberto] = useState(abrir)
  const [criando, setCriando] = useState(novo)
  const [categoria, setCategoria] = useState('')
  const quero = itens.filter(i => i.estado === 'quero')
  const arquivo = itens.filter(i => i.estado !== 'quero').sort((a, b) => (b.resolvido_em ?? '').localeCompare(a.resolvido_em ?? ''))
  const categorias = [...new Set(itens.map(i => i.categoria).filter(Boolean) as string[])].sort()
  const lista = quero.filter(i => !categoria || i.categoria === categoria).sort((a, b) => a.prioridade - b.prioridade)
  const item = itens.find(i => i.id === aberto)

  return (
    <main data-faixa="dinheiro" style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties}>
      <div className="mu-cab">
        <h1 className="pagina titulo">Wishlist<span>.</span></h1>
        <div className="segmentos"><button aria-pressed={aba === 'lista'} onClick={() => setAba('lista')}>Lista</button><button aria-pressed={aba === 'arquivo'} onClick={() => setAba('arquivo')}>Arquivo</button></div>
        <button className="btn-hoje" onClick={() => setCriando(true)}>+ Item</button>
      </div>

      {aba === 'lista' && <>
        <div className="mu-placar">
          <div><b className="titulo">{quero.length}</b><span>na lista</span></div>
          <div><b className="titulo">{caixinha == null ? '—' : brl(caixinha)}</b><span>{caixinha == null ? 'sem caixinha em Finanças' : 'na caixinha'}</span></div>
          <div><b className="titulo">{quero.filter(i => queda(i.precos)).length}</b><span>baixaram de preço</span></div>
        </div>
        {categorias.length > 0 && <div className="mu-filtros">{['', ...categorias].map(c => <button key={c} className="mu-filtro" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c || 'Tudo'}</button>)}</div>}
        {!quero.length && <p className="livre">Nada pendurado. "+ Item": cole o link da loja ou escreva o nome. Só coisas que não acabam (consumíveis vão na lista do mercado).</p>}
        <div className="varal">{lista.map(i => {
          const p = menorPreco(i.lojas), q = queda(i.precos)
          return <button key={i.id} className="pend" onClick={() => setAberto(i.id)}><span className={`tag${q ? ' baixou' : ''}`}><span className="furo" /><Foto i={i} />
            <small>{i.nome}</small><b className="titulo">{p == null ? '—' : brl(p)}</b>{q && <s>{brl(q.de)}</s>}
            <em>{perguntar(i.criado_em, i.confirmado_em, hoje) ? 'ainda quero?' : `${PRIORIDADES[i.prioridade]} · ${diasNaLista(i, hoje)} dias`}</em></span></button>
        })}</div>
      </>}

      {aba === 'arquivo' && <div className="mu-bloco">
        {!arquivo.length && <p className="mu-suave">O que você comprar ou desistir fica aqui.</p>}
        {arquivo.map(i => <button key={i.id} className="mu-linha" onClick={() => setAberto(i.id)}><span className="meio"><b>{i.nome}</b><small>{i.estado === 'comprado' ? 'comprei' : 'desisti'} em {i.resolvido_em ? dma(i.resolvido_em) : ''}</small></span><b>{i.pago != null ? brl(i.pago) : ''}</b></button>)}
      </div>}

      {item && <Ficha key={item.id} i={item} hoje={hoje} caixinha={caixinha} categorias={categorias} fechar={() => setAberto(null)} />}
      {criando && <Novo categorias={categorias} fechar={() => setCriando(false)} criado={id => { setCriando(false); setAberto(id) }} />}
    </main>
  )
}

function CamposItem({ f, mudar, categorias }: { f: DadosItem; mudar: (f: DadosItem) => void; categorias: string[] }) {
  return <>
    <div className="mu-grade2">
      <Campo nome="Categoria"><input list="cats-w" value={f.categoria} onChange={e => mudar({ ...f, categoria: e.target.value })} /></Campo>
      <Campo nome="Prioridade"><select value={f.prioridade} onChange={e => mudar({ ...f, prioridade: Number(e.target.value) })}>{[1, 2, 3].map(n => <option key={n} value={n}>{PRIORIDADES[n]}</option>)}</select></Campo>
    </div>
    <datalist id="cats-w">{categorias.map(c => <option key={c} value={c} />)}</datalist>
    <label className="mu-linha"><input type="checkbox" checked={f.roupa} onChange={e => mudar({ ...f, roupa: e.target.checked })} /><span className="meio">É roupa, calçado ou acessório (pode ir ao Guarda-roupa)</span></label>
  </>
}

function Novo({ categorias, fechar, criado }: { categorias: string[]; fechar: () => void; criado: (id: string) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [f, setF] = useState<DadosItem>({ nome: '', categoria: '', prioridade: 2, roupa: false })
  const [loja, setLoja] = useState(LOJA_VAZIA)
  const [foto, setFoto] = useState<string | null>(null)
  const [lendo, setLendo] = useState('')
  const [lido, setLido] = useState('')
  const ler = async (link: string) => {
    if (link === lido || !/^https:\/\/\S+\.\S+/.test(link)) return
    setLido(link); setLoja(l => ({ ...l, link }))
    setLendo('Lendo a página…')
    const r = await lerLink(link)
    if (r.erro) { setLendo(''); return avisar(r.erro) }
    setF(x => ({ ...x, nome: x.nome || (r.nome ?? '').slice(0, 120) }))
    setLoja(l => ({ ...l, nome: r.loja ?? '', preco: r.preco != null ? String(r.preco).replace('.', ',') : l.preco }))
    setLendo(r.preco == null ? 'Essa loja não deixa ler o preço: escreva à mão.' : 'Preenchido pelo link. Confira.')
    if (r.imagem) {
      const img = await baixarImagem(r.imagem)
      if (img.dataUrl) try { setFoto(await prepararFoto(await (await fetch(img.dataUrl)).blob())) } catch { /* formato que o aparelho não abre: fica sem foto */ }
    }
  }
  return (
    <Dialogo titulo="Quero" fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); let id = ''; rodar(async () => {
        const r = await salvarItem(f, loja); id = r.id ?? ''
        if (id && foto) { const rf = await fotoItem(id, foto); if (rf.erro) avisar(rf.erro) }
        return r
      }, 'Pendurado', () => criado(id)) }}>
        <Campo nome="Link da loja (opcional)"><input type="url" autoFocus value={loja.link} onChange={e => setLoja({ ...loja, link: e.target.value })} onBlur={e => ler(e.target.value.trim())}
          onPaste={e => { const link = e.clipboardData.getData('text').match(/https:\/\/\S+/)?.[0]; if (link) { e.preventDefault(); setLoja({ ...loja, link }); ler(link) } }} placeholder="Cole aqui, ou deixe vazio" /></Campo>
        {lendo && <p className="mu-suave">{lendo}</p>}
        <Campo nome="Nome"><input required value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} /></Campo>
        <div className="mu-grade2">
          <Campo nome="Preço"><input inputMode="decimal" value={loja.preco} onChange={e => setLoja({ ...loja, preco: e.target.value })} placeholder="R$" /></Campo>
          <Campo nome="Loja"><input value={loja.nome} onChange={e => setLoja({ ...loja, nome: e.target.value })} /></Campo>
        </div>
        <CamposItem f={f} mudar={setF} categorias={categorias} />
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button><EscolherFoto rotulo={foto ? 'Trocar foto' : 'Foto'} aoEscolher={setFoto} />{foto && <img className="retrato mini" src={foto} alt="Foto escolhida" />}</div>
      </form>
    </Dialogo>
  )
}

function Historico({ precos }: { precos: Item['precos'] }) {
  const h = [...precos].sort((a, b) => a.data.localeCompare(b.data)).slice(-60)
  if (h.length < 2) return <p className="mu-suave">O histórico aparece a partir do segundo dia anotado.</p>
  const min = Math.min(...h.map(p => p.valor)), max = Math.max(...h.map(p => p.valor))
  const pontos = h.map((p, k) => [8 + k * 284 / (h.length - 1), max === min ? 40 : 70 - (p.valor - min) / (max - min) * 55])
  return <>
    <svg className="hist" viewBox="0 0 300 80" role="img" aria-label={`Preço de ${dm(h[0].data)} a ${dm(h.at(-1)!.data)}: menor ${brl(min)}, maior ${brl(max)}`}>
      <polyline points={pontos.map(p => p.join()).join(' ')} />{pontos.map((p, k) => <circle key={k} cx={p[0]} cy={p[1]} r={h.length > 30 ? 2 : 3.5}><title>{dm(h[k].data)}: {brl(h[k].valor)}</title></circle>)}</svg>
    <div className="mu-rot"><small>{dm(h[0].data)} · menor {brl(min)}</small><small>maior {brl(max)} · {dm(h.at(-1)!.data)}</small></div>
  </>
}

function Ficha({ i, hoje, caixinha, categorias, fechar }: { i: Item; hoje: string; caixinha: number | null; categorias: string[]; fechar: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [loja, setLoja] = useState<DadosLoja | null>(null)
  const [editar, setEditar] = useState<DadosItem | null>(null)
  const [compra, setCompra] = useState<{ pago: string; guarda: boolean } | null>(null)
  const preco = menorPreco(i.lojas), q = queda(i.precos), quero = i.estado === 'quero'
  const falta = preco != null && caixinha != null ? Math.max(0, preco - caixinha) : null

  return (
    <Dialogo titulo={i.nome} fechar={fechar}>
      <div className="ficha-topo">
        <Foto i={i} />
        <div>
          <div className="preco-g titulo">{preco == null ? 'sem preço' : brl(preco)}</div>
          {q && <p>Baixou {q.pct}% (era {brl(q.de)}).</p>}
          <div className="mu-chips" style={{ marginTop: 8 }}>{[i.categoria, PRIORIDADES[i.prioridade], `${diasNaLista(i, hoje)} dias na lista`].filter(Boolean).map((x, k) => <span key={k} className="mu-chip">{x}</span>)}</div>
          <div className="mu-acoes">
            <button className="botao secundario" onClick={() => setEditar(editar ? null : { id: i.id, nome: i.nome, categoria: i.categoria ?? '', prioridade: i.prioridade, roupa: i.roupa })}>Editar</button>
            <EscolherFoto rotulo={i.foto ? 'Trocar foto' : 'Foto'} aoEscolher={d => rodar(() => fotoItem(i.id, d), 'Foto salva')} />
          </div>
        </div>
      </div>

      {editar && <form className="mu-bloco" onSubmit={e => { e.preventDefault(); rodar(() => salvarItem(editar), 'Salvo', () => setEditar(null)) }}>
        <Campo nome="Nome"><input required value={editar.nome} onChange={e => setEditar({ ...editar, nome: e.target.value })} /></Campo>
        <CamposItem f={editar} mudar={setEditar} categorias={categorias} />
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button>
          <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${i.nome} de vez?`) && rodar(() => apagarItem(i.id), 'Apagado', fechar)}>Apagar</button></div>
      </form>}

      {!quero && <div className="mu-bloco"><p>{i.estado === 'comprado' ? `Comprei${i.pago != null ? ` por ${brl(i.pago)}` : ''}` : 'Desisti'} em {i.resolvido_em ? dma(i.resolvido_em) : '—'}.</p>
        <div className="mu-acoes"><button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => voltarParaLista(i.id), 'Voltou para a lista')}>Voltar para a lista</button></div></div>}

      {quero && perguntar(i.criado_em, i.confirmado_em, hoje) && <div className="mu-bloco"><b>Ainda quero?</b>
        <div className="mu-acoes"><button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => ainda(i.id, true), 'Fica na lista')}>Quero</button>
          <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => ainda(i.id, false), 'Arquivado', fechar)}>Desisti</button></div></div>}

      <div className="mu-bloco"><div className="mu-rot">Lojas</div>
        {[...i.lojas].sort((a, b) => Number(b.favorita) - Number(a.favorita) || (a.preco ?? Infinity) - (b.preco ?? Infinity)).map(l => <div key={l.id} className="mu-linha">
          <span className="meio"><b>{l.favorita && '★ '}{l.link ? <a href={l.link} target="_blank" rel="noreferrer">{l.nome} ↗</a> : l.nome}</b>
            <small>{!l.link ? 'preço anotado à mão' : !l.conferido_em ? 'conferência amanhã cedo' : l.automatico ? `conferido ${dm(l.conferido_em.slice(0, 10))}` : 'não deixa conferir sozinho: atualize à mão'}</small></span>
          <b>{l.preco == null ? '—' : brl(l.preco)}</b>
          <button className="mu-chip" onClick={() => setLoja({ id: l.id, nome: l.nome, link: l.link ?? '', preco: l.preco?.toString().replace('.', ',') ?? '', favorita: l.favorita })}>Editar</button></div>)}
        {!loja && <div className="mu-acoes"><button className="botao secundario" onClick={() => setLoja(LOJA_VAZIA)}>+ Loja</button></div>}
        {loja && <form onSubmit={e => { e.preventDefault(); rodar(() => salvarLoja(i.id, loja), 'Loja salva', () => setLoja(null)) }}>
          <Campo nome="Link"><input type="url" value={loja.link} onChange={e => setLoja({ ...loja, link: e.target.value })} /></Campo>
          <div className="mu-grade2"><Campo nome="Loja"><input value={loja.nome} onChange={e => setLoja({ ...loja, nome: e.target.value })} /></Campo>
            <Campo nome="Preço"><input inputMode="decimal" value={loja.preco} onChange={e => setLoja({ ...loja, preco: e.target.value })} /></Campo></div>
          <label className="mu-linha"><input type="checkbox" checked={loja.favorita} onChange={e => setLoja({ ...loja, favorita: e.target.checked })} /><span className="meio">Favorita</span></label>
          <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar loja</button><button type="button" className="botao secundario" onClick={() => setLoja(null)}>Cancelar</button>
            {loja.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarLoja(loja.id!, i.id), 'Loja tirada', () => setLoja(null))}>Tirar loja</button>}</div>
        </form>}
      </div>

      <div className="mu-bloco"><div className="mu-rot">Histórico do menor preço</div><Historico precos={i.precos} /></div>

      {quero && <>
        {caixinha != null && preco != null && <div className="mu-bloco"><div className="mu-rot">Caixinha<small>{brl(caixinha)} de {brl(preco)}</small></div>
          <div className="tubo"><i style={{ width: `${Math.max(0, Math.min(100, caixinha / preco * 100))}%` }} /></div>
          <p className="mu-suave" style={{ marginTop: 8 }}>{falta ? `Faltam ${brl(falta)}.` : 'Dá para comprar com a caixinha.'}</p></div>}
        <div className="mu-acoes">
          <button className="botao" onClick={() => setCompra(compra ? null : { pago: preco?.toString().replace('.', ',') ?? '', guarda: i.roupa && Boolean(i.foto) })}>Comprei</button>
          <Link className="botao secundario" href={`/financas?aba=simulador&item=${i.id}`}>Simular compra</Link>
        </div>
        {compra && <form className="mu-bloco" onSubmit={e => { e.preventDefault(); rodar(() => comprei(i.id, compra.pago, compra.guarda), compra.guarda ? 'Arquivado. A peça está em "para revisar" no Guarda-roupa' : 'Arquivado', fechar) }}>
          <Campo nome="Quanto pagou"><input inputMode="decimal" value={compra.pago} onChange={e => setCompra({ ...compra, pago: e.target.value })} /></Campo>
          <p className="mu-suave">Não lança nada em Finanças.</p>
          {i.roupa && i.foto && <label className="mu-linha"><input type="checkbox" checked={compra.guarda} onChange={e => setCompra({ ...compra, guarda: e.target.checked })} /><span className="meio">Pôr no Guarda-roupa</span></label>}
          <div className="mu-acoes"><button className="botao" disabled={ocupado}>Arquivar</button></div>
        </form>}
      </>}
    </Dialogo>
  )
}
