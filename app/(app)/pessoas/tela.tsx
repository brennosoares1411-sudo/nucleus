'use client'
// Pessoas: lista com hierarquia e ficha completa ao lado (tudo o que está ligado), cadastro rápido em uma linha.
// Nada de Pessoas vai ao Gemini. Endereço de casa fica em Lugares e não sai do Nucleus.
import { createContext, Fragment, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { ArrowLeft, Gift, CalendarPlus, GitFork, House, ListChecks, Lock, MessageCircle, Pencil, Plus, Upload, UserPlus, Users, UsersRound } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import './visual.css'
import './pessoas.css'
import { salvarLugar } from '../lugares/acoes'
import { atrasado, haQuanto, lerMeta, lerVCard, normal, proximoAniversario, type Contato } from '@/lib/mundo'
import { lembrarEm, lerRapido, nomesDe, parentesDe, type Grupo, type Papel } from '@/lib/familia'
import { Campo, Dialogo, MESES, brl, dm, dma, useRodar } from '../mundo-comum'
import { Capa, imagemDe, imagemTmdb } from '../cultura-comum'
import { Revisar } from './revisar'
import { AbaPresentes, comoL, type AmigoSecreto, type Orcamento } from './presentes'
import type { Status } from '@/lib/presentes'
import { GalhosPorGrupo, Grupos, NovoGrupo, type EncontroGrupo } from './extras'
import { adicionarParente, anotarEncontro, apagarDe, apagarPessoa, importarPessoas, ligarInstagram, ligarSoltos, linhaDoTempo, salvarPessoa, salvarPresente, tirarParente, type DadosPessoa, type Junto, type Momento, type Solto } from './acoes'

export type Pessoa = {
  id: string; nome: string; apelido: string | null; aniversario: string | null; grupos: string[]; sexo: 'm' | 'f' | null
  telefone: string | null; email: string | null; instagram: string | null; cidade: string | null; como_conheci?: string | null; gostos: string | null
  datas: { nome: string; data: string }[]; lembrar_dias: number | null; pai_id: string | null; mae_id: string | null; par_id: string | null; visto: string | null; revisada?: boolean
}
export type Presente = { id: string; pessoa_id: string; nome: string; dado_em: string | null; desejo_id?: string | null
  /** Migração 0026. */ status?: Status; ocasiao?: string; para_data?: string | null; preco?: number | string | null; link?: string | null; direcao?: 'dei' | 'recebi'; agradeci?: boolean; notas?: string | null }
export type Desejo = { id: string; nome: string; preco: number | null }
type Props = { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; pessoas: Pessoa[]; presentes: Presente[]; orcamentos: Orcamento[]; amigos: AmigoSecreto[]; presentesPronto: boolean; grupos: Grupo[]; lugares: { id: string; nome: string; tipo?: string; bairro?: string | null; pessoa_id?: string | null }[]; visitasL: { lugar_id: string; pessoas: string[] }[]; desejos: Desejo[]; encontrosGrupo: EncontroGrupo[]; soltos: Solto[] }
type Aba = 'presentes' | 'mural' | 'agenda' | 'revisar' | 'aniversarios' | 'grupos' | 'mapa' | 'arvore' | 'importar'
const CORES = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']
const curto = (p: Pessoa) => p.apelido || p.nome.split(' ')[0]
const idadeTexto = (n: number | null) => n == null ? 'aniversário' : `faz ${n} anos`

/** A cor de cada grupo; a pessoa usa a do primeiro grupo marcado (sem grupo: uma cor fixa pelo id). */
const CorGrupos = createContext<Map<string, string>>(new Map())
const useCor = (p: Pessoa) => { const cores = useContext(CorGrupos); return p.grupos.map(g => cores.get(g)).find(Boolean) ?? corDe(p.id) }

function Retrato({ p, mini }: { p: Pessoa; mini?: boolean }) {
  const cor = useCor(p)
  return <span className={`retrato titulo${mini ? ' mini' : ''}`} style={{ '--c': cor } as React.CSSProperties} aria-hidden="true">{iniciais(p.apelido || p.nome)}</span>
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
  const cor = useCor(p)
  return <span className={`pv-av${grande ? ' pv-grande' : ''}`} style={{ background: cor }} aria-hidden="true">{iniciais(p.apelido || p.nome)}</span>
}
const COR_MOMENTO: Record<Momento['tipo'], string> = { encontro: 'var(--mundo)', visita: 'var(--mundo)', evento: 'var(--hoje)', tarefa: 'var(--casa)', acerto: 'var(--dinheiro)', diario: 'var(--eu)', indicacao: 'var(--cultura)' }

export function TelaPessoas(props: Props) {
  const { pessoas, hoje } = props
  const { ocupado, rodar } = useRodar()
  const celular = useCelular()
  const [aba, setAba] = useState<Aba>(props.abaInicial === 'mapa' || props.abaInicial === 'agenda' ? 'mural' : props.abaInicial)
  const [aberta, setAberta] = useState<string | null>(props.abrir ?? null)
  const [fichaM, setFichaM] = useState(Boolean(props.abrir))
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(props.novo ? 'nova' : null)
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [rapido, setRapido] = useState('')
  const grupos = props.grupos
  const cores = new Map(grupos.map(g => [g.id, g.cor]))
  const discretos = new Set(grupos.filter(g => g.discreto).map(g => g.id))
  // Grupo discreto (Vida amorosa): fora do mural geral; a pessoa só aparece ao filtrar por um grupo dela.
  const escondida = (p: Pessoa) => p.grupos.some(g => discretos.has(g))
  const aniversariantes = pessoas.filter(p => p.aniversario).map(p => ({ p, ...proximoAniversario(p.aniversario!, hoje) })).sort((a, b) => a.faltam - b.faltam)
  const niver = new Map(aniversariantes.map(a => [a.p.id, a]))
  const atrasadas = new Set(pessoas.filter(p => atrasado(lembrarEm(p, grupos), p.visto, hoje)).map(p => p.id))
  const naoRevisadas = pessoas.filter(p => !p.revisada).length
  const proximos = aniversariantes.filter(a => a.faltam <= 60 && !escondida(a.p)).slice(0, 8)
  const semGrupo = pessoas.filter(p => !p.grupos.length).length
  const filtradas = pessoas.filter(p => (filtro ? (filtro === '__tempo' ? atrasadas.has(p.id) && !escondida(p) : filtro === '__sem' ? !p.grupos.length : p.grupos.includes(filtro)) : !escondida(p))
    && (!busca || normal(`${p.nome} ${p.apelido ?? ''} ${nomesDe(p, grupos).join(' ')}`).includes(normal(busca))))
  const atencao = filtradas.filter(p => (niver.get(p.id)?.faltam ?? 99) <= 14 || atrasadas.has(p.id))
  const lido = lerRapido(rapido, grupos)
  const nomeGrupo = (id: string) => grupos.find(g => g.id === id)?.nome ?? ''
  // Seções: uma por grupo (quem está em dois aparece nos dois). Os discretos só quando filtrados.
  const secoes = filtro && filtro !== '__tempo' && filtro !== '__sem' ? grupos.filter(g => g.id === filtro) : grupos.filter(g => !g.discreto)
  const pessoa = pessoas.find(p => p.id === aberta) ?? (!celular && aba === 'mural' && !props.abrir ? atencao[0] ?? filtradas[0] : undefined)
  const abrir = (id: string) => { setAberta(id); setFichaM(true); setAba('mural') }

  const linha = (p: Pessoa) => {
    const a = niver.get(p.id), dias = p.visto ? Math.round((Date.parse(hoje) - Date.parse(p.visto)) / 864e5) : null
    const tag = a && a.faltam <= 14 ? <span className="pv-tag pv-niver">{a.faltam === 0 ? 'aniversário hoje' : `aniversário em ${a.faltam} ${a.faltam === 1 ? 'dia' : 'dias'}`}</span>
      : atrasadas.has(p.id) ? <span className="pv-tag pv-tempo">{dias != null ? `${dias} dias sem ver` : 'nunca anotado'}</span>
      : <small className="pv-suave">{p.visto ? `viu ${haQuanto(p.visto, hoje)}` : ''}</small>
    return <button key={p.id} className={`pv-linha${p.id === pessoa?.id ? ' pv-on' : ''}`} onClick={() => abrir(p.id)}><Av p={p} />
      <span className="pv-meio"><b>{p.nome}</b><small>{nomesDe(p, grupos).join(' · ') || 'sem grupo'}</small></span>{tag}</button>
  }
  const secao = (titulo: string, l: Pessoa[], chave = titulo) => l.length > 0 && <section key={chave}><div className="pv-grupo"><span>{titulo}</span><span>{l.length}</span></div>{l.map(linha)}</section>
  const ficha = pessoa && <Ficha key={pessoa.id} p={pessoa} {...props} irPara={abrir} voltar={() => setFichaM(false)} editar={() => setEditando(pessoa)} />
  const TITULOS: Partial<Record<Aba, string>> = { presentes: 'Presentes', aniversarios: 'Aniversários', agenda: 'Agenda', grupos: 'Grupos e encontros', mapa: 'Mapa', arvore: 'Árvore', revisar: 'Revisar contatos', importar: 'Importar contatos' }

  return (
    <CorGrupos.Provider value={cores}>
    <main className="pessoas-v pv" style={{ '--cor': 'var(--mundo)' } as React.CSSProperties}>
      <Topo icone={Users} titulo="Pessoas"
        acoes={<><MenuMais itens={[
          { nome: 'Presentes', icone: Gift, n: props.presentes.filter(x => comoL(x).direcao === 'dei' && ['comprado', 'embrulhado'].includes(comoL(x).status)).length || null, onClick: () => setAba('presentes') },
          { nome: 'Grupos e encontros', icone: UsersRound, n: props.encontrosGrupo.filter(e => e.data >= hoje).length || null, onClick: () => setAba('grupos') },
          { nome: 'Árvore', icone: GitFork, onClick: () => setAba('arvore') },
          { nome: 'Revisar contatos', n: naoRevisadas || null, icone: ListChecks, onClick: () => setAba('revisar') },
          { nome: 'Importar contatos', icone: Upload, onClick: () => setAba('importar') },
        ]} /><BotaoNovo nome="Pessoa" onClick={() => setEditando('nova')} /></>} />
      {aba !== 'mural' && <div className="topo-barra"><button className="mu-chip" onClick={() => setAba('mural')}>← Pessoas</button><b>{TITULOS[aba]}</b></div>}

      {aba === 'mural' && <>
        {props.soltos.length > 0 && <Soltos soltos={props.soltos} pessoas={pessoas} lugares={props.lugares} />}
        <div className="pv-app">
          <div className="pv-lado">
            <input className="pv-busca pv-busca-topo" placeholder="Procurar pessoa" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Procurar pessoa" />
            {!busca && proximos.length > 0 && <section className="pv-niveres" aria-label="Próximos aniversários">
              <div className="pv-grupo"><span>Próximos aniversários</span><button onClick={() => setAba('aniversarios')}>ver todos</button></div>
              <div className="pv-niver-fila">{proximos.map(a => <button key={a.p.id} className="pv-niver-c" onClick={() => abrir(a.p.id)}><Av p={a.p} />
                <b>{curto(a.p)}</b><small>{a.faltam === 0 ? 'hoje' : a.faltam === 1 ? 'amanhã' : `em ${a.faltam} dias`}</small></button>)}</div>
            </section>}
            <div className="pv-filtros">
              <button className="pv-chip" aria-pressed={!filtro} onClick={() => setFiltro('')}>Todos {pessoas.length}</button>
              {grupos.filter(g => pessoas.some(p => p.grupos.includes(g.id))).map(g => <button key={g.id} className="pv-chip" aria-pressed={filtro === g.id} onClick={() => setFiltro(filtro === g.id ? '' : g.id)}>
                <i className="pv-pt" style={{ background: g.cor }} />{g.nome}</button>)}
              {atrasadas.size > 0 && <button className="pv-chip" aria-pressed={filtro === '__tempo'} onClick={() => setFiltro(filtro === '__tempo' ? '' : '__tempo')}>Faz tempo {atrasadas.size}</button>}
              {semGrupo > 0 && semGrupo < pessoas.length && <button className="pv-chip" aria-pressed={filtro === '__sem'} onClick={() => setFiltro(filtro === '__sem' ? '' : '__sem')}>Sem grupo {semGrupo}</button>}
            </div>
            <div className="pv-lista">
              {!pessoas.length && <p className="pv-vazio">Ninguém ainda. Escreva acima ("Ana, amiga da faculdade, 12/03") ou importe os contatos.</p>}
              {secao('Pedem atenção', atencao)}
              {secoes.map(g => secao(g.nome, filtradas.filter(p => p.grupos.includes(g.id)), g.id))}
              {secao(semGrupo === pessoas.length ? 'Todo mundo' : 'Sem grupo', filtradas.filter(p => !p.grupos.length))}
            </div>
            <form className="pv-rapido" onSubmit={e => { e.preventDefault(); if (!lido) return
              let id = ''
              rodar(async () => { const r = await salvarPessoa({ nome: lido.nome, apelido: '', aniversario: lido.aniversario, grupos: lido.grupos, sexo: lido.sexo ?? '', telefone: '', email: '', instagram: '', cidade: lido.cidade, como_conheci: lido.como_conheci.join(', '), gostos: '', lembrar_dias: '', datas: [] }); id = r.id ?? ''; return r },
                `${lido.nome} salva. Complete depois na ficha.`, () => { setRapido(''); if (id) abrir(id) }) }}>
              <UserPlus size={18} className="pv-suave" />
              <input value={rapido} onChange={e => setRapido(e.target.value)} placeholder="Cadastro rápido: 'Ana, amiga da faculdade, 12/03'" aria-label="Pessoa rápida" />
              <button className="btn-hoje" disabled={ocupado || !lido}>Salvar</button>
            </form>
            {lido && <div className="pv-parse"><span>nome: {lido.nome}</span>{lido.grupos.map(g => <span key={g}>grupo: {nomeGrupo(g)}</span>)}{lido.sexo && <span>{lido.sexo === 'f' ? 'Ela' : 'Ele'}</span>}
              {lido.aniversario && <span>aniversário: {dm(lido.aniversario)}</span>}{lido.cidade && <span>cidade: {lido.cidade}</span>}{lido.como_conheci.map((n, i) => <span key={i}>como conheci: {n}</span>)}</div>}
          </div>
          {!celular && <div className="pv-ficha">{ficha ?? <p className="pv-vazio">Escolha alguém.</p>}</div>}
          {celular && fichaM && ficha && createPortal(<div className="pv pv-ficha pv-ficha-m">{ficha}</div>, document.body)}
        </div>
      </>}

      {aba === 'presentes' && <AbaPresentes pessoas={pessoas} presentes={props.presentes} desejos={props.desejos} orcamentos={props.orcamentos} amigos={props.amigos} hoje={hoje} pronto={props.presentesPronto} abrir={abrir} />}
      {aba === 'aniversarios' && <Aniversarios lista={aniversariantes} hoje={hoje} presentes={props.presentes} abrir={abrir} />}
      {aba === 'grupos' && <Grupos pessoas={pessoas} encontros={props.encontrosGrupo} grupos={grupos} hoje={hoje} />}
      {aba === 'arvore' && <><GalhosPorGrupo pessoas={pessoas} grupos={grupos} abrir={abrir} /><Arvore pessoas={pessoas} abrir={abrir} /></>}
      {aba === 'importar' && <Importar pessoas={pessoas} />}
      {aba === 'revisar' && <Revisar pessoas={pessoas} grupos={grupos} hoje={hoje} comPresente={new Set(props.presentes.map(x => x.pessoa_id))} />}

      {editando && <Editar p={editando === 'nova' ? null : editando} grupos={grupos} fechar={() => setEditando(null)} salvo={id => { setEditando(null); abrir(id) }} apagado={() => { setEditando(null); setAberta(null); setFichaM(false) }} />}
    </main>
    </CorGrupos.Provider>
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

function Ficha({ p, pessoas, presentes, grupos, desejos, hoje, lugares, visitasL, voltar, editar, irPara }: Props & { p: Pessoa; voltar: () => void; editar: () => void; irPara: (id: string) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [momentos, setMomentos] = useState<Momento[]>()
  const [filmesJuntos, setFilmesJuntos] = useState<Junto[]>([])
  const [encontro, setEncontro] = useState<{ data: string; nota: string } | null>(null)
  const [presente, setPresente] = useState('')
  const [versao, setVersao] = useState(0)
  useEffect(() => { linhaDoTempo(p.id).then(r => { if (r.erro) return avisar(r.erro); setMomentos(r.momentos); setFilmesJuntos(r.juntos ?? []) }) }, [p.id, versao]) // eslint-disable-line react-hooks/exhaustive-deps
  const aniv = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
  const doDela = presentes.filter(x => x.pessoa_id === p.id)
  const ideias = doDela.filter(x => !x.dado_em && x.direcao !== 'recebi'), dados = doDela.filter(x => x.dado_em && x.direcao !== 'recebi')
  const lembrar = lembrarEm(p, grupos)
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
        <div className="pv-rel">{[p.nome !== curto(p) && p.nome, ...nomesDe(p, grupos), p.cidade, p.instagram && `@${p.instagram}`].filter(Boolean).join(' · ')}</div></div>
      <div className="pv-acoes">
        {zap && <a className="pv-btn" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>}
        <button className="pv-btn pv-forte" onClick={() => setEncontro(encontro ? null : { data: hoje, nota: '' })}><CalendarPlus size={15} />Nos vimos</button>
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
        {filmesJuntos.length > 0 && <>
          <h3 className="pv-sec">Vocês viram juntos</h3>
          <div className="pv-juntos">{filmesJuntos.map(t => <Link key={t.id} href={`/filmes?t=${t.id}`} title={t.titulo}><Capa img={imagemDe(t.foto, imagemTmdb(t.poster, 'w185'))} titulo={t.titulo} /></Link>)}</div>
        </>}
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
              <button className="pv-chip" disabled={ocupado} onClick={() => rodar(() => salvarPresente({ ...x, preco: x.preco == null ? undefined : Number(x.preco), link: undefined, notas: undefined, status: 'entregue', dado_em: hoje }), 'Marcado como dado')}>já dei</button>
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
            {p.telefone && <><span>Telefone</span><a href={`tel:${p.telefone}`}>{p.telefone}</a></>}
            {p.email && <><span>E-mail</span><a href={`mailto:${p.email}`}>{p.email}</a></>}
            {p.datas.map((d, i) => <Fragment key={i}><span>{d.nome}</span><span>{dma(d.data)}</span></Fragment>)}
            {lembrar && <><span>Lembrar</span><span>se não vir em {lembrar} dias{lembrar !== p.lembrar_dias ? ' (pelo grupo)' : ''}</span></>}
          </div>
          {!p.gostos && !p.como_conheci && !p.telefone && !p.email && !p.datas.length && <p className="pv-vazio" style={{ padding: 0 }}>Nada anotado. <button className="pv-chip" onClick={editar}>Completar</button></p>}
        </div>

        <Familia p={p} pessoas={pessoas} irPara={irPara} />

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

const PAPEIS: [Papel, string][] = [['pai', 'Pai'], ['mae', 'Mãe'], ['filho', 'Filho(a)'], ['irmao', 'Irmão(ã)'], ['par', 'Par (namoro, casamento)']]

/** Parentes: grava só pai, mãe e par; o resto aparece sozinho. Só os vínculos gravados têm "×". */
export function Familia({ p, pessoas, irPara }: { p: Pessoa; pessoas: Pessoa[]; irPara?: (id: string) => void }) {
  const { ocupado, rodar } = useRodar()
  const [novo, setNovo] = useState<{ papel: Papel | ''; id: string; sexo: '' | 'm' | 'f' } | null>(null)
  const parentes = parentesDe(p.id, pessoas)
  const porId = new Map(pessoas.map(x => [x.id, x]))
  const ja = new Set(parentes.map(x => x.id))
  const precisaSexo = novo?.papel === 'filho' && !p.sexo
  return <div className="pv-box"><h3 className="pv-sec">Família</h3>
    <div className="pv-arvore">{parentes.map(x => { const o = porId.get(x.id)!
      return <span key={x.id}><button type="button" onClick={() => irPara?.(o.id)}><Av p={o} />{curto(o)} · {x.rotulo}</button>
        {x.papel && <button className="pv-x" disabled={ocupado} onClick={() => rodar(() => tirarParente(p.id, x.papel!, o.id), 'Desfeito')} aria-label={`Desfazer: ${o.nome} ${x.rotulo}`}>×</button>}</span> })}
      {!novo && <button className="pv-chip pv-trac" onClick={() => setNovo({ papel: '', id: '', sexo: '' })}><Plus size={14} />Adicionar parente</button>}</div>
    {!parentes.length && !novo && <p className="pv-suave pv-peq">Ligue pai, mãe, filhos, irmãos ou o par. Avós, tios, primos, sobrinhos, sogros e cunhados aparecem sozinhos.</p>}
    {novo && <form className="pv-em-linha" style={{ marginTop: 8, flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); if (!novo.papel) return
      rodar(() => adicionarParente(p.id, novo.papel as Papel, novo.id, novo.sexo || undefined), 'Parente ligado', () => setNovo(null)) }}>
      <select className="mu-in" value={novo.papel} onChange={e => setNovo({ ...novo, papel: e.target.value as Papel })} aria-label="Quem é">
        <option value="">É… de {curto(p)}</option>{PAPEIS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      <select className="mu-in" value={novo.id} onChange={e => setNovo({ ...novo, id: e.target.value })} aria-label="Quem">
        <option value="">Quem?</option>{pessoas.filter(x => x.id !== p.id && !ja.has(x.id)).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
      {precisaSexo && <span className="mu-chips" role="group" aria-label={`${curto(p)} é`}>{curto(p)} é:
        <button type="button" className="pv-chip" aria-pressed={novo.sexo === 'm'} onClick={() => setNovo({ ...novo, sexo: 'm' })}>pai</button>
        <button type="button" className="pv-chip" aria-pressed={novo.sexo === 'f'} onClick={() => setNovo({ ...novo, sexo: 'f' })}>mãe</button></span>}
      <button className="pv-chip" disabled={ocupado || !novo.papel || !novo.id || (precisaSexo && !novo.sexo)}>Ligar</button>
      <button type="button" className="pv-chip" onClick={() => setNovo(null)}>Cancelar</button>
    </form>}
  </div>
}

function Editar({ p, grupos, fechar, salvo, apagado }: { p: Pessoa | null; grupos: Grupo[]; fechar: () => void; salvo: (id: string) => void; apagado: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState<DadosPessoa>(() => ({
    id: p?.id, nome: p?.nome ?? '', apelido: p?.apelido ?? '', aniversario: p?.aniversario ?? '', grupos: p?.grupos ?? [], sexo: p?.sexo ?? '', telefone: p?.telefone ?? '',
    email: p?.email ?? '', instagram: p?.instagram ?? '', cidade: p?.cidade ?? '', como_conheci: p?.como_conheci ?? '', gostos: p?.gostos ?? '', lembrar_dias: p?.lembrar_dias?.toString() ?? '',
    datas: p?.datas ?? [],
  }))
  const [mais, setMais] = useState(Boolean(p))
  const [novoId, setNovoId] = useState('')
  const campo = (k: Exclude<keyof DadosPessoa, 'datas' | 'id' | 'grupos' | 'sexo'>, nome: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <Campo nome={nome}><input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></Campo>
  const alternar = (id: string) => setF({ ...f, grupos: f.grupos.includes(id) ? f.grupos.filter(g => g !== id) : [...f.grupos, id] })
  // Grupos e Ele/Ela ficam à vista mesmo no cadastro curto: são toques, não digitação.
  const escolhas = <>
    <Campo nome="Grupos"><span className="mu-chips">{grupos.map(g => <button key={g.id} type="button" className="pv-chip" aria-pressed={f.grupos.includes(g.id)} onClick={() => alternar(g.id)}>
      <i className="pv-pt" style={{ background: g.cor }} />{g.nome}</button>)}
      <NovoGrupo grupos={grupos} aoCriar={id => setF(x => ({ ...x, grupos: x.grupos.includes(id) ? x.grupos : [...x.grupos, id] }))} /></span></Campo>
    <Campo nome="Ele ou ela (opcional)"><span className="mu-chips">{([['m', 'Ele'], ['f', 'Ela']] as const).map(([v, n]) =>
      <button key={v} type="button" className="pv-chip" aria-pressed={f.sexo === v} onClick={() => setF({ ...f, sexo: f.sexo === v ? '' : v })}>{n}</button>)}</span></Campo>
  </>
  const salvar = () => rodar(async () => { const r = await salvarPessoa(f); if (r.id) setNovoId(r.id); return r }, 'Salvo')
  useEffect(() => { if (novoId) salvo(novoId) }, [novoId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialogo titulo={p ? 'Editar' : 'Quem é?'} fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); salvar() }}>
        {campo('nome', 'Nome', { autoFocus: !p, required: true, placeholder: 'Só o nome já basta' })}
        {escolhas}
        {!mais && <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button><button type="button" className="botao secundario" onClick={() => setMais(true)}>Aniversário, contato e mais</button></div>}
        {mais && <>
          <div className="mu-grade2">
            {campo('apelido', 'Apelido')}
            {campo('aniversario', 'Aniversário (sem o ano? use 1900)', { type: 'date' })}
            {campo('telefone', 'Telefone', { type: 'tel' })}
            {campo('email', 'E-mail', { type: 'email' })}
            {campo('instagram', 'Instagram')}
            {campo('cidade', 'Cidade')}
            {campo('lembrar_dias', 'Lembrar se eu não vir em (dias)', { type: 'number', min: 1, max: 730, placeholder: 'o do grupo, se houver' })}
          </div>
          <Campo nome="Como conheci"><textarea rows={2} placeholder="A história de como vocês se conheceram" value={f.como_conheci} onChange={e => setF({ ...f, como_conheci: e.target.value })} /></Campo>
          <Campo nome="Gostos e restrições"><textarea rows={2} value={f.gostos} onChange={e => setF({ ...f, gostos: e.target.value })} /></Campo>
          <Campo nome="Outras datas">
            {f.datas.map((d, i) => <span key={i} className="mu-em-linha">
              <input className="mu-in" placeholder="Ex.: casamento" value={d.nome} onChange={e => setF({ ...f, datas: f.datas.map((x, j) => j === i ? { ...x, nome: e.target.value } : x) })} />
              <input className="mu-in" type="date" value={d.data} onChange={e => setF({ ...f, datas: f.datas.map((x, j) => j === i ? { ...x, data: e.target.value } : x) })} />
              <button type="button" className="mu-chip" onClick={() => setF({ ...f, datas: f.datas.filter((_, j) => j !== i) })} aria-label="Tirar data">×</button></span>)}
            <button type="button" className="mu-chip" style={{ alignSelf: 'start' }} onClick={() => setF({ ...f, datas: [...f.datas, { nome: '', data: '' }] })}>+ data</button>
          </Campo>
          <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button>
            {p && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${p.nome}, com presentes e encontros?`) && rodar(() => apagarPessoa(p.id), 'Apagado', apagado)}>Apagar</button>}</div>
        </>}
      </form>
    </Dialogo>
  )
}

/** Família: quem tem pai ou mãe ligados, e os pares. */
function Arvore({ pessoas, abrir }: { pessoas: Pessoa[]; abrir: (id: string) => void }) {
  const filhos = (ids: string[]) => pessoas.filter(p => ids.includes(p.pai_id ?? '') || ids.includes(p.mae_id ?? ''))
  const par = (id: string) => {
    const doLaco = pessoas.filter(p => p.id === id ? p.par_id : p.par_id === id).map(p => p.id === id ? p.par_id! : p.id)
    const dosFilhos = filhos([id]).flatMap(f => [f.pai_id, f.mae_id]).filter(x => x && x !== id) as string[]
    return [...new Set([...doLaco, ...dosFilhos])]
  }
  const naFamilia = pessoas.filter(p => p.pai_id || p.mae_id || p.par_id || filhos([p.id]).length)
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
  if (!naFamilia.length) return <p className="livre">Opcional. Na ficha de alguém, toque em “Adicionar parente” para a árvore aparecer.</p>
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
