'use client'
// Pessoas: lista com hierarquia e ficha completa ao lado (tudo o que está ligado), cadastro rápido em uma linha.
// Nada de Pessoas vai ao Gemini. Endereço de casa fica em Lugares e não sai do Nucleus.
import { Fragment, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { ArrowLeft, Cake, Calendar, CalendarPlus, Contact, GitFork, House, ListChecks, Lock, Map as MapIcon, MessageCircle, Pencil, Plus, Upload, UserPlus, Users, UsersRound } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import './visual.css'
import './pessoas.css'
import { salvarLugar } from '../lugares/acoes'
import { atrasado, haQuanto, lerMeta, lerVCard, normal, proximoAniversario, type Contato } from '@/lib/mundo'
import { Campo, Dialogo, EscolherFoto, MESES, brl, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { Revisar } from './revisar'
import { AgendaAbas, GalhosPorGrupo, Grupos, MapaPessoas, type EncontroGrupo } from './extras'
import { anotarEncontro, apagarDe, apagarPessoa, fotoPessoa, importarPessoas, ligarInstagram, ligar, ligarSoltos, linhaDoTempo, salvarPessoa, salvarPresente, type DadosPessoa, type Momento, type Solto } from './acoes'

export type Pessoa = {
  id: string; nome: string; apelido: string | null; aniversario: string | null; foto: string | null; grupo: string | null; relacao: string | null
  telefone: string | null; email: string | null; instagram: string | null; cidade: string | null; como_conheci?: string | null; gostos: string | null; notas: string | null
  datas: { nome: string; data: string }[]; lembrar_dias: number | null; pai_id: string | null; mae_id: string | null; visto: string | null; revisada?: boolean
}
export type Presente = { id: string; pessoa_id: string; nome: string; dado_em: string | null; desejo_id?: string | null }
export type Desejo = { id: string; nome: string; preco: number | null }
export type Ligacao = { id: string; a_id: string; b_id: string; tipo: string }
type Props = { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; pessoas: Pessoa[]; presentes: Presente[]; ligacoes: Ligacao[]; lugares: { id: string; nome: string; tipo?: string; bairro?: string | null; pessoa_id?: string | null }[]; visitasL: { lugar_id: string; pessoas: string[] }[]; desejos: Desejo[]; encontrosGrupo: EncontroGrupo[]; soltos: Solto[] }
type Aba = 'mural' | 'agenda' | 'revisar' | 'aniversarios' | 'grupos' | 'mapa' | 'arvore' | 'importar'
const CORES = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']
const curto = (p: Pessoa) => p.apelido || p.nome.split(' ')[0]
const idadeTexto = (n: number | null) => n == null ? 'aniversário' : `faz ${n} anos`

function Retrato({ p, mini }: { p: Pessoa; mini?: boolean }) {
  const classe = `retrato titulo${mini ? ' mini' : ''}`
  if (p.foto) return <img className={classe} src={fotoMundo(p.foto)} alt="" loading="lazy" />
  const cor = CORES[[...p.id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]
  return <span className={classe} style={{ '--c': cor } as React.CSSProperties} aria-hidden="true">{curto(p)[0]?.toUpperCase()}</span>
}

function useCelular() {
  const [c, setC] = useState(false)
  useEffect(() => { const m = matchMedia('(max-width: 700px)'); const f = () => setC(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return c
}
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase()
export const corDe = (id: string) => CORES[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]
const cor2De = (id: string) => CORES[([...id].reduce((s, c) => s + c.charCodeAt(0), 0) + 3) % CORES.length]
function Av({ p, grande }: { p: Pessoa; grande?: boolean }) {
  const cls = `pv-av${grande ? ' pv-grande' : ''}`
  if (p.foto) return <img className={cls} src={fotoMundo(p.foto)} alt="" loading="lazy" />
  return <span className={cls} style={{ background: corDe(p.id) }} aria-hidden="true">{iniciais(p.apelido || p.nome)}</span>
}
const FAMILIA = new Set(['mae', 'pai', 'irma', 'irmao', 'prima', 'primo', 'tia', 'tio', 'avo', 'sobrinha', 'sobrinho', 'madrinha', 'padrinho', 'cunhada', 'cunhado', 'sogra', 'sogro', 'filha', 'filho', 'esposa', 'marido', 'enteada', 'enteado'])
/** "Lia, prima, 03/05, Campinas" → nome, relação, aniversário, cidade (o resto vira nota). */
export function lerRapido(t: string) {
  const partes = t.split(',').map(s => s.trim()).filter(Boolean)
  if (!partes.length) return null
  const [nome, ...resto] = partes
  const r = { nome, relacao: '', aniversario: '', cidade: '', grupo: '', notas: [] as string[] }
  for (const x of resto) {
    const d = x.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/)
    if (d && !r.aniversario) {
      const ano = d[3] ? (d[3].length === 2 ? (Number(d[3]) > 30 ? '19' : '20') + d[3] : d[3]) : '1900'
      r.aniversario = `${ano}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`
    } else if (!r.relacao) r.relacao = x
    else if (!r.cidade) r.cidade = x
    else r.notas.push(x)
  }
  if (r.relacao && FAMILIA.has(normal(r.relacao).split(' ')[0])) r.grupo = 'Família'
  return r
}
const COR_MOMENTO: Record<Momento['tipo'], string> = { encontro: 'var(--mundo)', visita: 'var(--mundo)', evento: 'var(--hoje)', tarefa: 'var(--casa)', acerto: 'var(--dinheiro)', diario: 'var(--eu)', indicacao: 'var(--cultura)' }

export function TelaPessoas(props: Props) {
  const { pessoas, hoje } = props
  const { ocupado, rodar } = useRodar()
  const celular = useCelular()
  const [aba, setAba] = useState<Aba>(props.abaInicial)
  const [aberta, setAberta] = useState<string | null>(props.abrir ?? null)
  const [fichaM, setFichaM] = useState(Boolean(props.abrir))
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(props.novo ? 'nova' : null)
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [rapido, setRapido] = useState('')
  const grupos = [...new Set(pessoas.map(p => p.grupo).filter(Boolean) as string[])].sort()
  const aniversariantes = pessoas.filter(p => p.aniversario).map(p => ({ p, ...proximoAniversario(p.aniversario!, hoje) })).sort((a, b) => a.faltam - b.faltam)
  const niver = new Map(aniversariantes.map(a => [a.p.id, a]))
  const atrasadas = new Set(pessoas.filter(p => atrasado(p.lembrar_dias, p.visto, hoje)).map(p => p.id))
  const naoRevisadas = pessoas.filter(p => !p.revisada).length
  const semGrupo = pessoas.filter(p => !p.grupo).length
  const filtradas = pessoas.filter(p => (!filtro || (filtro === '__tempo' ? atrasadas.has(p.id) : filtro === '__sem' ? !p.grupo : p.grupo === filtro))
    && (!busca || normal(`${p.nome} ${p.apelido ?? ''} ${p.relacao ?? ''}`).includes(normal(busca))))
  const atencao = filtradas.filter(p => (niver.get(p.id)?.faltam ?? 99) <= 14 || atrasadas.has(p.id))
  const lido = lerRapido(rapido)
  const pessoa = pessoas.find(p => p.id === aberta) ?? (!celular && aba === 'mural' && !props.abrir ? atencao[0] ?? filtradas[0] : undefined)
  const abrir = (id: string) => { setAberta(id); setFichaM(true); setAba('mural') }

  const linha = (p: Pessoa) => {
    const a = niver.get(p.id), dias = p.visto ? Math.round((Date.parse(hoje) - Date.parse(p.visto)) / 864e5) : null
    const tag = a && a.faltam <= 14 ? <span className="pv-tag pv-niver">{a.faltam === 0 ? 'aniversário hoje' : `aniversário em ${a.faltam} ${a.faltam === 1 ? 'dia' : 'dias'}`}</span>
      : atrasadas.has(p.id) ? <span className="pv-tag pv-tempo">{dias != null ? `${dias} dias sem ver` : 'nunca anotado'}</span>
      : <small className="pv-suave">{p.visto ? `viu ${haQuanto(p.visto, hoje)}` : ''}</small>
    return <button key={p.id} className={`pv-linha${p.id === pessoa?.id ? ' pv-on' : ''}`} onClick={() => abrir(p.id)}><Av p={p} />
      <span className="pv-meio"><b>{p.nome}</b><small>{[p.relacao, p.grupo].filter(Boolean).join(' · ') || 'sem grupo'}</small></span>{tag}</button>
  }
  const secao = (titulo: string, l: Pessoa[]) => l.length > 0 && <section key={titulo}><div className="pv-grupo"><span>{titulo}</span><span>{l.length}</span></div>{l.map(linha)}</section>
  const ficha = pessoa && <Ficha key={pessoa.id} p={pessoa} {...props} irPara={abrir} voltar={() => setFichaM(false)} editar={() => setEditando(pessoa)} />
  const TITULOS: Partial<Record<Aba, string>> = { aniversarios: 'Aniversários', agenda: 'Agenda', grupos: 'Grupos e encontros', mapa: 'Mapa', arvore: 'Árvore', revisar: 'Revisar contatos', importar: 'Importar contatos' }

  return (
    <main className="pessoas-v pv" style={{ '--cor': 'var(--mundo)' } as React.CSSProperties}>
      <Topo icone={Users} titulo="Pessoas" resumo={[`${pessoas.length} ${pessoas.length === 1 ? 'pessoa' : 'pessoas'}`, aniversariantes[0] ? `próximo aniversário: ${curto(aniversariantes[0].p)}, ${aniversariantes[0].faltam === 0 ? 'hoje' : `em ${aniversariantes[0].faltam} ${aniversariantes[0].faltam === 1 ? 'dia' : 'dias'}`}` : ''].filter(Boolean).join(' · ')}
        acoes={<><MenuMais itens={[
          { nome: 'Aniversários', icone: Cake, n: aniversariantes.filter(x => x.faltam <= 30).length || null, onClick: () => setAba('aniversarios') },
          { nome: 'Grupos e encontros', icone: UsersRound, n: props.encontrosGrupo.filter(e => e.data >= hoje).length || null, onClick: () => setAba('grupos') },
          { nome: 'Agenda', icone: Calendar, onClick: () => setAba('agenda') },
          { nome: 'Mapa', icone: MapIcon, onClick: () => setAba('mapa') },
          { nome: 'Árvore', icone: GitFork, onClick: () => setAba('arvore') },
          { nome: 'Revisar contatos', n: naoRevisadas || null, icone: ListChecks, onClick: () => setAba('revisar') },
          { nome: 'Importar contatos', icone: Upload, onClick: () => setAba('importar') },
        ]} /><BotaoNovo nome="Pessoa" onClick={() => setEditando('nova')} /></>} />
      {aba !== 'mural' && <div className="topo-barra"><button className="mu-chip" onClick={() => setAba('mural')}>← Pessoas</button><b>{TITULOS[aba]}</b></div>}

      {aba === 'mural' && <>
        {props.soltos.length > 0 && <Soltos soltos={props.soltos} pessoas={pessoas} lugares={props.lugares} />}
        <div className="pv-app">
          <div className="pv-lado">
            <form className="pv-rapido" onSubmit={e => { e.preventDefault(); if (!lido) return
              let id = ''
              rodar(async () => { const r = await salvarPessoa({ nome: lido.nome, apelido: '', aniversario: lido.aniversario, grupo: lido.grupo, relacao: lido.relacao, telefone: '', email: '', instagram: '', cidade: lido.cidade, como_conheci: '', gostos: '', notas: lido.notas.join(', '), lembrar_dias: '', pai_id: '', mae_id: '', datas: [] }); id = r.id ?? ''; return r },
                `${lido.nome} salva. Complete depois na ficha.`, () => { setRapido(''); if (id) abrir(id) }) }}>
              <UserPlus size={18} className="pv-suave" />
              <input value={rapido} onChange={e => setRapido(e.target.value)} placeholder="Rápido: 'Lia, prima, 03/05, Campinas'" aria-label="Pessoa rápida" />
              <button className="btn-hoje" disabled={ocupado || !lido}>Salvar</button>
            </form>
            {lido && <div className="pv-parse"><span>nome: {lido.nome}</span>{lido.relacao && <span>relação: {lido.relacao}</span>}{lido.aniversario && <span>aniversário: {dm(lido.aniversario)}</span>}
              {lido.cidade && <span>cidade: {lido.cidade}</span>}{lido.grupo && <span>grupo: {lido.grupo}</span>}{lido.notas.map((n, i) => <span key={i}>nota: {n}</span>)}</div>}
            <div className="pv-atalhos"><button className="pv-chip" onClick={() => setAba('importar')}><Contact size={14} />Importar contatos</button>
              {naoRevisadas > 0 && <button className="pv-chip" onClick={() => setAba('revisar')}><ListChecks size={14} />Revisar {naoRevisadas}</button>}</div>
            <div className="pv-filtros">
              <button className="pv-chip" aria-pressed={!filtro} onClick={() => setFiltro('')}>Todos {pessoas.length}</button>
              {grupos.map(g => <button key={g} className="pv-chip" aria-pressed={filtro === g} onClick={() => setFiltro(filtro === g ? '' : g)}>{g}</button>)}
              {atrasadas.size > 0 && <button className="pv-chip" aria-pressed={filtro === '__tempo'} onClick={() => setFiltro(filtro === '__tempo' ? '' : '__tempo')}>Faz tempo {atrasadas.size}</button>}
              {semGrupo > 0 && grupos.length > 0 && <button className="pv-chip" aria-pressed={filtro === '__sem'} onClick={() => setFiltro(filtro === '__sem' ? '' : '__sem')}>Sem grupo {semGrupo}</button>}
            </div>
            <div className="pv-lista">
              <input className="pv-busca" placeholder="Procurar" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Procurar pessoa" />
              {!pessoas.length && <p className="pv-vazio">Ninguém ainda. Escreva acima ("Lia, prima, 03/05") ou importe os contatos.</p>}
              {secao('Pedem atenção', atencao)}
              {[...grupos, ''].map(g => secao(g || (grupos.length ? 'Sem grupo' : 'Todo mundo'), filtradas.filter(p => (p.grupo ?? '') === g)))}
            </div>
          </div>
          {!celular && <div className="pv-ficha">{ficha ?? <p className="pv-vazio">Escolha alguém.</p>}</div>}
          {celular && fichaM && ficha && createPortal(<div className="pv pv-ficha pv-ficha-m">{ficha}</div>, document.body)}
        </div>
      </>}

      {aba === 'aniversarios' && <Aniversarios lista={aniversariantes} hoje={hoje} presentes={props.presentes} abrir={abrir} />}
      {aba === 'agenda' && <AgendaAbas pessoas={pessoas} abrir={abrir} />}
      {aba === 'grupos' && <Grupos pessoas={pessoas} encontros={props.encontrosGrupo} grupos={grupos} hoje={hoje} />}
      {aba === 'mapa' && <MapaPessoas pessoas={pessoas} abrir={abrir} />}
      {aba === 'arvore' && <><GalhosPorGrupo pessoas={pessoas} abrir={abrir} /><Arvore pessoas={pessoas} ligacoes={props.ligacoes} abrir={abrir} /></>}
      {aba === 'importar' && <Importar pessoas={pessoas} />}
      {aba === 'revisar' && <Revisar pessoas={pessoas} ligacoes={props.ligacoes} hoje={hoje} comPresente={new Set(props.presentes.map(x => x.pessoa_id))} />}

      {editando && <Editar p={editando === 'nova' ? null : editando} pessoas={pessoas} grupos={grupos} fechar={() => setEditando(null)} salvo={id => { setEditando(null); abrir(id) }} apagado={() => { setEditando(null); setAberta(null); setFichaM(false) }} />}
    </main>
  )
}

function Aniversarios({ lista, hoje, presentes, abrir }: { lista: ({ p: Pessoa } & ReturnType<typeof proximoAniversario>)[]; hoje: string; presentes: Presente[]; abrir: (id: string) => void }) {
  if (!lista.length) return <p className="livre">Abra uma pessoa e anote o aniversário para ela aparecer aqui.</p>
  const [primeiro, ...resto] = lista
  const ideias = presentes.filter(x => x.pessoa_id === primeiro.p.id && !x.dado_em).map(x => x.nome)
  const perto = resto.filter(a => a.faltam <= 90)
  const mesAtual = Number(hoje.slice(5, 7)) - 1
  return <>
    <section className="niver-heroi">
      <div className="polaroide"><Retrato p={primeiro.p} /><span>{curto(primeiro.p)}</span></div>
      <div><h2 className="titulo">{primeiro.p.nome}</h2><p>{idadeTexto(primeiro.idade)} em {dm(primeiro.data)}</p>
        <p>{ideias.length ? `Ideias de presente: ${ideias.join(', ')}` : 'Nenhuma ideia de presente anotada.'}</p>
        {primeiro.p.gostos && <p>Gosta: {primeiro.p.gostos}</p>}
        <button className="botao" onClick={() => abrir(primeiro.p.id)}>Abrir ficha</button></div>
      <div className="conta"><b className="titulo">{primeiro.faltam || 'Hoje'}</b>{primeiro.faltam > 0 && <span>{primeiro.faltam === 1 ? 'dia' : 'dias'}</span>}</div>
    </section>
    {perto.length > 0 && <><div className="mu-rot">Nos próximos três meses</div>
      <div className="niver-tira">{perto.map(a => <button key={a.p.id} onClick={() => abrir(a.p.id)}>
        <b className="titulo">{dm(a.data)}</b><span><strong>{curto(a.p)}</strong></span><small>{idadeTexto(a.idade)} · em {a.faltam} dias</small>
        <i style={{ '--p': `${Math.round((1 - a.faltam / 90) * 100)}%` } as React.CSSProperties} /></button>)}</div></>}
    <div className="mu-rot">O ano todo</div>
    <div className="niver-ano">{MESES.map((_, i) => (i + mesAtual) % 12).map(m => {
      const l = lista.filter(a => Number(a.p.aniversario!.slice(5, 7)) - 1 === m).sort((a, b) => a.p.aniversario!.slice(5).localeCompare(b.p.aniversario!.slice(5)))
      if (!l.length) return null
      return <div key={m} className="mu-bloco"><div className="mu-rot">{MESES[m]}<small>{l.length}</small></div>
        {l.map(a => <button key={a.p.id} className="mu-linha" onClick={() => abrir(a.p.id)}><Retrato p={a.p} mini /><span className="meio"><b>{curto(a.p)}</b><small>dia {Number(a.p.aniversario!.slice(8))}</small></span></button>)}</div>
    })}</div>
  </>
}

function Ficha({ p, pessoas, presentes, ligacoes, desejos, hoje, lugares, visitasL, voltar, editar, irPara }: Props & { p: Pessoa; voltar: () => void; editar: () => void; irPara: (id: string) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [momentos, setMomentos] = useState<Momento[]>()
  const [encontro, setEncontro] = useState<{ data: string; nota: string } | null>(null)
  const [presente, setPresente] = useState('')
  const [outra, setOutra] = useState({ id: '', tipo: '' })
  const [ligando, setLigando] = useState(false)
  const [versao, setVersao] = useState(0)
  useEffect(() => { linhaDoTempo(p.id).then(r => r.erro ? avisar(r.erro) : setMomentos(r.momentos)) }, [p.id, versao]) // eslint-disable-line react-hooks/exhaustive-deps
  const aniv = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
  const doDela = presentes.filter(x => x.pessoa_id === p.id)
  const ideias = doDela.filter(x => !x.dado_em), dados = doDela.filter(x => x.dado_em)
  const dela = ligacoes.filter(l => l.a_id === p.id || l.b_id === p.id)
  const nomeDe = (id: string) => pessoas.find(x => x.id === id)
  const casas = lugares.filter(l => l.pessoa_id === p.id)
  const juntos = new Map<string, number>()
  for (const v of visitasL) if (v.pessoas.includes(p.id)) juntos.set(v.lugar_id, (juntos.get(v.lugar_id) ?? 0) + 1)
  const ano = hoje.slice(0, 4)
  const vistos = momentos?.filter(m => m.tipo === 'encontro' || m.tipo === 'visita') ?? []
  const noAno = new Set(vistos.filter(m => m.data.startsWith(ano)).map(m => m.data)).size
  const desde = momentos?.length ? momentos[momentos.length - 1].data.slice(0, 4) : null
  const fone = p.telefone?.replace(/\D/g, '')
  const zap = fone ? `https://wa.me/${fone.length <= 11 ? `55${fone}` : fone}` : null

  return <>
    <div className="pv-capa" style={{ '--c1': corDe(p.id), '--c2': cor2De(p.id) } as React.CSSProperties}>
      <button className="pv-voltar" onClick={voltar}><ArrowLeft size={16} />Pessoas</button>
    </div>
    <div className="pv-cab">
      <Av p={p} grande />
      <div className="pv-cab-t"><h2 className="titulo">{curto(p)}</h2>
        <div className="pv-rel">{[p.nome !== curto(p) && p.nome, p.relacao, p.grupo, p.cidade, p.instagram && `@${p.instagram}`].filter(Boolean).join(' · ')}</div></div>
      <div className="pv-acoes">
        {zap && <a className="pv-btn" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>}
        <button className="pv-btn pv-forte" onClick={() => setEncontro(encontro ? null : { data: hoje, nota: '' })}><CalendarPlus size={15} />Nos vimos</button>
        <EscolherFoto rotulo={p.foto ? 'Trocar foto' : 'Foto'} aoEscolher={d => rodar(() => fotoPessoa(p.id, d), 'Foto salva')} />
        <button className="pv-btn" onClick={editar} aria-label="Editar"><Pencil size={15} /></button>
      </div>
    </div>
    <div className="pv-stats">
      <div className="pv-st pv-st-forte"><span>Aniversário</span><b>{aniv ? `${dm(aniv.data)} · ${aniv.faltam === 0 ? 'hoje' : `${aniv.faltam} ${aniv.faltam === 1 ? 'dia' : 'dias'}`}` : '—'}</b></div>
      <div className="pv-st"><span>Última vez</span><b>{p.visto ? dm(p.visto) : '—'}</b></div>
      <div className="pv-st"><span>Em {ano}</span><b>{momentos ? `${noAno} ${noAno === 1 ? 'encontro' : 'encontros'}` : '…'}</b></div>
      <div className="pv-st"><span>Desde</span><b>{desde ?? '—'}</b></div>
    </div>
    <div className="pv-corpo">
      <div>
        {encontro && <form className="pv-box pv-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => anotarEncontro(p.id, encontro.data, encontro.nota), 'Encontro anotado', () => { setEncontro(null); setVersao(v => v + 1) }) }}>
          <input className="mu-in" type="date" max={hoje} value={encontro.data} onChange={e => setEncontro({ ...encontro, data: e.target.value })} aria-label="Dia" />
          <input className="mu-in" autoFocus placeholder="Como foi (opcional)" value={encontro.nota} onChange={e => setEncontro({ ...encontro, nota: e.target.value })} />
          <button className="botao" disabled={ocupado}>Guardar</button>
        </form>}
        <h3 className="pv-sec">Linha do tempo</h3>
        {!momentos && <p className="pv-vazio">Carregando…</p>}
        {momentos?.length === 0 && <p className="pv-vazio">Nada ligado a {curto(p)} ainda. Toque em "Nos vimos", marque {curto(p)} numa visita ou cite no diário.</p>}
        <div className="pv-tl">{momentos?.map((m, i) => {
          const corpo = <><span className="pv-q">{m.data ? dma(m.data) : ''}{m.tipo === 'visita' ? ' · lugar' : ''}</span><b>{m.titulo}</b>{m.detalhe && <p>{m.tipo === 'diario' ? `“${m.detalhe}” — Diário` : m.detalhe}</p>}</>
          return <div key={i} className="pv-tl-it" style={{ '--c': COR_MOMENTO[m.tipo] } as React.CSSProperties}>
            {m.href ? <Link href={m.href}>{corpo}</Link> : corpo}
            {m.tipo === 'encontro' && <button className="pv-x" aria-label="Apagar encontro" onClick={() => rodar(() => apagarDe('encontros', m.id!), undefined, () => setVersao(v => v + 1))}>×</button>}
          </div>
        })}</div>
      </div>
      <div>
        <div className="pv-box"><h3 className="pv-sec">{aniv ? `Presente para ${dm(aniv.data)}` : 'Presentes'}</h3>
          {ideias.map(x => { const d = desejos.find(w => w.id === x.desejo_id)
            return <div key={x.id} className="pv-presente"><i style={{ background: `linear-gradient(135deg, ${corDe(x.id)}, ${cor2De(x.id)})` }} />
              <span><b>{x.nome}</b><small>{d ? `da Wishlist${d.preco != null ? ` · ${brl(d.preco)}` : ''}` : 'ideia'}</small></span>
              <button className="pv-chip" disabled={ocupado} onClick={() => rodar(() => salvarPresente({ ...x, dado_em: hoje }), 'Marcado como dado')}>já dei</button>
              <button className="pv-x" disabled={ocupado} onClick={() => rodar(() => apagarDe('presentes', x.id))} aria-label={`Apagar ${x.nome}`}>×</button></div> })}
          <form className="pv-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => salvarPresente({ pessoa_id: p.id, nome: presente, dado_em: null }), undefined, () => setPresente('')) }}>
            <input className="mu-in" placeholder="+ ideia de presente" value={presente} onChange={e => setPresente(e.target.value)} /><button className="pv-chip" disabled={ocupado || !presente.trim()}>Anotar</button></form>
          {desejos.length > 0 && <select className="mu-in" style={{ marginTop: 8 }} value="" aria-label="Escolher da Wishlist" disabled={ocupado}
            onChange={e => { const d = desejos.find(w => w.id === e.target.value); if (d) rodar(() => salvarPresente({ pessoa_id: p.id, nome: d.nome, dado_em: null, desejo_id: d.id }), 'Presente da Wishlist anotado') }}>
            <option value="">Escolher da Wishlist…</option>{desejos.filter(d => !doDela.some(x => x.desejo_id === d.id)).map(d => <option key={d.id} value={d.id}>{d.nome}{d.preco != null ? ` · ${brl(d.preco)}` : ''}</option>)}</select>}
          {dados.length > 0 && <p className="pv-suave pv-peq">Já dei: {dados.map(x => `${x.nome} (${dma(x.dado_em!)})`).join(', ')}</p>}
        </div>

        <div className="pv-box"><h3 className="pv-sec">Sobre</h3>
          <div className="pv-kv">
            {p.gostos && <><span>Gosta de</span><span>{p.gostos}</span></>}
            {p.como_conheci && <><span>Como conheci</span><span>{p.como_conheci}</span></>}
            {p.notas && <><span>Notas</span><span style={{ whiteSpace: 'pre-wrap' }}>{p.notas}</span></>}
            {p.telefone && <><span>Telefone</span><a href={`tel:${p.telefone}`}>{p.telefone}</a></>}
            {p.email && <><span>E-mail</span><a href={`mailto:${p.email}`}>{p.email}</a></>}
            {p.datas.map((d, i) => <Fragment key={i}><span>{d.nome}</span><span>{dma(d.data)}</span></Fragment>)}
            {p.lembrar_dias && <><span>Lembrar</span><span>se não vir em {p.lembrar_dias} dias</span></>}
          </div>
          {!p.gostos && !p.como_conheci && !p.notas && !p.telefone && !p.email && !p.datas.length && <p className="pv-vazio" style={{ padding: 0 }}>Nada anotado. <button className="pv-chip" onClick={editar}>Completar</button></p>}
        </div>

        <div className="pv-box"><h3 className="pv-sec">Ligações</h3>
          <div className="pv-arvore">{dela.map(l => { const o = nomeDe(l.a_id === p.id ? l.b_id : l.a_id)
            return o && <span key={l.id}><button onClick={() => irPara(o.id)}><Av p={o} />{curto(o)} · {l.tipo}</button><button className="pv-x" onClick={() => rodar(() => apagarDe('ligacoes', l.id))} aria-label="Desfazer ligação">×</button></span> })}
            {!ligando && <button className="pv-chip pv-trac" onClick={() => setLigando(true)}><Plus size={14} />Ligar alguém</button>}</div>
          {ligando && <form className="pv-em-linha" style={{ marginTop: 8 }} onSubmit={e => { e.preventDefault(); rodar(() => ligar(p.id, outra.id, outra.tipo), 'Ligação criada', () => { setOutra({ id: '', tipo: '' }); setLigando(false) }) }}>
            <input className="mu-in" list="tipos-lig" placeholder="par, amigo de…" value={outra.tipo} onChange={e => setOutra({ ...outra, tipo: e.target.value })} aria-label="Tipo de ligação" />
            <datalist id="tipos-lig">{['par', 'amigo de', 'irmão de', 'trabalha com', 'mora com'].map(t => <option key={t} value={t} />)}</datalist>
            <select className="mu-in" value={outra.id} onChange={e => setOutra({ ...outra, id: e.target.value })} aria-label="Com quem"><option value="">Com quem?</option>{pessoas.filter(x => x.id !== p.id).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
            <button className="pv-chip" disabled={ocupado || !outra.id}>Ligar</button></form>}
        </div>

        <div className="pv-box"><h3 className="pv-sec">Lugares de {curto(p)}</h3>
          <div className="pv-lugs">{casas.map(c => <Link key={c.id} className="pv-lug" href={`/lugares?l=${c.id}`}><span className="pv-ic" style={{ background: corDe(p.id) }}><House size={16} /></span>
            <span><b>{c.nome}</b><small><Lock size={11} /> endereço privado{c.bairro ? ` · ${c.bairro}` : ''}</small></span></Link>)}
            <button className="pv-chip pv-trac" disabled={ocupado} onClick={() => { let id = ''
              rodar(async () => { const r = await salvarLugar({ nome: `Casa de ${curto(p)}`, tipo: 'Casa', pessoa_id: p.id, endereco: '', bairro: '', lat: null, lng: null, preco: null, indicou_id: '', indicou: '', link: '', notas: '' }); id = r.id ?? ''; return r },
                'Casa criada. Complete o endereço em Lugares (fica só aqui).', () => { if (id) location.assign(`/lugares?l=${id}`) }) }}><Plus size={14} />{casas.length ? 'Outra casa' : 'Casa'}</button></div>
          {juntos.size > 0 && <><h3 className="pv-sec" style={{ marginTop: 14 }}>Saem juntos</h3>
            <div className="pv-chips">{[...juntos].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => { const l = lugares.find(x => x.id === id)
              return l && <Link key={id} className="pv-chip" href={`/lugares?l=${id}`}>{l.nome}{n > 1 ? ` ×${n}` : ''}</Link> })}</div></>}
        </div>
      </div>
    </div>
  </>
}

function Editar({ p, pessoas, grupos, fechar, salvo, apagado }: { p: Pessoa | null; pessoas: Pessoa[]; grupos: string[]; fechar: () => void; salvo: (id: string) => void; apagado: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState<DadosPessoa>(() => ({
    id: p?.id, nome: p?.nome ?? '', apelido: p?.apelido ?? '', aniversario: p?.aniversario ?? '', grupo: p?.grupo ?? '', relacao: p?.relacao ?? '', telefone: p?.telefone ?? '',
    email: p?.email ?? '', instagram: p?.instagram ?? '', cidade: p?.cidade ?? '', como_conheci: p?.como_conheci ?? '', gostos: p?.gostos ?? '', notas: p?.notas ?? '', lembrar_dias: p?.lembrar_dias?.toString() ?? '',
    pai_id: p?.pai_id ?? '', mae_id: p?.mae_id ?? '', datas: p?.datas ?? [],
  }))
  const [mais, setMais] = useState(Boolean(p))
  const [novoId, setNovoId] = useState('')
  const campo = (k: Exclude<keyof DadosPessoa, 'datas' | 'id'>, nome: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <Campo nome={nome}><input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></Campo>
  const parente = (k: 'pai_id' | 'mae_id', nome: string) => <Campo nome={nome}><select value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })}>
    <option value="">—</option>{pessoas.filter(x => x.id !== p?.id).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
  const salvar = () => rodar(async () => { const r = await salvarPessoa(f); if (r.id) setNovoId(r.id); return r }, 'Salvo')
  useEffect(() => { if (novoId) salvo(novoId) }, [novoId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialogo titulo={p ? 'Editar' : 'Quem é?'} fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); salvar() }}>
        {campo('nome', 'Nome', { autoFocus: !p, required: true, placeholder: 'Só o nome já basta' })}
        {!mais && <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button><button type="button" className="botao secundario" onClick={() => setMais(true)}>Aniversário, grupo e mais</button></div>}
        {mais && <>
          <div className="mu-grade2">
            {campo('apelido', 'Apelido')}
            {campo('aniversario', 'Aniversário (sem o ano? use 1900)', { type: 'date' })}
            {campo('grupo', 'Grupo', { list: 'grupos-p' })}
            {campo('relacao', 'Relação')}
            {campo('telefone', 'Telefone', { type: 'tel' })}
            {campo('email', 'E-mail', { type: 'email' })}
            {campo('instagram', 'Instagram')}
            {campo('cidade', 'Cidade')}
            {campo('lembrar_dias', 'Lembrar se eu não vir em (dias)', { type: 'number', min: 1, max: 730, placeholder: 'sem lembrete' })}
          </div>
          <datalist id="grupos-p">{grupos.map(g => <option key={g} value={g} />)}</datalist>
          <Campo nome="Como conheci"><textarea rows={2} placeholder="A história de como vocês se conheceram" value={f.como_conheci} onChange={e => setF({ ...f, como_conheci: e.target.value })} /></Campo>
          <Campo nome="Gostos e restrições"><textarea rows={2} value={f.gostos} onChange={e => setF({ ...f, gostos: e.target.value })} /></Campo>
          <Campo nome="Notas"><textarea rows={3} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
          <div className="mu-grade2">{parente('pai_id', 'Pai (para a árvore)')}{parente('mae_id', 'Mãe (para a árvore)')}</div>
          <Campo nome="Outras datas">
            {f.datas.map((d, i) => <span key={i} className="mu-em-linha">
              <input className="mu-in" placeholder="Ex.: casamento" value={d.nome} onChange={e => setF({ ...f, datas: f.datas.map((x, j) => j === i ? { ...x, nome: e.target.value } : x) })} />
              <input className="mu-in" type="date" value={d.data} onChange={e => setF({ ...f, datas: f.datas.map((x, j) => j === i ? { ...x, data: e.target.value } : x) })} />
              <button type="button" className="mu-chip" onClick={() => setF({ ...f, datas: f.datas.filter((_, j) => j !== i) })} aria-label="Tirar data">×</button></span>)}
            <button type="button" className="mu-chip" style={{ alignSelf: 'start' }} onClick={() => setF({ ...f, datas: [...f.datas, { nome: '', data: '' }] })}>+ data</button>
          </Campo>
          <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button>
            {p?.foto && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => fotoPessoa(p.id, null), 'Foto tirada')}>Tirar foto</button>}
            {p && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${p.nome}, com presentes e encontros?`) && rodar(() => apagarPessoa(p.id), 'Apagado', apagado)}>Apagar</button>}</div>
        </>}
      </form>
    </Dialogo>
  )
}

/** Família: quem tem pai ou mãe ligados, e os pares (ligação "par"). */
function Arvore({ pessoas, ligacoes, abrir }: { pessoas: Pessoa[]; ligacoes: Ligacao[]; abrir: (id: string) => void }) {
  const filhos = (ids: string[]) => pessoas.filter(p => ids.includes(p.pai_id ?? '') || ids.includes(p.mae_id ?? ''))
  const par = (id: string) => {
    const doLaco = ligacoes.filter(l => normal(l.tipo) === 'par' && (l.a_id === id || l.b_id === id)).map(l => l.a_id === id ? l.b_id : l.a_id)
    const dosFilhos = filhos([id]).flatMap(f => [f.pai_id, f.mae_id]).filter(x => x && x !== id) as string[]
    return [...new Set([...doLaco, ...dosFilhos])]
  }
  const naFamilia = pessoas.filter(p => p.pai_id || p.mae_id || filhos([p.id]).length)
  // Topo: sem pais cadastrados, e o par também sem.
  const usados = new Set<string>()
  const no = (p: Pessoa) => <button key={p.id} className="no" onClick={() => abrir(p.id)}><Retrato p={p} mini />{curto(p)}</button>
  const ramo = (p: Pessoa): React.ReactNode => {
    if (usados.has(p.id)) return null
    const casal = [p, ...par(p.id).map(id => pessoas.find(x => x.id === id)!).filter(x => x && !usados.has(x.id))]
    casal.forEach(c => usados.add(c.id))
    const f = filhos(casal.map(c => c.id))
    return <li key={p.id}><div className="casal">{casal.map(no)}</div>{f.length > 0 && <ul>{f.map(ramo)}</ul>}</li>
  }
  const raizes = naFamilia.filter(p => !p.pai_id && !p.mae_id && par(p.id).every(id => { const o = pessoas.find(x => x.id === id); return !o?.pai_id && !o?.mae_id }))
  if (!naFamilia.length) return <p className="livre">Opcional. Edite uma pessoa e escolha o pai ou a mãe dela para a árvore aparecer.</p>
  return <div className="mu-bloco arvore"><ul>{raizes.map(ramo)}</ul></div>
}

const FONTES: [string, string, string][] = [
  ['Contatos do iPhone ou Google', 'arquivo .vcf', '.vcf,text/vcard'],
  ['Instagram', 'following.json (+ followers_1.json juntos: só quem se segue)', '.json'],
  ['Facebook', 'your_friends.json do "baixar suas informações"', '.json'],
]
function Importar({ pessoas }: { pessoas: Pessoa[] }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [achados, setAchados] = useState<Contato[] | null>(null)
  const [marcados, setMarcados] = useState<Set<number>>(new Set())
  const [busca, setBusca] = useState('')
  const [ligados, setLigados] = useState<Record<number, string>>({}) // perfil do Instagram → pessoa que já existe
  const [abrindo, setAbrindo] = useState<number | null>(null)
  const ja = new Set(pessoas.map(p => normal(p.nome)))
  const ler = async (arquivos: File[]) => {
    try {
      const textos = await Promise.all(arquivos.map(a => a.text()))
      let lista = textos.flatMap(t => t.includes('BEGIN:VCARD') ? lerVCard(t) : lerMeta(JSON.parse(t)))
      // following.json + followers_N.json juntos: fica só quem você segue e também te segue.
      const seguindo = arquivos.flatMap((a, i) => /following/i.test(a.name) ? lerMeta(JSON.parse(textos[i])) : [])
      const seguidores = new Set(arquivos.flatMap((a, i) => /followers/i.test(a.name) ? lerMeta(JSON.parse(textos[i])).map(c => c.instagram) : []))
      if (seguindo.length && seguidores.size) lista = seguindo.filter(c => seguidores.has(c.instagram))
      lista.sort((a, b) => a.nome.localeCompare(b.nome))
      if (!lista.length) return avisar('Não achei contatos nesse arquivo.')
      setAchados(lista); setMarcados(new Set()); setBusca('')
    } catch (e) { avisar(e instanceof SyntaxError ? 'O arquivo não é um JSON. No Instagram/Facebook, peça no formato JSON.' : (e as Error).message) }
  }
  if (!achados) return <>
    <div className="niver-ano">{FONTES.map(([nome, ajuda, aceita]) => <label key={nome} className="mu-bloco mu-foto-btn"><b>{nome}</b><p className="mu-suave">{ajuda}</p>
      <input type="file" accept={aceita} multiple onChange={e => { ler([...e.target.files ?? []]); e.target.value = '' }} /></label>)}</div>
    <p className="mu-suave" style={{ marginTop: 14 }}>O arquivo é lido no seu aparelho; só quem você marcar é guardado. Nada de Pessoas vai para o Gemini nem para outro serviço.</p>
  </>
  const visiveis = achados.map((c, i) => ({ c, i })).filter(({ c }) => !busca || normal(c.nome).includes(normal(busca)))
  const alternar = (i: number) => setMarcados(m => { const n = new Set(m); if (!n.delete(i)) n.add(i); return n })
  return (
    <div className="mu-bloco">
      <div className="mu-rot">{achados.length} no arquivo<small>{marcados.size} marcados</small></div>
      <div className="mu-em-linha"><input className="mu-in" placeholder="Procurar no arquivo" value={busca} onChange={e => setBusca(e.target.value)} />
        <button className="mu-chip" onClick={() => setMarcados(new Set([...marcados, ...visiveis.map(v => v.i)]))}>{busca ? 'Marcar os da busca' : 'Marcar todos'}</button>
        <button className="mu-chip" onClick={() => setMarcados(new Set())}>Limpar</button></div>
      {visiveis.map(({ c, i }) => <div key={i} className="mu-linha"><label style={{ display: 'contents' }}><input type="checkbox" checked={marcados.has(i)} disabled={i in ligados} onChange={() => alternar(i)} />
        <span className="meio"><b>{c.nome}</b><small>{i in ligados ? `ligado a ${pessoas.find(p => p.id === ligados[i])?.nome}` : [ja.has(normal(c.nome)) && 'já está no mural: completa o que falta', c.telefone, c.email, c.aniversario && `aniversário ${dm(c.aniversario)}`].filter(Boolean).join(' · ')}</small></span></label>
        {c.instagram && (abrindo === i
          ? <select className="mu-in" style={{ maxWidth: 200 }} autoFocus value={ligados[i] ?? ''} onChange={e => { const v = e.target.value; setLigados(l => { const n = { ...l }; if (v) n[i] = v; else delete n[i]; return n }); setMarcados(m => { const n = new Set(m); n.delete(i); return n }); setAbrindo(null) }} onBlur={() => setAbrindo(null)}>
              <option value="">Pessoa nova</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          : <button className="mu-chip" onClick={() => setAbrindo(i)}>{i in ligados ? 'Trocar' : 'É alguém que já tenho'}</button>)}</div>)}
      <div className="mu-acoes">
        <button className="botao" disabled={ocupado || (!marcados.size && !Object.keys(ligados).length)} onClick={() => rodar(async () => {
          const lig = await ligarInstagram(Object.entries(ligados).map(([i, id]) => ({ id, instagram: achados[Number(i)].instagram! })))
          if (lig.erro) return lig
          const r = await importarPessoas([...marcados].map(i => achados[i]))
          if (!r.erro) { avisar(`${r.novas} novas, ${r.completadas} completadas, ${Object.keys(ligados).length} ligadas`); setLigados({}); setAchados(null) }
          return r
        })}>Trazer {marcados.size} marcados{Object.keys(ligados).length ? ` e ligar ${Object.keys(ligados).length}` : ''}</button>
        <button className="botao secundario" onClick={() => setAchados(null)}>Voltar</button>
      </div>
    </div>
  )
}

/** Textos antigos (tarefas, a receber/pagar, looks) que podem virar ligação. */
function Soltos({ soltos, pessoas, lugares }: { soltos: Solto[]; pessoas: Pessoa[]; lugares: { id: string; nome: string }[] }) {
  const { ocupado, rodar } = useRodar()
  const [escolha, setEscolha] = useState<Record<string, string>>({})
  const chave = (s: Solto) => `${s.origem}:${s.texto}`
  const valor = (s: Solto) => escolha[chave(s)] ?? (s.pessoa ? `p:${s.pessoa}` : s.lugar ? `l:${s.lugar}` : '')
  const prontos = soltos.filter(s => valor(s))
  return (
    <details className="mu-bloco" style={{ marginBottom: 16 }}>
      <summary><b>Nomes escritos soltos: {soltos.length}</b> <span className="mu-suave">({soltos.length - prontos.length} sem reconhecer)</span></summary>
      {soltos.map(s => <div key={chave(s)} className="mu-linha"><span className="meio"><b>{s.texto}</b><small>{{ tarefa: 'em tarefas', acerto: 'em Finanças › Pessoas', look: 'em looks usados' }[s.origem]} · {s.ids.length}x</small></span>
        <select className="mu-in" style={{ maxWidth: 240 }} value={valor(s)} onChange={e => setEscolha({ ...escolha, [chave(s)]: e.target.value })} aria-label={`Ligar ${s.texto}`}>
          <option value="">Não ligar</option>
          {s.origem !== 'look' && <optgroup label="Pessoas">{pessoas.map(p => <option key={p.id} value={`p:${p.id}`}>{p.nome}</option>)}</optgroup>}
          {s.origem !== 'acerto' && <optgroup label="Lugares">{lugares.map(l => <option key={l.id} value={`l:${l.id}`}>{l.nome}</option>)}</optgroup>}
        </select></div>)}
      <div className="mu-acoes"><button className="botao" disabled={ocupado || !prontos.length} onClick={() => rodar(() => ligarSoltos(prontos.map(s => {
        const [t, id] = valor(s).split(':'); return { origem: s.origem, ids: s.ids, ...(t === 'p' ? { pessoa: id } : { lugar: id }) }
      })), 'Ligado')}>Ligar {prontos.length}</button></div>
    </details>
  )
}
