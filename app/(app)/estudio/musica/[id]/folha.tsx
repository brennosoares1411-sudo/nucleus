'use client'
// Estúdio · a folha da letra: calma, dividida nos blocos. Cifra e Sílabas são camadas; Rascunho e Versões abrem numa gaveta.
import { useEffect, useOptimistic, useRef, useState } from 'react'
import { History, NotebookPen, RotateCcw, Trash2, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { lerLinha, linhasDe } from '@/lib/chordpro'
import { diffPalavras, resumoDiff } from '@/lib/diff-palavras'
import { fotoDaLetra, letraDoBloco, SESSAO_MS, textoDaFoto, TIPOS_BLOCO, type TipoBloco } from '@/lib/estudio'
import { mediana, metrica } from '@/lib/silabas'
import type { Bloco, Versao } from '../../dados'
import { alternarElisao, apagarVersao, fecharSessao, marcarVersao, restaurarVersao, salvarLetra, salvarRascunho } from '../../acoes-letra'
import { corDoTipo } from './estrutura'

const INSTRUMENTAIS = new Set(['intro', 'instr', 'drop', 'outro'])
const QUANDO = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function Folha({ musicaId, blocos, versoes, rascunho, sel, escolher }: { musicaId: string; blocos: Bloco[]; versoes: Versao[]; rascunho: string; sel: string | null; escolher: (id: string) => void }) {
  const { rodar } = useRodar()
  const [cifra, setCifra] = useState(true)
  const [sil, setSil] = useState(false)
  const [gaveta, setGaveta] = useState<null | 'ras' | 'ver'>(null)
  const [letras, mudarLetra] = useOptimistic(new Map(blocos.map(b => [b.id, b.letra])), (m, [id, l]: [string, string]) => new Map(m).set(id, l))
  const comLetra = blocos.map(b => ({ ...b, letra: letras.get(b.id) ?? b.letra }))

  // sessão de escrita: 10 min sem salvar a letra, ou sair da página, guarda uma versão automática (o servidor ignora se nada mudou)
  const sujo = useRef(false), relogio = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fechar = () => { if (sujo.current) { sujo.current = false; void fecharSessao(musicaId) } }
  useEffect(() => {
    const sair = () => { if (document.visibilityState === 'hidden') fechar() }
    document.addEventListener('visibilitychange', sair)
    return () => { document.removeEventListener('visibilitychange', sair); if (relogio.current) clearTimeout(relogio.current); fechar() }
  }, [musicaId]) // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = (b: Bloco, texto: string) => {
    if (texto === (letras.get(b.id) ?? b.letra)) return
    rodar(async () => { mudarLetra([b.id, texto]); return salvarLetra(b.id, texto) }, undefined, () => {
      sujo.current = true
      if (relogio.current) clearTimeout(relogio.current)
      relogio.current = setTimeout(fechar, SESSAO_MS)
    })
  }

  return (
    <div className="folha">
      <div className="ferr">
        <div className="camadas" role="group" aria-label="Camadas">
          <button aria-pressed={cifra} onClick={() => setCifra(!cifra)}>Cifra</button>
          <button aria-pressed={sil} onClick={() => setSil(!sil)}>Sílabas</button>
        </div>
        <div className="acoes">
          <button className={gaveta === 'ras' ? 'on' : ''} onClick={() => setGaveta(gaveta === 'ras' ? null : 'ras')}><NotebookPen size={15} /> Rascunho</button>
          <button className={gaveta === 'ver' ? 'on' : ''} onClick={() => setGaveta(gaveta === 'ver' ? null : 'ver')}><History size={15} /> Versões</button>
        </div>
      </div>

      <div className={`letra${cifra ? '' : ' sem-cifra'}`}>
        {comLetra.map(b => <BlocoLetra key={b.id} b={b} todos={comLetra} sil={sil} sel={sel === b.id} escolher={() => escolher(b.id)} salvar={t => salvar(b, t)}
          elisao={(linha, i) => rodar(() => alternarElisao(b.id, linha, i))} />)}
      </div>

      <aside className={`gaveta${gaveta ? ' on' : ''}`} aria-hidden={!gaveta}>
        <div className="gaveta-cab"><b className="est-rot">{gaveta === 'ver' ? 'Versões da letra' : 'Rascunho desta música'}</b>
          <button className="btn-mes" onClick={() => setGaveta(null)} aria-label="Fechar"><X size={16} /></button></div>
        {gaveta === 'ras' && <Rascunho musicaId={musicaId} inicial={rascunho} />}
        {gaveta === 'ver' && <Versoes musicaId={musicaId} versoes={versoes} agora={textoDaFoto(fotoDaLetra(comLetra))} />}
      </aside>
    </div>
  )
}

function BlocoLetra({ b, todos, sil, sel, escolher, salvar, elisao }: { b: Bloco; todos: Bloco[]; sil: boolean; sel: boolean; escolher: () => void; salvar: (t: string) => void; elisao: (linha: string, i: number) => void }) {
  const [editando, setEditando] = useState(false)
  const [rascunho, setRascunho] = useState('')
  const [aberta, setAberta] = useState<number | null>(null)
  const origem = b.repete_de ? todos.find(x => x.id === b.repete_de && !x.repete_de) : undefined
  const letra = letraDoBloco(b, todos)
  const linhas = letra ? linhasDe(letra) : []
  const ms = linhas.map(l => l.trim() ? metrica(l, b.elisoes?.[l.slice(0, 500)] ?? origem?.elisoes?.[l.slice(0, 500)] ?? []) : null)
  const meio = mediana(ms.filter(Boolean).map(m => m!.poeticas))
  const nome = TIPOS_BLOCO[b.tipo as TipoBloco]?.[0] ?? ''
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { if (sel) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [sel])

  const editar = () => { if (origem) return; setRascunho(b.letra); setEditando(true); escolher() }
  const pronto = () => { setEditando(false); salvar(rascunho.replace(/\s+$/, '')) }

  return (
    <section ref={ref} className={`bloco-l${origem ? ' repete' : ''}${sel ? ' sel' : ''}`} style={{ '--bc': corDoTipo(b.tipo) } as React.CSSProperties}>
      <header><span className="bl-nome">{b.nome}</span>
        <span className="est-cont">{origem ? `repete: ${origem.nome} · mudou lá, muda aqui` : `${nome !== b.nome ? `${nome} · ` : ''}${b.compassos} compassos`}</span></header>
      {editando
        ? <textarea className="letra-ed" autoFocus value={rascunho} onChange={e => setRascunho(e.target.value)} onBlur={pronto} rows={Math.max(3, rascunho.split('\n').length + 1)}
          onKeyDown={e => { if (e.key === 'Escape') { setEditando(false) } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) pronto() }}
          placeholder={'Uma linha por verso.\nAcorde entre colchetes antes da sílaba: [Am]A cidade apaga a [F]luz'} aria-label={`Letra de ${b.nome}`} />
        : !linhas.length
          ? <button className="letra-vazia" onClick={editar}>{INSTRUMENTAIS.has(b.tipo) ? 'instrumental · tocar para escrever mesmo assim' : 'Escreva a letra deste bloco…'}</button>
          : <div className="linhas" onClick={e => { if (!(e.target as HTMLElement).closest('.contagem, .divisao')) editar() }} role={origem ? undefined : 'button'} tabIndex={origem ? -1 : 0}
            onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) editar() }}>
            {linhas.map((l, i) => {
              const m = ms[i]
              if (!m) return <div key={i} className="linha-l vazia" />
              return (
                <div key={i}>
                  <div className="linha-l">
                    <div className="texto-l">{lerLinha(l).map((s, k) => <span key={k} className="seg">{s.acorde && <span className="ac">{s.acorde}</span>}{s.texto || (s.acorde ? '\u2003' : '')}</span>)}</div>
                    {sil && <button className={`contagem${Math.abs(m.poeticas - meio) >= 3 ? ' fora' : ''}`} onClick={() => setAberta(aberta === i ? null : i)}
                      title="Sílabas poéticas (gramaticais). Tocar mostra a divisão."><b>{m.poeticas}</b> ({m.gramaticais})</button>}
                  </div>
                  {sil && aberta === i && <div className="divisao">
                    {m.partes.map(p => (
                      <span key={p.i}>{p.silabas.map((s, k) => k === p.silabas.length - 1 && (p.junta || (m.partes[p.i + 1] && podeJuntar(p.palavra, m.partes[p.i + 1].palavra)))
                        ? <button key={k} className={`el${p.junta ? '' : ' desfeita'}`} disabled={Boolean(origem)} onClick={() => elisao(l.slice(0, 500), p.i)} title={p.junta ? 'Tocar desfaz a junção' : 'Tocar junta de novo'}>{s}{p.junta ? '‿' : '·'}</button>
                        : <span key={k}>{s}{k < p.silabas.length - 1 ? '-' : ''}</span>)}{' '}</span>
                    ))}
                    <span className="suave">→ <b>{m.poeticas} poéticas</b> (para na última tônica{m.atonasFinais ? `, sem ${m.atonasFinais === 1 ? 'a átona' : `as ${m.atonasFinais} átonas`} do fim` : ''}) · {m.gramaticais} gramaticais</span>
                  </div>}
                </div>
              )
            })}
          </div>}
    </section>
  )
}
const podeJuntar = (a: string, b: string) => /[aeiouáéíóúâêôãõàü]$/i.test(a) && /^h?[aeiouáéíóúâêôàü]/i.test(b)

function Rascunho({ musicaId, inicial }: { musicaId: string; inicial: string }) {
  const [t, setT] = useState(inicial)
  const [estado, setEstado] = useState<'' | 'salvando' | 'salvo' | string>('')
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultimo = useRef(inicial)
  const gravar = async (v: string) => {
    if (v === ultimo.current) return
    setEstado('salvando'); const r = await salvarRascunho(musicaId, v)
    if (r.erro) setEstado(r.erro); else { ultimo.current = v; setEstado('salvo') }
  }
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current) }, [])
  return (
    <div className="rascunho">
      <textarea value={t} onChange={e => { setT(e.target.value); if (espera.current) clearTimeout(espera.current); const v = e.target.value; espera.current = setTimeout(() => gravar(v), 1200) }}
        onBlur={() => gravar(t)} placeholder="Ideias soltas, frases, rimas que talvez entrem, o conceito da música…" aria-label="Rascunho" />
      <span className="est-dica">{estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? 'Salvo.' : estado || 'Salva sozinho. Fica só nesta música.'}</span>
    </div>
  )
}

function Versoes({ musicaId, versoes, agora }: { musicaId: string; versoes: Versao[]; agora: string }) {
  const { rodar, ocupado } = useRodar()
  const [sel, setSel] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const v = versoes.find(x => x.id === sel)
  const d = v ? diffPalavras(textoDaFoto(v.foto), agora) : null
  const r = d ? resumoDiff(d) : null
  return (
    <div className="versoes">
      <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => marcarVersao(musicaId, nome), 'Versão marcada.', () => setNome('')) }}>
        <input className="mu-in" value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome desta versão (ex.: antes do refrão novo)" maxLength={80} />
        <button className="botao secundario" disabled={ocupado || !nome.trim()}>Marcar</button>
      </form>
      {!versoes.length ? <p className="est-dica">Ainda não há versões. Elas são guardadas sozinhas a cada sessão de escrita (10 min parado ou ao sair) e quando você marca uma.</p>
        : <ul className="versoes-lista">{versoes.map(x => (
          <li key={x.id}><button className={sel === x.id ? 'on' : ''} onClick={() => setSel(sel === x.id ? null : x.id)}>
            <span className={x.nome ? 'nome' : 'auto'}>{x.nome ?? 'automática'}</span><span className="suave">{QUANDO.format(new Date(x.criada_em))}</span></button></li>
        ))}</ul>}
      {v && d && <div className="diff">
        <div className="est-bts" style={{ justifyContent: 'space-between' }}>
          <span className="est-dica" style={{ margin: 0 }}>{r!.saiu || r!.entrou ? `De lá para agora: −${r!.saiu} +${r!.entrou} palavras` : 'Igual à letra de agora.'}</span>
          <span className="est-bts">
            <button className="btn-mes texto" disabled={ocupado} onClick={() => confirm('Voltar a letra para esta versão? A letra de agora vira uma versão automática antes.') && rodar(() => restaurarVersao(v.id), 'Letra restaurada.')}><RotateCcw size={14} /> Restaurar</button>
            <button className="btn-mes" disabled={ocupado} aria-label="Apagar esta versão" onClick={() => confirm('Apagar esta versão?') && rodar(() => apagarVersao(v.id), 'Versão apagada.', () => setSel(null))}><Trash2 size={14} /></button>
          </span>
        </div>
        <div className="diff-texto">{d.map((p, i) => p.tipo === 'igual' ? <span key={i}>{p.texto}</span> : p.tipo === 'saiu' ? <del key={i}>{p.texto}</del> : <ins key={i}>{p.texto}</ins>)}</div>
      </div>}
    </div>
  )
}
