'use client'
// Revisar: um cartão por vez. Direita (ou →) mantém, esquerda (ou ←) apaga. O apagar espera uns segundos para dar tempo do "Desfazer".
// O cartão é editável: tudo o que a ficha tem (grupos, ele/ela, família e todos os campos). Editar conta como manter: salva e passa.
// A família grava na hora (como na ficha); o resto grava ao seguir.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useItens } from '../itens'
import { proximoAniversario } from '@/lib/mundo'
import type { Grupo } from '@/lib/familia'
import { dm } from '../mundo-comum'
import { revisarPessoa, type MudancaRevisao } from './acoes'
import { Familia, type Pessoa } from './tela'
import { NovoGrupo } from './extras'

// Quem tem mais coisa anotada vem por último: as primeiras centenas são decisões rápidas.
const peso = (p: Pessoa) => [p.aniversario, p.gostos, p.como_conheci, p.visto, p.grupos.length, p.sexo, p.apelido, p.datas.length ? 1 : null, p.lembrar_dias].filter(Boolean).length
const ESPERA = 5000
const SEM = '\u0000sem' // filtro "sem grupo"
const CAMPOS = ['nome', 'apelido', 'aniversario', 'cidade', 'instagram', 'sexo', 'telefone', 'email', 'como_conheci', 'gostos', 'lembrar_dias'] as const
type Campo = typeof CAMPOS[number]
type Form = Record<Campo, string> & { grupos: string[]; datas: { nome: string; data: string }[] }

const valor = (p: Pessoa, k: Campo) => p[k] == null ? '' : String(p[k])
const formDe = (p: Pessoa): Form => ({ ...Object.fromEntries(CAMPOS.map(k => [k, valor(p, k)])) as Record<Campo, string>, grupos: p.grupos, datas: p.datas })
function diferenca(p: Pessoa, f: Form): MudancaRevisao | null {
  const m: MudancaRevisao = {}
  for (const k of CAMPOS) { const v = f[k].trim(); if (v !== valor(p, k) && !(k === 'nome' && !v)) m[k] = v }
  if (f.grupos.join() !== p.grupos.join()) m.grupos = f.grupos
  if (JSON.stringify(f.datas) !== JSON.stringify(p.datas)) m.datas = f.datas
  return Object.keys(m).length ? m : null
}
const interativo = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest('input, textarea, select, button, a, label, [data-sem-arrastar]'))

export function Revisar({ pessoas, grupos: todosGrupos, hoje, comPresente }: { pessoas: Pessoa[]; grupos: Grupo[]; hoje: string; comPresente: Set<string> }) {
  const { avisar } = useItens()
  const router = useRouter()
  // O que mudou nesta sessão fica aqui (a lista do servidor só recarrega ao sair da aba).
  const [mud, setMud] = useState<Record<string, Partial<Pessoa>>>({})
  const [apagados, setApagados] = useState<Set<string>>(new Set())
  const todas = useMemo(() => pessoas.filter(p => !apagados.has(p.id)).map(p => mud[p.id] ? { ...p, ...mud[p.id] } : p), [pessoas, mud, apagados])
  const porId = useMemo(() => new Map(todas.map(p => [p.id, p])), [todas])
  const grupos = useMemo(() => todosGrupos.map(g => [g, todas.filter(p => p.grupos.includes(g.id)).length] as const).filter(([, n]) => n > 0), [todas, todosGrupos])

  const [filtro, setFiltro] = useState('')
  const montar = (f: string) => {
    const l = f === '' ? todas.filter(p => !p.revisada).sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome))
      : todas.filter(p => f === SEM ? !p.grupos.length : p.grupos.includes(f)).sort((a, b) => Number(Boolean(a.revisada)) - Number(Boolean(b.revisada)) || a.nome.localeCompare(b.nome))
    return l.map(p => p.id)
  }
  const [fila, setFila] = useState(() => montar(''))
  const [feitas, setFeitas] = useState(0)
  const [desfazer, setDesfazer] = useState<Pessoa | null>(null)
  const pendente = useRef<{ p: Pessoa; t: ReturnType<typeof setTimeout> } | null>(null)
  const p = fila.map(id => porId.get(id)).find(Boolean)

  const confirmarPendente = () => {
    const x = pendente.current
    if (!x) return
    clearTimeout(x.t); pendente.current = null; setDesfazer(null)
    setApagados(s => new Set(s).add(x.p.id))
    revisarPessoa(x.p.id, false).then(r => r.erro && avisar(r.erro))
  }
  const decidir = (manter: boolean, m: MudancaRevisao | null = null) => {
    if (!p) return
    confirmarPendente()
    setFila(f => f.filter(id => id !== p.id)); setFeitas(n => n + 1)
    if (!manter) { pendente.current = { p, t: setTimeout(confirmarPendente, ESPERA) }; setDesfazer(p); return }
    // Na hora: o cartão some e o que foi editado já vale para os próximos.
    const { grupos: gs, datas, lembrar_dias, ...campos } = m ?? {}
    const antes = mud[p.id]
    setMud(x => ({ ...x, [p.id]: { ...x[p.id], ...Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v || null])), ...(gs ? { grupos: gs } : {}), ...(datas ? { datas } : {}),
      ...(lembrar_dias !== undefined ? { lembrar_dias: Number(lembrar_dias) || null } : {}), revisada: true } }))
    revisarPessoa(p.id, true, m ?? undefined).then(r => {
      // Não gravou: desfaz aqui e devolve o cartão para o começo da fila (o que foi editado se perde; o aviso diz quem foi).
      if (r.erro) {
        setMud(x => ({ ...x, [p.id]: antes ?? {} })); setFila(f => [p.id, ...f.filter(id => id !== p.id)]); setFeitas(n => n - 1)
        return avisar(`${p.nome} não foi salvo: ${r.erro}`)
      }
    })
  }
  const voltar = () => {
    const x = pendente.current
    if (!x) return
    clearTimeout(x.t); pendente.current = null; setDesfazer(null)
    setFila(f => [x.p.id, ...f]); setFeitas(n => n - 1)
  }
  const trocarFiltro = (f: string) => { confirmarPendente(); setFiltro(f); setFila(montar(f)); setFeitas(0) }

  // Ao sair da aba: grava o apagar que estava esperando e atualiza a lista do mural.
  useEffect(() => () => { confirmarPendente(); router.refresh() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const naoRevisadas = todas.filter(x => !x.revisada).length
  const semGrupo = todas.filter(x => !x.grupos.length).length
  return (
    <div className="rv">
      <div className="mu-filtros rv-filtros" role="group" aria-label="O que revisar">
        <button className="mu-filtro" aria-pressed={filtro === ''} onClick={() => trocarFiltro('')}>Não revisadas <small>{naoRevisadas}</small></button>
        {grupos.map(([g, n]) => <button key={g.id} className="mu-filtro" aria-pressed={filtro === g.id} onClick={() => trocarFiltro(g.id)}>{g.nome} <small>{n}</small></button>)}
        <button className="mu-filtro" aria-pressed={filtro === SEM} onClick={() => trocarFiltro(SEM)}>Sem grupo <small>{semGrupo}</small></button>
      </div>
      {p ? <>
        <p className="mu-suave">{fila.length} na fila · {feitas} feitas · arraste ou use ← →</p>
        <Cartao key={p.id} p={p} hoje={hoje} grupos={todosGrupos} todas={todas}
          tem={[p.aniversario && 'aniversário', p.visto && 'encontros', comPresente.has(p.id) && 'presentes', (p.gostos || p.como_conheci) && 'anotações'].filter(Boolean) as string[]}
          decidir={decidir} voltar={voltar} />
      </> : <p className="livre">{filtro === '' ? 'Ninguém para revisar.' : 'Ninguém neste filtro.'} {feitas > 0 && `${feitas} revisadas agora.`}</p>}
      {desfazer && <button className="botao secundario rv-desfazer" onClick={voltar}>Desfazer: {desfazer.nome}</button>}
    </div>
  )
}

type PropsCartao = {
  p: Pessoa; hoje: string; grupos: Grupo[]; todas: Pessoa[]; tem: string[]
  decidir: (manter: boolean, m?: MudancaRevisao | null) => void; voltar: () => void
}
function Cartao({ p, hoje, grupos, todas, tem, decidir, voltar }: PropsCartao) {
  const [f, setF] = useState(() => formDe(p))
  // O que o cartão viu ao abrir. Ligar um parente grava na hora e pode mudar a pessoa (Ele/Ela, Família):
  // isso entra no cartão e na base, para "Salvar e seguir" não desfazer.
  const [base, setBase] = useState(p)
  useEffect(() => {
    const novos = p.grupos.filter(g => !base.grupos.includes(g))
    const sexo = p.sexo !== base.sexo ? p.sexo : undefined
    if (!novos.length && sexo === undefined) return
    setF(x => ({ ...x, grupos: [...x.grupos, ...novos.filter(g => !x.grupos.includes(g))], ...(sexo !== undefined && x.sexo === (base.sexo ?? '') ? { sexo: sexo ?? '' } : {}) }))
    setBase(b => ({ ...b, grupos: [...b.grupos, ...novos], ...(sexo !== undefined ? { sexo } : {}) }))
  }, [p.grupos, p.sexo]) // eslint-disable-line react-hooks/exhaustive-deps
  const [nomeAberto, setNomeAberto] = useState(false)
  const [aberto, setAberto] = useState<'' | 'familia' | 'mais'>('')
  const [dx, setDx] = useState(0)
  const inicio = useRef<number | null>(null)
  const m = diferenca(base, f)
  const set = (k: Campo, v: string) => setF(x => ({ ...x, [k]: v }))
  const alternar = (id: string) => setF(x => ({ ...x, grupos: x.grupos.includes(id) ? x.grupos.filter(g => g !== id) : [...x.grupos, id] }))
  const seguir = () => decidir(true, m)

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (interativo(e.target) && !(e.target instanceof HTMLButtonElement)) return
      if (e.key === 'ArrowRight') seguir()
      else if (e.key === 'ArrowLeft') decidir(false)
      else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) voltar()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  const aniv = f.aniversario ? proximoAniversario(f.aniversario, hoje) : null
  const lado = dx > 60 ? 'manter' : dx < -60 ? 'apagar' : ''
  const nome = f.nome.trim() || p.nome
  const cor = f.grupos.map(id => grupos.find(g => g.id === id)?.cor).find(Boolean)

  return <>
    <div className={`rv-cartao ${lado}`} style={{ transform: `translateX(${dx}px) rotate(${dx / 20}deg)`, transition: inicio.current == null ? 'transform .25s var(--mola)' : 'none' }}
      onPointerDown={e => { if (interativo(e.target) || e.button !== 0) return; inicio.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => inicio.current != null && setDx(e.clientX - inicio.current)}
      onPointerUp={() => { if (inicio.current == null) return; inicio.current = null; if (Math.abs(dx) > 110) { if (dx > 0) seguir(); else decidir(false) } else setDx(0) }}
      onPointerCancel={() => { inicio.current = null; setDx(0) }}>
      <span className="rv-letra titulo" style={cor ? { background: cor, color: '#000' } : undefined}>{nome.split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase()}</span>

      {nomeAberto
        ? <input className="mu-in rv-nome-in titulo" autoFocus value={f.nome} aria-label="Nome" onChange={e => set('nome', e.target.value)}
            onBlur={() => setNomeAberto(false)} onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') { if (e.key === 'Escape') set('nome', p.nome); setNomeAberto(false) } }} />
        : <button className="rv-nome titulo" onClick={() => setNomeAberto(true)} title="Tocar para editar o nome">{nome}</button>}

      <div className="mu-chips">
        {f.instagram && <a className="mu-chip" href={`https://instagram.com/${encodeURIComponent(f.instagram.replace(/^@/, ''))}`} target="_blank" rel="noreferrer">@{f.instagram.replace(/^@/, '')}</a>}
        {aniv && <span className="mu-chip">{dm(aniv.data)}{aniv.idade != null ? ` · ${aniv.idade} anos` : ''}</span>}
        {f.cidade && <span className="mu-chip">{f.cidade}</span>}
      </div>
      {tem.length > 0 && <p className="rv-selo">Tem {tem.join(', ')}</p>}

      <div className="rv-secao" data-sem-arrastar>
        <span className="rv-rot">Grupos</span>
        <div className="mu-chips">
          {grupos.map(g => <button key={g.id} className="mu-filtro" aria-pressed={f.grupos.includes(g.id)} onClick={() => alternar(g.id)}>{g.nome}</button>)}
          <NovoGrupo grupos={grupos} classe="mu-filtro rv-novo" aoCriar={id => setF(x => ({ ...x, grupos: x.grupos.includes(id) ? x.grupos : [...x.grupos, id] }))} />
        </div>
      </div>
      <div className="rv-secao" data-sem-arrastar>
        <span className="rv-rot">Ele ou ela</span>
        <div className="mu-chips">{([['m', 'Ele'], ['f', 'Ela']] as const).map(([v, n]) =>
          <button key={v} className="mu-filtro" aria-pressed={f.sexo === v} onClick={() => set('sexo', f.sexo === v ? '' : v)}>{n}</button>)}</div>
      </div>

      <div className="rv-abas" data-sem-arrastar>
        <button aria-expanded={aberto === 'familia'} onClick={() => setAberto(aberto === 'familia' ? '' : 'familia')}>Família</button>
        <button aria-expanded={aberto === 'mais'} onClick={() => setAberto(aberto === 'mais' ? '' : 'mais')}>Todos os campos</button>
      </div>

      {aberto === 'familia' && <div className="rv-campos rv-familia" data-sem-arrastar><Familia p={todas.find(x => x.id === p.id) ?? p} pessoas={todas} /></div>}

      {aberto === 'mais' && <div className="rv-campos" data-sem-arrastar>
        <div className="mu-grade2">
          <label className="mu-campo"><span>Apelido</span><input className="mu-in" value={f.apelido} onChange={e => set('apelido', e.target.value)} /></label>
          <label className="mu-campo"><span>Aniversário (sem o ano? use 1900)</span><input className="mu-in" type="date" value={f.aniversario} onChange={e => set('aniversario', e.target.value)} /></label>
          <label className="mu-campo"><span>Telefone</span><input className="mu-in" type="tel" value={f.telefone} onChange={e => set('telefone', e.target.value)} /></label>
          <label className="mu-campo"><span>E-mail</span><input className="mu-in" type="email" value={f.email} onChange={e => set('email', e.target.value)} /></label>
          <label className="mu-campo"><span>Instagram</span><input className="mu-in" placeholder="@" value={f.instagram} onChange={e => set('instagram', e.target.value)} /></label>
          <label className="mu-campo"><span>Cidade</span><input className="mu-in" value={f.cidade} onChange={e => set('cidade', e.target.value)} /></label>
          <label className="mu-campo"><span>Lembrar se eu não vir em (dias)</span><input className="mu-in" type="number" min={1} max={730} placeholder="o do grupo, se houver" value={f.lembrar_dias} onChange={e => set('lembrar_dias', e.target.value)} /></label>
        </div>
        <label className="mu-campo"><span>Como conheci</span><textarea className="mu-in" rows={2} placeholder="A história de como vocês se conheceram" value={f.como_conheci} onChange={e => set('como_conheci', e.target.value)} /></label>
        <label className="mu-campo"><span>Gostos e restrições</span><textarea className="mu-in" rows={2} value={f.gostos} onChange={e => set('gostos', e.target.value)} /></label>
        <div className="mu-campo"><span>Outras datas</span>
          {f.datas.map((d, i) => <span key={i} className="mu-em-linha">
            <input className="mu-in" placeholder="Ex.: casamento" value={d.nome} onChange={e => setF(x => ({ ...x, datas: x.datas.map((y, j) => j === i ? { ...y, nome: e.target.value } : y) }))} aria-label="Nome da data" />
            <input className="mu-in" type="date" value={d.data} onChange={e => setF(x => ({ ...x, datas: x.datas.map((y, j) => j === i ? { ...y, data: e.target.value } : y) }))} aria-label="Dia" />
            <button type="button" className="mu-chip" onClick={() => setF(x => ({ ...x, datas: x.datas.filter((_, j) => j !== i) }))} aria-label="Tirar data">×</button></span>)}
          <button type="button" className="mu-chip" style={{ justifySelf: 'start' }} onClick={() => setF(x => ({ ...x, datas: [...x.datas, { nome: '', data: '' }] }))}>+ data</button>
        </div>
      </div>}

      <span className="rv-marca">{lado === 'manter' ? (m ? 'SALVAR' : 'MANTER') : lado === 'apagar' ? 'APAGAR' : ''}</span>
    </div>
    <div className="rv-botoes">
      <button className="botao secundario" onClick={() => decidir(false)}>← Apagar</button>
      <button className="botao" onClick={seguir}>{m ? 'Salvar e seguir →' : 'Manter →'}</button>
    </div>
  </>
}
