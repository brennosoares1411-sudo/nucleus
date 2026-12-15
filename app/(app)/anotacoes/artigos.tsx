'use client'
// Artigos: ideia, rascunho, revisão, finalizado; modo foco, contagem, referências, versões e exportação.
import { useEffect, useState } from 'react'
import { ArrowLeft, BookOpenText, Focus, PenLine, Plus, Save, Trash2, X } from 'lucide-react'
import { contar, docx, ETAPAS, markdown, textoDosBlocos, type Bloco, type Ref } from '@/lib/diario'
import { apagar, linha, linhas, novoId, salvar } from '@/lib/loja'
import { useItens } from '../itens'
import { Caderno } from '../diario/comum'
import { Editor, Formatado, Impresso, baixar } from './editor'
import { irPara } from './tela'

type Artigo = { id: string; titulo: string; etapa: string; blocos: Bloco[]; texto: string; refs: Ref[]; editada_em: string }
type Versao = { id: string; artigo_id: string; titulo: string; blocos: Bloco[]; refs: Ref[]; motivo: string; criada_em: string }
const dataHora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
const nomeDaEtapa = (e: string) => ETAPAS.find(x => x[0] === e)?.[1] ?? e

export function novoArtigo() {
  const id = novoId()
  salvar('artigos', id, { titulo: '', etapa: 'ideia', blocos: [], texto: '', refs: [], editada_em: new Date().toISOString() })
  return id
}

export function Artigos() {
  const todos = linhas<Artigo>('artigos').sort((a, b) => b.editada_em.localeCompare(a.editada_em))
  return (
    <div className="fluxo-art">{ETAPAS.map(([id, nome]) => {
      const l = todos.filter(a => a.etapa === id)
      return <section key={id} className="col-art"><h3 className="titulo">{nome}<span>{l.length}</span></h3>
        {l.map(a => <button key={a.id} className="art" onClick={() => irPara(`?a=${a.id}`)}><b>{a.titulo || 'Sem título'}</b><small>{contar(a.blocos).palavras} palavras · {dataHora(a.editada_em)}</small></button>)}</section>
    })}</div>
  )
}

export function TelaArtigo({ id }: { id: string }) {
  const { avisar } = useItens()
  const a = linha<Artigo>('artigos', id)
  const [foco, setFoco] = useState(false)
  const [ref, setRef] = useState<Ref | null>(null)
  const [vendo, setVendo] = useState<Versao | null>(null)
  const [lendo, setLendo] = useState(false)
  useEffect(() => { document.documentElement.classList.toggle('modo-foco', foco); return () => document.documentElement.classList.remove('modo-foco') }, [foco])
  if (!a) return <p className="oculta">Este artigo não está neste aparelho. <button className="pill" onClick={() => irPara('?aba=artigos')}>Voltar</button></p>

  const versoes = linhas<Versao>('versoes').filter(v => v.artigo_id === id).sort((x, y) => y.criada_em.localeCompare(x.criada_em))
  const mudar = (d: Partial<Artigo>) => salvar('artigos', id, { ...d, ...(d.blocos && { texto: textoDosBlocos(d.blocos) }), editada_em: new Date().toISOString() })
  const guardarVersao = (motivo: string) => salvar('versoes', novoId(), { artigo_id: id, titulo: a.titulo, blocos: a.blocos, refs: a.refs, motivo, criada_em: new Date().toISOString() })
  const mudarEtapa = (etapa: string) => {
    if (etapa === a.etapa) return
    if (a.blocos.length) guardarVersao(`antes de ir para ${nomeDaEtapa(etapa)}`)
    mudar({ etapa })
  }
  const restaurar = (v: Versao) => {
    guardarVersao('antes de restaurar uma versão') // nada se perde: o texto atual vira versão
    mudar({ titulo: v.titulo, blocos: v.blocos, refs: v.refs })
    setVendo(null); avisar('Versão restaurada')
  }
  const c = contar(a.blocos)
  const nome = (a.titulo || 'artigo').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'artigo'

  return (
    <>
      <div className="ed-topo">
        <button className="voltar" onClick={() => irPara('?aba=artigos')}><ArrowLeft size={18} />Artigos</button>
        <span className="suave">{c.palavras} palavras</span>
        <button className="pill" onClick={() => setLendo(!lendo)}>{lendo ? <PenLine size={15} /> : <BookOpenText size={15} />}{lendo ? 'Escrever' : 'Ler'}</button>
        {!lendo && <button className="pill" aria-label={foco ? 'Sair do modo foco' : 'Modo foco'} onClick={() => setFoco(!foco)}><Focus size={15} />{foco ? 'Sair do foco' : 'Modo foco'}</button>}
      </div>
      {lendo ? <Revista a={a} minutos={c.minutos} /> : <>
      <div className="etapas">{ETAPAS.map(([e, n]) => <button key={e} className="pill" aria-pressed={a.etapa === e} onClick={() => mudarEtapa(e)}>{n}</button>)}</div>
      <div className="art-tela">
        <div className="editor">
          {vendo && <div className="ver-versao">
            <div className="ed-topo"><b>Versão de {dataHora(vendo.criada_em)}</b><button className="pill cheio" onClick={() => restaurar(vendo)}>Restaurar</button><button className="pill" onClick={() => setVendo(null)}><X size={15} />Fechar</button></div>
            <h3>{vendo.titulo}</h3>{vendo.blocos.map(b => <p key={b.id}><Formatado x={b.x} /></p>)}
          </div>}
          <Caderno><section className="folha">
            <input className="titulo ed-titulo" value={a.titulo} onChange={e => mudar({ titulo: e.target.value })} placeholder="Título" aria-label="Título" />
            <Editor blocos={a.blocos} mudar={blocos => mudar({ blocos })} semFoto />
          </section></Caderno>
        </div>
        <aside className="lado-art">
          <div className="quadro"><b className="contagem">{c.palavras.toLocaleString('pt-BR')}</b><span className="suave">palavras · {c.caracteres.toLocaleString('pt-BR')} caracteres · {c.minutos} min de leitura</span></div>
          <div className="quadro">
            <h3 className="sec">Referências</h3>
            <ol>{a.refs.map((r, i) => <li key={i}>{r.titulo}<small>{[r.autor, r.link].filter(Boolean).join(' · ')}</small>
              <button className="tirar" aria-label="Tirar referência" onClick={() => confirm('Tirar a referência?') && mudar({ refs: a.refs.filter((_, j) => j !== i) })}><X size={14} /></button></li>)}</ol>
            {ref ? <form className="form-ref" onSubmit={e => { e.preventDefault(); if (ref.titulo.trim()) { mudar({ refs: [...a.refs, ref] }); setRef(null) } }}>
              <input autoFocus placeholder="Título" value={ref.titulo} onChange={e => setRef({ ...ref, titulo: e.target.value })} />
              <input placeholder="Autor" value={ref.autor} onChange={e => setRef({ ...ref, autor: e.target.value })} />
              <input placeholder="Link" value={ref.link} onChange={e => setRef({ ...ref, link: e.target.value })} />
              <button className="botao">Adicionar</button></form>
              : <button className="pill" onClick={() => setRef({ titulo: '', autor: '', link: '' })}><Plus size={15} />Referência</button>}
            {a.refs.length > 0 && <small className="suave">No texto, cite pelo número: [1], [2]…</small>}
          </div>
          <div className="quadro">
            <h3 className="sec">Versões</h3>
            {versoes.map(v => <div key={v.id} className="ver"><span>{dataHora(v.criada_em)}<small>{v.motivo}</small></span><button onClick={() => setVendo(v)}>Ver</button></div>)}
            <button className="pill" onClick={() => { guardarVersao('salva por você'); avisar('Versão guardada') }}><Save size={15} />Guardar versão</button>
          </div>
          <div className="quadro">
            <h3 className="sec">Exportar</h3>
            <div className="exportar">
              <button onClick={() => baixar(`${nome}.docx`, docx(a.titulo || 'Sem título', a.blocos, a.refs), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')}>Word</button>
              <button onClick={() => window.print()}>PDF</button>
              <button onClick={() => baixar(`${nome}.md`, markdown(a.titulo || 'Sem título', a.blocos, a.refs), 'text/markdown;charset=utf-8')}>Markdown</button>
            </div>
            <button className="pill apagar-art" onClick={() => { if (confirm('Apagar o artigo e todas as versões?')) { versoes.forEach(v => apagar('versoes', v.id)); apagar('artigos', id); irPara('?aba=artigos') } }}><Trash2 size={15} />Apagar artigo</button>
          </div>
        </aside>
      </div>
      </>}
      <Impresso titulo={a.titulo} blocos={a.blocos} refs={a.refs} />
    </>
  )
}

/** Leitura de revista: capa, serifa, capitular e colunas no computador. */
function Revista({ a, minutos }: { a: Artigo; minutos: number }) {
  let num = 0
  const primeiro = a.blocos.findIndex(b => b.t === 'p' && b.x.trim())
  return (
    <article className="revista">
      <header className="rv-capa">
        <small>{nomeDaEtapa(a.etapa)} · {minutos} min de leitura · {dataHora(a.editada_em)}</small>
        <h1>{a.titulo || 'Sem título'}</h1>
      </header>
      <div className="rv-corpo">
        {a.blocos.map((b, i) => {
          num = b.t === 'num' ? num + 1 : 0
          return b.t === 'div' ? <hr key={b.id} /> : b.t === 'h' ? <h2 key={b.id}><Formatado x={b.x} /></h2>
            : b.t === 'cit' ? <blockquote key={b.id}><Formatado x={b.x} /></blockquote>
            : b.t === 'foto' ? null
            : <p key={b.id} className={`rv-${b.t}${i === primeiro ? ' capitular' : ''}${b.ok ? ' feito' : ''}`}>{b.t === 'li' ? '• ' : b.t === 'todo' ? (b.ok ? '☑ ' : '☐ ') : b.t === 'num' ? `${num}. ` : ''}<Formatado x={b.x} /></p>
        })}
        {!a.blocos.some(b => b.x.trim()) && <p className="oculta">Nada escrito ainda.</p>}
      </div>
      {a.refs.length > 0 && <footer className="rv-refs"><h3>Referências</h3><ol>{a.refs.map((r, i) => <li key={i}>{r.titulo}{r.autor && <>. {r.autor}</>}{r.link && <>. <a href={r.link} target="_blank" rel="noreferrer">{r.link}</a></>}</li>)}</ol></footer>}
    </article>
  )
}
