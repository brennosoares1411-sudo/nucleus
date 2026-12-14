'use client'
// Revisar: um cartão por vez. Direita (ou →) mantém, esquerda (ou ←) apaga. O apagar espera uns segundos para dar tempo do "Desfazer".
// O cartão é editável: nome, grupo, vínculos (relação, pai, mãe, ligações) e mais campos. Editar conta como manter: salva e passa.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useItens } from '../itens'
import { normal, proximoAniversario } from '@/lib/mundo'
import { EscolherFoto, dm, fotoMundo } from '../mundo-comum'
import { revisarPessoa, type MudancaRevisao } from './acoes'
import type { Ligacao, Pessoa } from './tela'

// Quem tem mais coisa anotada vem por último: as primeiras centenas são decisões rápidas.
const peso = (p: Pessoa) => [p.foto, p.aniversario, p.gostos, p.notas, p.visto, p.grupo, p.relacao, p.apelido, p.datas.length ? 1 : null, p.lembrar_dias].filter(Boolean).length
const ESPERA = 5000
const SEM = '\u0000sem' // filtro "sem grupo"
const TIPOS = ['par', 'amigo de', 'irmão de', 'trabalha com', 'mora com']
const CAMPOS = ['nome', 'grupo', 'relacao', 'aniversario', 'cidade', 'instagram', 'notas', 'pai_id', 'mae_id'] as const
type Campo = typeof CAMPOS[number]
type Form = Record<Campo, string> & { foto?: string; novas: { b_id: string; tipo: string }[]; tiradas: string[] }

const formDe = (p: Pessoa): Form => ({ ...Object.fromEntries(CAMPOS.map(k => [k, p[k] ?? ''])) as Record<Campo, string>, novas: [], tiradas: [] })
function diferenca(p: Pessoa, f: Form): MudancaRevisao | null {
  const m: MudancaRevisao = {}
  for (const k of CAMPOS) { const v = f[k].trim(); if (v !== (p[k] ?? '') && !(k === 'nome' && !v)) m[k] = v }
  if (f.foto) m.foto = f.foto
  if (f.novas.length) m.novas = f.novas
  if (f.tiradas.length) m.tiradas = f.tiradas
  return Object.keys(m).length ? m : null
}
const interativo = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest('input, textarea, select, button, a, label, [data-sem-arrastar]'))

export function Revisar({ pessoas, ligacoes, hoje, comPresente }: { pessoas: Pessoa[]; ligacoes: Ligacao[]; hoje: string; comPresente: Set<string> }) {
  const { avisar } = useItens()
  const router = useRouter()
  // O que mudou nesta sessão fica aqui (a lista do servidor só recarrega ao sair da aba).
  const [mud, setMud] = useState<Record<string, Partial<Pessoa>>>({})
  const [apagados, setApagados] = useState<Set<string>>(new Set())
  const [ligs, setLigs] = useState(ligacoes)
  const todas = useMemo(() => pessoas.filter(p => !apagados.has(p.id)).map(p => mud[p.id] ? { ...p, ...mud[p.id] } : p), [pessoas, mud, apagados])
  const porId = useMemo(() => new Map(todas.map(p => [p.id, p])), [todas])
  const grupos = useMemo(() => {
    const n = new Map<string, number>()
    for (const p of todas) if (p.grupo) n.set(p.grupo, (n.get(p.grupo) ?? 0) + 1)
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [todas])

  const [filtro, setFiltro] = useState('')
  const montar = (f: string) => {
    const l = f === '' ? todas.filter(p => !p.revisada).sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome))
      : todas.filter(p => f === SEM ? !p.grupo : p.grupo === f).sort((a, b) => Number(Boolean(a.revisada)) - Number(Boolean(b.revisada)) || a.nome.localeCompare(b.nome))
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
    // Na hora: o cartão some e o que foi editado já vale para os próximos (grupos novos viram botão).
    const { foto: _foto, novas, tiradas, ...campos } = m ?? {}
    const antes = mud[p.id], ligsAntes = ligs
    setMud(x => ({ ...x, [p.id]: { ...x[p.id], ...Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v || null])), revisada: true } }))
    const tmp = (novas ?? []).map((n, i) => ({ id: `tmp-${p.id}-${i}`, a_id: p.id, b_id: n.b_id, tipo: n.tipo.trim() || 'conhece' }))
    setLigs(l => [...l.filter(x => !tiradas?.includes(x.id)), ...tmp])
    revisarPessoa(p.id, true, m ?? undefined).then(r => {
      // Não gravou: desfaz aqui e devolve o cartão para o começo da fila (o que foi editado se perde; o aviso diz quem foi).
      if (r.erro) {
        setMud(x => ({ ...x, [p.id]: antes ?? {} })); setLigs(ligsAntes); setFila(f => [p.id, ...f.filter(id => id !== p.id)]); setFeitas(n => n - 1)
        return avisar(`${p.nome} não foi salvo: ${r.erro}`)
      }
      if (r.foto !== undefined) setMud(x => ({ ...x, [p.id]: { ...x[p.id], foto: r.foto } }))
      if (r.ligacoes) setLigs(l => [...l.filter(x => !x.id.startsWith(`tmp-${p.id}-`)), ...r.ligacoes!])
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
  const semGrupo = todas.filter(x => !x.grupo).length
  return (
    <div className="rv">
      <div className="mu-filtros rv-filtros" role="group" aria-label="O que revisar">
        <button className="mu-filtro" aria-pressed={filtro === ''} onClick={() => trocarFiltro('')}>Não revisadas <small>{naoRevisadas}</small></button>
        {grupos.map(([g, n]) => <button key={g} className="mu-filtro" aria-pressed={filtro === g} onClick={() => trocarFiltro(g)}>{g} <small>{n}</small></button>)}
        <button className="mu-filtro" aria-pressed={filtro === SEM} onClick={() => trocarFiltro(SEM)}>Sem grupo <small>{semGrupo}</small></button>
      </div>
      {p ? <>
        <p className="mu-suave">{fila.length} na fila · {feitas} feitas · arraste ou use ← →</p>
        <Cartao key={p.id} p={p} hoje={hoje} todas={todas} porId={porId} grupos={grupos.map(g => g[0])} ligs={ligs}
          tem={[p.aniversario && 'aniversário', p.visto && 'encontros', comPresente.has(p.id) && 'presentes', (p.notas || p.gostos) && 'notas'].filter(Boolean) as string[]}
          decidir={decidir} voltar={voltar} />
      </> : <p className="livre">{filtro === '' ? 'Ninguém para revisar.' : 'Ninguém neste filtro.'} {feitas > 0 && `${feitas} revisadas agora.`}</p>}
      {desfazer && <button className="botao secundario rv-desfazer" onClick={voltar}>Desfazer: {desfazer.nome}</button>}
      <datalist id="rv-pessoas">{todas.map(x => <option key={x.id} value={x.nome} />)}</datalist>
      <datalist id="rv-tipos">{TIPOS.map(t => <option key={t} value={t} />)}</datalist>
      <datalist id="rv-relacoes">{[...new Set(todas.map(x => x.relacao).filter(Boolean) as string[])].sort().map(r => <option key={r} value={r} />)}</datalist>
    </div>
  )
}

type PropsCartao = {
  p: Pessoa; hoje: string; todas: Pessoa[]; porId: Map<string, Pessoa>; grupos: string[]; ligs: Ligacao[]; tem: string[]
  decidir: (manter: boolean, m?: MudancaRevisao | null) => void; voltar: () => void
}
function Cartao({ p, hoje, todas, porId, grupos, ligs, tem, decidir, voltar }: PropsCartao) {
  const [f, setF] = useState(() => formDe(p))
  const [nomeAberto, setNomeAberto] = useState(false)
  const [grupoNovo, setGrupoNovo] = useState<string | null>(null)
  const [aberto, setAberto] = useState<'' | 'vinculos' | 'mais'>('')
  const [dx, setDx] = useState(0)
  const inicio = useRef<number | null>(null)
  const m = diferenca(p, f)
  const set = (k: Campo, v: string) => setF(x => ({ ...x, [k]: v }))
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
  const foto = f.foto ?? (p.foto ? fotoMundo(p.foto) : null)
  const nome = f.nome.trim() || p.nome
  const delas = [...ligs.filter(l => (l.a_id === p.id || l.b_id === p.id) && !f.tiradas.includes(l.id)), ...f.novas.map((n, i) => ({ id: `nova-${i}`, a_id: p.id, ...n }))]
  const resumoVinculo = [f.relacao.trim(), f.pai_id && `pai ${porId.get(f.pai_id)?.nome ?? ''}`, f.mae_id && `mãe ${porId.get(f.mae_id)?.nome ?? ''}`, delas.length && `${delas.length} ${delas.length === 1 ? 'ligação' : 'ligações'}`].filter(Boolean).join(' · ')

  return <>
    <div className={`rv-cartao ${lado}`} style={{ transform: `translateX(${dx}px) rotate(${dx / 20}deg)`, transition: inicio.current == null ? 'transform .25s var(--mola)' : 'none' }}
      onPointerDown={e => { if (interativo(e.target) || e.button !== 0) return; inicio.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => inicio.current != null && setDx(e.clientX - inicio.current)}
      onPointerUp={() => { if (inicio.current == null) return; inicio.current = null; if (Math.abs(dx) > 110) { if (dx > 0) seguir(); else decidir(false) } else setDx(0) }}
      onPointerCancel={() => { inicio.current = null; setDx(0) }}>
      {foto ? <img src={foto} alt="" draggable={false} /> : <span className="rv-letra titulo">{nome[0]?.toUpperCase()}</span>}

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
        <span className="rv-rot">Grupo</span>
        <div className="mu-chips">
          {[...new Set([...grupos, ...(f.grupo && !grupos.includes(f.grupo) ? [f.grupo] : [])])].map(g =>
            <button key={g} className="mu-filtro" aria-pressed={f.grupo === g} onClick={() => set('grupo', f.grupo === g ? '' : g)}>{g}</button>)}
          {grupoNovo == null
            ? <button className="mu-filtro rv-novo" onClick={() => setGrupoNovo('')}>+ grupo</button>
            : <input className="mu-in rv-grupo-in" autoFocus placeholder="Nome do grupo" value={grupoNovo} onChange={e => setGrupoNovo(e.target.value)}
                onBlur={() => { if (grupoNovo.trim()) set('grupo', grupoNovo.trim()); setGrupoNovo(null) }}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setGrupoNovo(null) }} />}
        </div>
      </div>

      <div className="rv-abas" data-sem-arrastar>
        <button aria-expanded={aberto === 'vinculos'} onClick={() => setAberto(aberto === 'vinculos' ? '' : 'vinculos')}>Vínculos{resumoVinculo && <small>{resumoVinculo}</small>}</button>
        <button aria-expanded={aberto === 'mais'} onClick={() => setAberto(aberto === 'mais' ? '' : 'mais')}>Mais campos</button>
      </div>

      {aberto === 'vinculos' && <div className="rv-campos" data-sem-arrastar>
        <label className="mu-campo"><span>Relação</span><input className="mu-in" list="rv-relacoes" placeholder="primo, colega da faculdade…" value={f.relacao} onChange={e => set('relacao', e.target.value)} /></label>
        <div className="mu-grade2">
          <EscolherPessoa rotulo="Pai" id={f.pai_id} todas={todas} sem={p.id} mudar={v => set('pai_id', v)} />
          <EscolherPessoa rotulo="Mãe" id={f.mae_id} todas={todas} sem={p.id} mudar={v => set('mae_id', v)} />
        </div>
        <span className="rv-rot">Ligações</span>
        <div className="mu-chips">
          {delas.map(l => { const o = porId.get(l.a_id === p.id ? l.b_id : l.a_id); if (!o) return null
            return <span key={l.id} className="mu-chip">{l.a_id === p.id ? `${l.tipo} ${o.nome}` : `${o.nome}: ${l.tipo}`}
              <button aria-label="Desfazer ligação" onClick={() => setF(x => l.id.startsWith('nova-') ? { ...x, novas: x.novas.filter((_, i) => `nova-${i}` !== l.id) } : { ...x, tiradas: [...x.tiradas, l.id] })}>×</button></span> })}
          {!delas.length && <small className="mu-suave">Nenhuma.</small>}
        </div>
        <NovaLigacao todas={todas} sem={p.id} ligar={n => setF(x => ({ ...x, novas: [...x.novas, n] }))} />
      </div>}

      {aberto === 'mais' && <div className="rv-campos" data-sem-arrastar>
        <div className="mu-grade2">
          <label className="mu-campo"><span>Aniversário (sem o ano? use 1900)</span><input className="mu-in" type="date" value={f.aniversario} onChange={e => set('aniversario', e.target.value)} /></label>
          <label className="mu-campo"><span>Cidade</span><input className="mu-in" value={f.cidade} onChange={e => set('cidade', e.target.value)} /></label>
          <label className="mu-campo"><span>Instagram</span><input className="mu-in" placeholder="@" value={f.instagram} onChange={e => set('instagram', e.target.value)} /></label>
          <div className="mu-campo"><span>Foto</span><EscolherFoto rotulo={foto ? 'Trocar foto' : 'Escolher foto'} aoEscolher={d => setF(x => ({ ...x, foto: d }))} /></div>
        </div>
        <label className="mu-campo"><span>Notas</span><textarea className="mu-in" rows={3} value={f.notas} onChange={e => set('notas', e.target.value)} /></label>
      </div>}

      <span className="rv-marca">{lado === 'manter' ? (m ? 'SALVAR' : 'MANTER') : lado === 'apagar' ? 'APAGAR' : ''}</span>
    </div>
    <div className="rv-botoes">
      <button className="botao secundario" onClick={() => decidir(false)}>← Apagar</button>
      <button className="botao" onClick={seguir}>{m ? 'Salvar e seguir →' : 'Manter →'}</button>
    </div>
  </>
}

/** Campo de nome com a lista de pessoas; guarda o id quando o nome bate com alguém. */
function EscolherPessoa({ rotulo, id, todas, sem, mudar }: { rotulo: string; id: string; todas: Pessoa[]; sem: string; mudar: (id: string) => void }) {
  const [txt, setTxt] = useState(() => todas.find(x => x.id === id)?.nome ?? '')
  const achar = (v: string) => todas.find(x => x.id !== sem && normal(x.nome) === normal(v))
  return <label className="mu-campo"><span>{rotulo}</span>
    <input className="mu-in" list="rv-pessoas" placeholder="Nome de quem já está aqui" value={txt} aria-invalid={Boolean(txt.trim() && !achar(txt))}
      onChange={e => { setTxt(e.target.value); const a = achar(e.target.value); if (a) mudar(a.id); else if (!e.target.value.trim()) mudar('') }}
      onBlur={() => { if (!achar(txt)) { setTxt(''); mudar('') } }} /></label>
}

function NovaLigacao({ todas, sem, ligar }: { todas: Pessoa[]; sem: string; ligar: (n: { b_id: string; tipo: string }) => void }) {
  const [tipo, setTipo] = useState('')
  const [quem, setQuem] = useState('')
  const alvo = todas.find(x => x.id !== sem && normal(x.nome) === normal(quem))
  const ir = () => { if (!alvo) return; ligar({ b_id: alvo.id, tipo: tipo.trim() || 'conhece' }); setTipo(''); setQuem('') }
  return <div className="mu-em-linha rv-ligar">
    <input className="mu-in" list="rv-tipos" placeholder="par, amigo de…" value={tipo} onChange={e => setTipo(e.target.value)} aria-label="Tipo de ligação" />
    <input className="mu-in" list="rv-pessoas" placeholder="Com quem?" value={quem} onChange={e => setQuem(e.target.value)} aria-label="Com quem"
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ir() } }} />
    <button className="botao secundario" disabled={!alvo} onClick={ir}>Ligar</button>
  </div>
}
