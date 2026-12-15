'use client'
// Notas: cadernos, fixadas, busca no texto, nota aberta e a aba Artigos. Estado no endereço (?n=, ?a=, ?aba=), sem ir ao servidor.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Download, Focus, Pin, Plus, Search, StickyNote, Trash2 } from 'lucide-react'
import { Topo } from '../topo'
import { contar, markdown, semAcento, textoDosBlocos, trecho, type Bloco } from '@/lib/diario'
import { apagar, linha, linhas, novoId, salvar, useLoja } from '@/lib/loja'
import { Caderno, Selo } from '../diario/comum'
import { Editor, Impresso, baixar } from './editor'
import { Artigos, TelaArtigo, novoArtigo } from './artigos'
import '../caderno.css'

export type Nota = { id: string; caderno_id: string | null; titulo: string; blocos: Bloco[]; texto: string; fixada: boolean; editada_em: string }
type Cad = { id: string; nome: string; cor: string }
const CORES = ['#b0642f', '#2b2523', '#6e2f3c', '#2f4a63', '#3d5a2a', '#5b3a7a']

export const irPara = (q: string) => { window.history.pushState(null, '', `/anotacoes${q}`); scrollTo(0, 0) }
export function novaNota(caderno: string | null = null) {
  const id = novoId()
  salvar('notas', id, { caderno_id: caderno, titulo: '', blocos: [], texto: '', fixada: false, editada_em: new Date().toISOString() })
  return id
}
const quando = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

export function TelaNotas() {
  const { pronto } = useLoja()
  const q = useSearchParams()
  const [caderno, setCaderno] = useState<string | null>(null)
  const n = q.get('n'), a = q.get('a'), artigos = q.get('aba') === 'artigos' || Boolean(a)

  const corpo = !pronto ? <p className="oculta">Abrindo o caderno…</p>
    : a ? <TelaArtigo key={a} id={a} />
    : n ? <TelaNota key={n} id={n} />
    : artigos ? <Artigos /> : <Cadernos aberto={caderno} abrir={setCaderno} />

  return (
    <main className="diario notas-pagina" style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
      <Topo icone={StickyNote} titulo="Notas" resumo={<Selo />}
        acoes={<button className="btn-hoje topo-novo" disabled={!pronto} aria-label={artigos ? 'Novo artigo' : 'Nova nota'} onClick={() => artigos ? irPara(`?a=${novoArtigo()}`) : irPara(`?n=${novaNota(caderno)}`)}><Plus size={17} strokeWidth={2.8} /><span>{artigos ? 'Artigo' : 'Nota'}</span></button>}
        aba={artigos ? 'artigos' : 'cadernos'} mudar={id => irPara(id === 'artigos' ? '?aba=artigos' : '')}
        abas={[{ id: 'cadernos', nome: 'Cadernos' }, { id: 'artigos', nome: 'Artigos' }]} />
      {corpo}
    </main>
  )
}

function Cadernos({ aberto, abrir }: { aberto: string | null; abrir: (id: string | null) => void }) {
  const [q, setQ] = useState('')
  const [criando, setCriando] = useState<{ id?: string; nome: string; cor: string } | null>(null)
  const cads = linhas<Cad>('cadernos').sort((a, b) => a.nome.localeCompare(b.nome))
  const todas = linhas<Nota>('notas').sort((a, b) => b.editada_em.localeCompare(a.editada_em))
  const aqui = cads.find(c => c.id === aberto)
  const termo = q.trim()
  // A busca olha todas as notas; sem busca, o caderno aberto filtra.
  const notas = todas.filter(n => termo ? semAcento(`${n.titulo}\n${n.texto}`).includes(semAcento(termo)) : !aqui || n.caderno_id === aqui.id)

  const cartao = (n: Nota) => {
    const c = cads.find(x => x.id === n.caderno_id)
    return <button key={n.id} className="nota" style={{ '--cor': c?.cor ?? 'var(--linha)' } as React.CSSProperties} onClick={() => irPara(`?n=${n.id}`)}>
      <b>{n.titulo || 'Sem título'}</b><p>{(termo && trecho(n.texto, termo)) || n.texto.slice(0, 110)}</p><small>{[c?.nome, quando(n.editada_em)].filter(Boolean).join(' · ')}</small></button>
  }
  const guardarCaderno = (e: React.FormEvent) => {
    e.preventDefault()
    if (!criando?.nome.trim()) return
    salvar('cadernos', criando.id ?? novoId(), { nome: criando.nome.trim(), cor: criando.cor })
    setCriando(null)
  }
  const fixadas = notas.filter(n => n.fixada), resto = notas.filter(n => !n.fixada)

  return (
    <>
      <label className="busca-notas"><Search size={18} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar no texto" /></label>
      <div className="prateleira-cad">
        {cads.map(c => <button key={c.id} className="cad" style={{ '--cor': c.cor } as React.CSSProperties} aria-pressed={aberto === c.id} onClick={() => abrir(aberto === c.id ? null : c.id)}>
          <b>{c.nome}</b><small>{todas.filter(n => n.caderno_id === c.id).length} notas</small></button>)}
        <button className="cad novo" onClick={() => setCriando({ nome: '', cor: CORES[cads.length % CORES.length] })}>+ Caderno</button>
      </div>
      {criando && <form className="form-caderno" onSubmit={guardarCaderno}>
        <input autoFocus value={criando.nome} onChange={e => setCriando({ ...criando, nome: e.target.value })} placeholder="Nome do caderno" aria-label="Nome do caderno" />
        {CORES.map(c => <button type="button" key={c} className="cor" style={{ background: c }} aria-pressed={criando.cor === c} aria-label={`Cor ${c}`} onClick={() => setCriando({ ...criando, cor: c })} />)}
        <button className="botao">Guardar</button><button type="button" className="botao secundario" onClick={() => setCriando(null)}>Cancelar</button>
      </form>}
      {aqui && !termo && <div className="acoes-caderno">
        <button className="pill" onClick={() => setCriando({ id: aqui.id, nome: aqui.nome, cor: aqui.cor })}>Renomear</button>
        <button className="pill" onClick={() => { if (confirm(`Apagar o caderno "${aqui.nome}"? As notas ficam, sem caderno.`)) { apagar('cadernos', aqui.id); abrir(null) } }}><Trash2 size={15} />Apagar caderno</button>
      </div>}
      {fixadas.length > 0 && <><h3 className="sec"><Pin size={15} />Fixadas</h3><div className="notas">{fixadas.map(cartao)}</div></>}
      <h3 className="sec">{termo ? 'Resultado' : aqui?.nome ?? 'Recentes'}</h3>
      <div className="notas">{resto.map(cartao)}</div>
      {!notas.length && <p className="oculta">{termo ? `Nada com "${termo}".` : 'Nenhuma nota ainda. Toque em "Nova nota".'}</p>}
    </>
  )
}

function TelaNota({ id }: { id: string }) {
  const n = linha<Nota>('notas', id)
  const cads = linhas<Cad>('cadernos')
  const [foco, setFoco] = useState(false)
  useEffect(() => { document.documentElement.classList.toggle('modo-foco', foco); return () => document.documentElement.classList.remove('modo-foco') }, [foco])
  if (!n) return <p className="oculta">Esta nota não está neste aparelho. <button className="pill" onClick={() => irPara('')}>Voltar</button></p>
  const mudar = (d: Partial<Nota>) => salvar('notas', id, { ...d, ...(d.blocos && { texto: textoDosBlocos(d.blocos) }), editada_em: new Date().toISOString() })
  return (<>
    <div className="editor">
      <div className="ed-topo">
        <button className="voltar" onClick={() => irPara('')}><ArrowLeft size={18} />Cadernos</button>
        <select value={cads.some(c => c.id === n.caderno_id) ? n.caderno_id! : ''} onChange={e => mudar({ caderno_id: e.target.value || null })} aria-label="Caderno">
          <option value="">Sem caderno</option>{cads.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        <button className="btn-ic" aria-pressed={n.fixada} aria-label={n.fixada ? 'Soltar a nota' : 'Fixar a nota'} onClick={() => mudar({ fixada: !n.fixada })}><Pin size={18} /></button>
        <button className="btn-ic" aria-pressed={foco} aria-label={foco ? 'Sair do modo foco' : 'Modo foco'} title="Modo foco" onClick={() => setFoco(!foco)}><Focus size={18} /></button>
        <details className="exportar-nota"><summary className="btn-ic" aria-label="Exportar"><Download size={18} /></summary>
          <div><button onClick={() => baixar(`${(n.titulo || 'nota').replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'nota'}.md`, markdown(n.titulo || 'Sem título', n.blocos), 'text/markdown;charset=utf-8')}>Markdown</button>
            <button onClick={() => window.print()}>PDF</button></div></details>
        <button className="btn-ic" aria-label="Apagar a nota" onClick={() => { if (confirm('Apagar esta nota?')) { apagar('notas', id); irPara('') } }}><Trash2 size={18} /></button>
      </div>
      <Caderno><section className="folha">
        <input className="titulo ed-titulo" value={n.titulo} onChange={e => mudar({ titulo: e.target.value })} placeholder="Título" aria-label="Título" />
        <Editor blocos={n.blocos} mudar={blocos => mudar({ blocos })} />
      </section></Caderno>
      <small className="suave nota-conta">{contar(n.blocos).palavras} palavras · editada {quando(n.editada_em)}</small>
    </div>
    <Impresso titulo={n.titulo} blocos={n.blocos} />
  </>)
}
