'use client'
// Editor de blocos próprio: um campo de texto por bloco (estável no teclado do iPhone). Fora do bloco, o texto aparece
// formatado; ao tocar, volta a ser texto com as marcas. Atalhos no começo ("# ", "- ", "[] "…), "/" blocos e "@" citar.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, AtSign, GripVertical, Heading, Highlighter, Image as Imagem, Italic, Link2, List, ListChecks, ListOrdered, Minus, Plus, Quote, Strikethrough, Trash2, Type } from 'lucide-react'
import { atalhoDeBloco, contar, pedacos, semAcento, type Bloco, type Ref, type TipoBloco } from '@/lib/diario'
import { banco, guardarFoto, linhas, novoId, useCache } from '@/lib/loja'
import { useItens } from '../itens'
import { Foto } from '../diario/comum'

const TIPOS: [TipoBloco, string, typeof Type, string][] = [
  ['p', 'Texto', Type, ''], ['h', 'Título', Heading, '#'], ['li', 'Lista', List, '-'], ['num', 'Lista numerada', ListOrdered, '1.'],
  ['todo', 'Tarefa a marcar', ListChecks, '[]'], ['cit', 'Citação', Quote, '>'], ['div', 'Divisor', Minus, '---'], ['foto', 'Foto', Imagem, ''],
]
export const blocoVazio = (t: TipoBloco = 'p'): Bloco => ({ id: novoId(), t, x: '' })

type Citavel = { nome: string; tipo: string; href: string }
/** Itens que podem ser citados com @: os do aparelho (notas, artigos, dias) e os dos outros módulos (último visto, sem internet). */
function useCitaveis(): Citavel[] {
  const deFora = useCache('citaveis', async () => {
    const sb = banco()
    const [ev, tf, rc, pc, pd, ps, lg, ds, fl, al, lv] = await Promise.all([
      sb.from('eventos').select('titulo, inicio, dia_inicio').order('inicio', { ascending: false, nullsFirst: false }).limit(200),
      sb.from('tarefas').select('titulo, data').order('criado_em', { ascending: false }).limit(200),
      sb.from('receitas').select('id, nome').order('nome').limit(500),
      sb.from('pecas').select('id, nome').eq('rascunho', false).is('saiu_em', null).limit(500),
      sb.from('pendencias').select('id, nome').order('criado_em', { ascending: false }).limit(200),
      sb.from('pessoas').select('id, nome').order('nome').limit(1000),
      sb.from('lugares').select('id, nome').order('nome').limit(1000),
      sb.from('desejos').select('id, nome').order('nome').limit(500),
      sb.from('titulos').select('id, titulo').order('titulo').limit(1000),
      sb.from('albuns').select('id, titulo').order('titulo').limit(1000),
      sb.from('livros').select('id, titulo').order('titulo').limit(1000),
    ])
    return [
      ...(ev.data ?? []).map(e => { const d = e.inicio ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(e.inicio)) : e.dia_inicio
        return { nome: e.titulo, tipo: 'evento', href: `/?d=${d}&v=dia` } }),
      ...(tf.data ?? []).map(t => ({ nome: t.titulo, tipo: 'tarefa', href: t.data ? `/?d=${t.data}&v=dia` : '/' })),
      ...(rc.data ?? []).map(r => ({ nome: r.nome, tipo: 'receita', href: `/receitas?r=${r.id}` })),
      ...(pc.data ?? []).map(p => ({ nome: p.nome, tipo: 'peça', href: `/guarda-roupa?peca=${p.id}` })),
      ...(pd.data ?? []).map(p => ({ nome: p.nome, tipo: 'pendência', href: `/casa?p=${p.id}` })),
      ...(ps.data ?? []).map(p => ({ nome: p.nome, tipo: 'pessoa', href: `/pessoas?p=${p.id}` })),
      ...(lg.data ?? []).map(l => ({ nome: l.nome, tipo: 'lugar', href: `/lugares?l=${l.id}` })),
      ...(ds.data ?? []).map(d => ({ nome: d.nome, tipo: 'wishlist', href: `/wishlist?i=${d.id}` })),
      ...(fl.data ?? []).map(f => ({ nome: f.titulo, tipo: 'filme/série', href: `/filmes?t=${f.id}` })),
      ...(al.data ?? []).map(a => ({ nome: a.titulo, tipo: 'álbum', href: `/musica?a=${a.id}` })),
      ...(lv.data ?? []).map(l => ({ nome: l.titulo, tipo: 'livro', href: `/livros?l=${l.id}` })),
    ]
  })
  return [
    ...linhas<{ id: string; titulo: string }>('notas').map(n => ({ nome: n.titulo || 'Sem título', tipo: 'nota', href: `/anotacoes?n=${n.id}` })),
    ...linhas<{ id: string; titulo: string }>('artigos').map(a => ({ nome: a.titulo || 'Sem título', tipo: 'artigo', href: `/anotacoes?a=${a.id}` })),
    ...[...new Set(linhas<{ data: string }>('registros').map(r => r.data))].sort().reverse().map(d => ({ nome: d.split('-').reverse().join('/'), tipo: 'diário', href: `/diario?d=${d}` })),
    ...(deFora ?? []),
  ]
}

export function Formatado({ x }: { x: string }) {
  return <>{pedacos(x).map((p, i) => p.href ? <Link key={i} href={p.href} className="arroba" onClick={e => e.stopPropagation()}>{p.x}</Link>
    : p.url ? <a key={i} href={p.url} target="_blank" rel="noreferrer" className="link-ed" onClick={e => e.stopPropagation()}>{p.x}</a>
    : p.b ? <strong key={i}>{p.x}</strong> : p.i ? <em key={i}>{p.x}</em> : p.s ? <s key={i}>{p.x}</s> : p.m ? <mark key={i}>{p.x}</mark> : p.x)}</>
}

export function Editor({ blocos, mudar, semFoto }: { blocos: Bloco[]; mudar: (b: Bloco[]) => void; semFoto?: boolean }) {
  const { avisar } = useItens()
  const lista = blocos.length ? blocos : [{ id: 'primeiro', t: 'p' as const, x: '' }]
  const [foco, setFoco] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ tipo: '/' | '@'; id: string; de: number } | null>(null)
  const cursor = useRef<number | null>(null)
  const campos = useRef(new Map<string, HTMLTextAreaElement>())
  const arquivo = useRef<HTMLInputElement>(null)
  const citaveis = useCitaveis()
  const [sel, setSel] = useState<string | null>(null) // bloco com trecho selecionado: mostra a barra flutuante
  const [arrasto, setArrasto] = useState<{ id: string; alvo: number } | null>(null)
  const ultimoFoco = useRef<string | null>(null)

  useEffect(() => {
    const c = foco ? campos.current.get(foco) : null
    if (!c) return
    if (document.activeElement !== c) c.focus()
    if (cursor.current != null) { c.setSelectionRange(cursor.current, cursor.current); cursor.current = null }
    // Modo foco: a linha em que você escreve fica no meio da tela, como numa máquina de escrever.
    if (ultimoFoco.current !== foco) { ultimoFoco.current = foco; if (document.documentElement.classList.contains('modo-foco')) c.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  })

  const ir = (id: string, pos?: number) => { cursor.current = pos ?? lista.find(b => b.id === id)?.x.length ?? 0; setFoco(id) }
  const trocar = (id: string, b: Partial<Bloco>) => mudar(lista.map(x => x.id === id ? { ...x, ...b } : x))
  const inserirDepois = (id: string, novos: Bloco[]) => { const i = lista.findIndex(b => b.id === id); mudar([...lista.slice(0, i + 1), ...novos, ...lista.slice(i + 1)]) }

  const digitar = (b: Bloco, c: HTMLTextAreaElement) => {
    const x = c.value, pos = c.selectionStart
    const atalho = b.t === 'p' ? atalhoDeBloco(x) : null
    if (atalho?.t === 'div') { const n = blocoVazio(); mudar(lista.flatMap(y => y.id === b.id ? [{ ...y, t: 'div' as const, x: '' }, n] : [y])); return ir(n.id, 0) }
    if (atalho) { cursor.current = atalho.x.length; return trocar(b.id, atalho) }
    trocar(b.id, { x })
    if (x === '/') setMenu({ tipo: '/', id: b.id, de: 0 })
    else if (x[pos - 1] === '@' && (pos === 1 || /\s/.test(x[pos - 2]))) setMenu({ tipo: '@', id: b.id, de: pos - 1 })
    else if (menu && (menu.tipo === '/' || x[menu.de] !== '@' || pos <= menu.de)) setMenu(null)
  }

  const tecla = (b: Bloco, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const c = e.currentTarget
    if (e.key === 'Escape') return setMenu(null)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (!b.x && ['li', 'num', 'todo', 'cit'].includes(b.t)) return trocar(b.id, { t: 'p' })
      const n = blocoVazio(['li', 'num', 'todo'].includes(b.t) ? b.t : 'p')
      n.x = b.x.slice(c.selectionEnd)
      const i = lista.findIndex(y => y.id === b.id)
      mudar([...lista.slice(0, i), { ...b, x: b.x.slice(0, c.selectionStart) }, n, ...lista.slice(i + 1)])
      return ir(n.id, 0)
    }
    const i = lista.findIndex(y => y.id === b.id)
    if (e.key === 'Backspace' && c.selectionStart === 0 && c.selectionEnd === 0) {
      if (b.t !== 'p') { e.preventDefault(); cursor.current = 0; return trocar(b.id, { t: 'p' }) }
      const ant = lista[i - 1]
      if (!ant) return
      e.preventDefault()
      if (ant.t === 'div' || ant.t === 'foto') return b.x ? mudar(lista.filter(y => y.id !== ant.id)) : (mudar(lista.filter(y => y.id !== b.id)), setFoco(null))
      mudar(lista.filter(y => y.id !== b.id).map(y => y.id === ant.id ? { ...y, x: ant.x + b.x } : y))
      return ir(ant.id, ant.x.length)
    }
    if (e.key === 'ArrowUp' && c.selectionStart === 0 && lista[i - 1]) { e.preventDefault(); ir(lista[i - 1].id) }
    if (e.key === 'ArrowDown' && c.selectionStart === b.x.length && lista[i + 1]) { e.preventDefault(); ir(lista[i + 1].id, 0) }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); marcar(e.key === 'b' ? '**' : '*') }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); linkar() }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); marcar('~~') }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'h' || e.key === 'H')) { e.preventDefault(); marcar('==') }
  }

  const marcar = (m: string, fim = m) => {
    const b = lista.find(y => y.id === foco), c = foco ? campos.current.get(foco) : null
    if (!b || !c) return avisar('Toque num texto e selecione o trecho')
    const [de, ate] = [c.selectionStart, c.selectionEnd]
    cursor.current = de === ate ? de + m.length : ate + m.length + fim.length
    trocar(b.id, { x: b.x.slice(0, de) + m + b.x.slice(de, ate) + fim + b.x.slice(ate) }); setSel(null)
  }
  const linkar = () => {
    const url = prompt('Link (https://…)')?.trim()
    if (!url) return
    marcar('[', `](${/^https?:\/\//.test(url) ? url : `https://${url}`})`)
  }

  // Arrastar pela alça: vale para mouse e dedo (pointer events), sem biblioteca.
  const arrastar = (id: string, e: React.PointerEvent) => {
    e.preventDefault()
    const inicio = lista.findIndex(b => b.id === id)
    let alvo = inicio
    setArrasto({ id, alvo })
    const mover = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-bl]')
      if (!el) return
      const r = el.getBoundingClientRect(), j = lista.findIndex(b => b.id === el.dataset.bl)
      alvo = ev.clientY > r.top + r.height / 2 ? j + 1 : j
      setArrasto({ id, alvo })
    }
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar)
      setArrasto(null)
      if (alvo === inicio || alvo === inicio + 1) return
      const copia = lista.filter(b => b.id !== id)
      copia.splice(alvo > inicio ? alvo - 1 : alvo, 0, lista[inicio]); mudar(copia)
    }
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar)
  }

  const escolherTipo = (id: string, t: TipoBloco) => {
    setMenu(null)
    const b = lista.find(y => y.id === id)
    if (!b) return
    const x = b.x === '/' ? '' : b.x
    if (t === 'foto') { trocar(id, { x }); setFoco(id); return arquivo.current?.click() }
    if (t === 'div') { const n = blocoVazio(); mudar(lista.flatMap(y => y.id === id ? [{ ...y, x }, { ...blocoVazio('div') }, n] : [y]).filter(y => !(y.id === id && !x))); return ir(n.id, 0) }
    cursor.current = x.length; trocar(id, { t, x }); setFoco(id)
  }

  const citar = (c: Citavel) => {
    const b = lista.find(y => y.id === menu!.id)
    setMenu(null)
    if (!b) return
    const campo = campos.current.get(b.id), ate = campo ? campo.selectionStart : b.x.length
    const marca = `@[${c.nome.replace(/[[\]]/g, '')}](${c.href}) `
    cursor.current = menu!.de + marca.length
    trocar(b.id, { x: b.x.slice(0, menu!.de) + marca + b.x.slice(Math.max(ate, menu!.de + 1)) }); setFoco(b.id)
  }

  const porFoto = async (a: File) => {
    try {
      const caminho = await guardarFoto(a)
      const alvo = lista.find(y => y.id === foco) ?? lista[lista.length - 1]
      inserirDepois(alvo.id, [{ ...blocoVazio('foto'), x: caminho }, blocoVazio()])
    } catch { avisar('A foto não abriu.') }
  }

  const mover = (n: number) => {
    const i = lista.findIndex(y => y.id === foco), j = i + n
    if (i < 0 || !lista[j]) return
    const copia = [...lista]; [copia[i], copia[j]] = [copia[j], copia[i]]; mudar(copia)
  }
  const tirar = (id: string) => { mudar(lista.filter(y => y.id !== id)); setFoco(null) }
  const adicionar = () => {
    const ultimo = lista[lista.length - 1]
    if (ultimo.t === 'p' && !ultimo.x) return ir(ultimo.id, 0)
    const n = blocoVazio(); mudar([...lista, n]); ir(n.id, 0)
  }
  const comMenu = (tipo: '/' | '@') => {
    const b = lista.find(y => y.id === foco)
    if (!b) return avisar('Toque numa linha primeiro')
    const pos = campos.current.get(b.id)?.selectionStart ?? b.x.length
    if (tipo === '/') return setMenu({ tipo, id: b.id, de: 0 })
    const antes = b.x.slice(0, pos), espaco = antes && !/\s$/.test(antes) ? ' ' : ''
    cursor.current = pos + espaco.length + 1
    trocar(b.id, { x: antes + espaco + '@' + b.x.slice(pos) })
    setMenu({ tipo, id: b.id, de: pos + espaco.length })
  }

  const termo = menu?.tipo === '@' ? semAcento((lista.find(b => b.id === menu.id)?.x ?? '').slice(menu.de + 1).split('\n')[0]) : ''
  const achados = menu?.tipo === '@' ? citaveis.filter(c => semAcento(c.nome).includes(termo)).slice(0, 8) : []
  let num = 0
  const c = contar(lista)

  return (
    <>
      <div className="ed-blocos pautado">
        {lista.map((b, i) => {
          num = b.t === 'num' ? num + 1 : 0
          return (
            <div key={b.id} data-bl={b.id} className={`bl bl-${b.t}${arrasto?.id === b.id ? ' arrastando' : ''}${arrasto && arrasto.alvo === i ? ' cai-antes' : ''}${arrasto && arrasto.alvo === i + 1 && i === lista.length - 1 ? ' cai-depois' : ''}`}>
              <button type="button" className="bl-alca" aria-label="Arrastar o bloco" title="Arrastar" onPointerDown={e => arrastar(b.id, e)}><GripVertical size={15} /></button>
              {b.t === 'div' ? <button type="button" className="divisor" onClick={() => confirm('Tirar o divisor?') && tirar(b.id)} aria-label="Divisor" />
                : b.t === 'foto' ? <Foto caminho={b.x} tirar={() => confirm('Tirar esta foto?') && tirar(b.id)} />
                : <>
                  {b.t === 'todo' && <input type="checkbox" checked={Boolean(b.ok)} onChange={e => trocar(b.id, { ok: e.target.checked })} aria-label="Feito" />}
                  {b.t === 'num' && <span className="num">{num}.</span>}
                  {foco === b.id
                    ? <textarea ref={c => { if (c) campos.current.set(b.id, c); else campos.current.delete(b.id) }} className="auto" rows={1} value={b.x} autoFocus
                        onChange={e => digitar(b, e.currentTarget)} onKeyDown={e => tecla(b, e)} aria-label="Bloco de texto"
                        onSelect={e => setSel(e.currentTarget.selectionStart !== e.currentTarget.selectionEnd ? b.id : null)} onBlur={() => setSel(null)} />
                    : <div className={`vista${b.ok ? ' feito' : ''}`} tabIndex={0} onClick={() => ir(b.id)} onFocus={() => ir(b.id)}>
                        {b.x ? <Formatado x={b.x} /> : <span className="dica">{lista.length === 1 ? 'Escreva. / para blocos, @ para citar um item' : ''}</span>}</div>}
                </>}
              {sel === b.id && foco === b.id && <div className="ed-flutua" onMouseDown={e => e.preventDefault()} onPointerDown={e => e.preventDefault()}>
                <button type="button" onClick={() => marcar('**')} aria-label="Negrito" title="Negrito (Ctrl+B)"><b>N</b></button>
                <button type="button" onClick={() => marcar('*')} aria-label="Itálico" title="Itálico (Ctrl+I)"><Italic size={15} /></button>
                <button type="button" onClick={() => marcar('~~')} aria-label="Riscado" title="Riscado (Ctrl+Shift+X)"><Strikethrough size={15} /></button>
                <button type="button" onClick={() => marcar('==')} aria-label="Marca-texto" title="Marca-texto (Ctrl+Shift+H)"><Highlighter size={15} /></button>
                <button type="button" onClick={linkar} aria-label="Link" title="Link (Ctrl+K)"><Link2 size={15} /></button>
              </div>}
              {menu?.id === b.id && <div className="menu" onMouseDown={e => e.preventDefault()}>
                {menu.tipo === '/' ? TIPOS.filter(([t]) => !(semFoto && t === 'foto')).map(([t, nome, Icone, atalho]) =>
                    <button type="button" key={t} onClick={() => escolherTipo(b.id, t)}><Icone size={16} />{nome}<small>{atalho}</small></button>)
                  : achados.length ? achados.map(c => <button type="button" key={c.tipo + c.href + c.nome} onClick={() => citar(c)}>{c.nome}<small>{c.tipo}</small></button>)
                  : <span className="dica">Nada com esse nome</span>}
                <button type="button" onClick={() => setMenu(null)}><small>Fechar</small></button>
              </div>}
            </div>
          )
        })}
        <button type="button" className="fim-blocos" onClick={adicionar} aria-label="Escrever no fim" />
      </div>
      <input ref={arquivo} type="file" accept="image/*" hidden onChange={e => { const a = e.target.files?.[0]; if (a) porFoto(a); e.target.value = '' }} />
      <div className="ed-barra" onMouseDown={e => e.preventDefault()}>
        <button type="button" onClick={() => comMenu('/')} title="Tipo do bloco" aria-label="Tipo do bloco"><Plus size={17} /></button>
        <button type="button" onClick={() => comMenu('@')} title="Citar" aria-label="Citar um item"><AtSign size={17} /></button>
        <button type="button" onClick={() => marcar('**')} title="Negrito" aria-label="Negrito"><b>N</b></button>
        <button type="button" onClick={() => marcar('*')} title="Itálico" aria-label="Itálico"><Italic size={17} /></button>
        {!semFoto && <button type="button" onClick={() => arquivo.current?.click()} title="Foto" aria-label="Foto"><Imagem size={17} /></button>}
        <button type="button" onClick={() => mover(-1)} title="Subir o bloco" aria-label="Subir o bloco"><ArrowUp size={17} /></button>
        <button type="button" onClick={() => mover(1)} title="Descer o bloco" aria-label="Descer o bloco"><ArrowDown size={17} /></button>
        <button type="button" onClick={() => foco && tirar(foco)} title="Apagar o bloco" aria-label="Apagar o bloco"><Trash2 size={17} /></button>
        <span className="ed-conta">{c.palavras} {c.palavras === 1 ? 'palavra' : 'palavras'} · {c.minutos} min</span>
      </div>
    </>
  )
}

/** Só aparece na impressão (PDF). */
export function Impresso({ titulo, blocos, refs = [] }: { titulo: string; blocos: Bloco[]; refs?: Ref[] }) {
  return (
    <article className="imprimir">
      <h1>{titulo}</h1>
      {blocos.map(b => b.t === 'div' ? <hr key={b.id} /> : b.t === 'h' ? <h2 key={b.id}><Formatado x={b.x} /></h2>
        : b.t === 'cit' ? <blockquote key={b.id}><Formatado x={b.x} /></blockquote>
        : b.t === 'foto' ? <Foto key={b.id} caminho={b.x} />
        : <p key={b.id} className={b.t}>{b.t === 'li' ? '• ' : b.t === 'todo' ? (b.ok ? '☒ ' : '☐ ') : b.t === 'num' ? '– ' : ''}<Formatado x={b.x} /></p>)}
      {refs.length > 0 && <><h2>Referências</h2><ol>{refs.map((r, i) => <li key={i}>{[r.titulo, r.autor, r.link].filter(Boolean).join('. ')}</li>)}</ol></>}
    </article>
  )
}

export function baixar(nome: string, dados: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([dados], { type: tipo }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
