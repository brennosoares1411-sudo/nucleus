'use client'
// Pessoas: o próximo aniversário (com o presente) no alto e as pessoas em fileiras por grupo; o nome é a arte do cartão.
// A ficha abre no painel do lado (folha no iPhone). O campo do alto procura e também cadastra ("Ana, amiga, 12/03").
// Nada de Pessoas vai ao Gemini. Endereço de casa fica em Lugares e não sai do Nucleus.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarPlus, Link2, ListChecks, Lock, MessageCircle, Pencil, Plus, Upload, UserPlus, UsersRound } from 'lucide-react'
import './pessoas.css'
import { salvarLugar } from '../lugares/acoes'
import { haQuanto, lerMeta, lerVCard, normal, proximoAniversario, type Contato } from '@/lib/mundo'
import { lembrarEm, lerRapido, nomesDe, parentesDe, type Grupo, type Papel } from '@/lib/familia'
import { chamar, corDaPessoa, corpo } from '@/lib/letreiro'
import { Campo, Dialogo, MESES, brl, dm, dma, useRodar } from '../mundo-comum'
import { Capa, imagemDe, imagemTmdb } from '../cultura-comum'
import { Fileira } from '../cultura-nova'
import { Painel } from '../painel'
import { Dobrado, NomeArte, PaginaMundo, Placa, Volta, cores, css, focarCampo } from '../mundo-novo'
import { Revisar } from './revisar'
import { AbaPresentes, LinhaPresente, aFazer, comoL, type AmigoSecreto, type Orcamento } from './presentes'
import type { Status } from '@/lib/presentes'
import { Grupos, NovoGrupo, type EncontroGrupo } from './extras'
import { adicionarParente, anotarEncontro, apagarDe, apagarPessoa, importarPessoas, ligarInstagram, ligarSoltos, linhaDoTempo, salvarPessoa, salvarPresente, tirarParente, type DadosPessoa, type Junto, type Momento, type Solto } from './acoes'

export type Pessoa = {
  id: string; nome: string; apelido: string | null; aniversario: string | null; grupos: string[]; sexo: 'm' | 'f' | null
  telefone: string | null; email: string | null; instagram: string | null; cidade: string | null; como_conheci?: string | null; gostos: string | null
  datas: { nome: string; data: string }[]; lembrar_dias: number | null; pai_id: string | null; mae_id: string | null; par_id: string | null; visto: string | null; revisada?: boolean
}
export type Presente = { id: string; pessoa_id: string; nome: string; dado_em: string | null; desejo_id?: string | null
  /** Migração 0026. */ status?: Status; ocasiao?: string; para_data?: string | null; preco?: number | string | null; link?: string | null; direcao?: 'dei' | 'recebi'; agradeci?: boolean; notas?: string | null }
export type Desejo = { id: string; nome: string; preco: number | null }
type LugarMin = { id: string; nome: string; tipo?: string; icone?: string; bairro?: string | null; pessoa_id?: string | null }
type Props = { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; pessoas: Pessoa[]; presentes: Presente[]; orcamentos: Orcamento[]; amigos: AmigoSecreto[]; presentesPronto: boolean; grupos: Grupo[]; lugares: LugarMin[]; visitasL: { lugar_id: string; pessoas: string[] }[]; desejos: Desejo[]; encontrosGrupo: EncontroGrupo[]; soltos: Solto[] }
type Aba = 'mural' | 'aniversarios' | 'presentes' | 'arvore' | 'grupos' | 'revisar' | 'soltos' | 'importar'
const ABAS: { id: Aba; nome: string }[] = [{ id: 'mural', nome: 'Pessoas' }, { id: 'aniversarios', nome: 'Aniversários' }, { id: 'presentes', nome: 'Presentes' }, { id: 'arvore', nome: 'Árvore' }]
const DO_MENU: Partial<Record<Aba, string>> = { grupos: 'Grupos e encontros', revisar: 'Revisar contatos', soltos: 'Nomes soltos', importar: 'Importar contatos' }
const MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado']
const curto: (p: Pessoa) => string = chamar
type Niver = { p: Pessoa } & ReturnType<typeof proximoAniversario>
const falta = (n: number) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`
const diaLongo = (d: string) => `${Number(d.slice(8, 10))} de ${MES_LONGO[Number(d.slice(5, 7)) - 1]}`
const quandoFaz = (a: ReturnType<typeof proximoAniversario>) => `${a.idade == null ? 'Aniversário' : `Faz ${a.idade} anos`} ${a.faltam > 1 && a.faltam < 7 ? SEMANA[new Date(`${a.data}T12:00:00Z`).getUTCDay()] : falta(a.faltam)}, ${diaLongo(a.data)}`
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase()
const Av = ({ p }: { p: Pessoa }) => { const [b, t] = corDaPessoa(p.id); return <span className="pv-av" style={{ background: b, color: t }} aria-hidden="true">{iniciais(p.apelido || p.nome)}</span> }
const Cartao = ({ p, abrir, sub = p.nome, semDia }: { p: Pessoa; abrir: (id: string) => void; sub?: string; semDia?: boolean }) =>
  <button className="mn-pc" onClick={() => abrir(p.id)}><NomeArte id={p.id} nome={curto(p)} alto={!semDia && p.aniversario ? dm(p.aniversario) : null} /><small>{sub}</small></button>

export function TelaPessoas(props: Props) {
  const { pessoas, presentes, hoje, grupos } = props
  const { ocupado, rodar } = useRodar()
  const [aba, setAba] = useState<Aba>(props.abaInicial)
  const [aberta, setAberta] = useState<string | null>(props.abrir)
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(props.novo ? 'nova' : null)
  const [busca, setBusca] = useState('')
  const [todos, setTodos] = useState<string | null>(null) // id do grupo, ou '__sem'
  const discretos = grupos.filter(g => g.discreto)
  // Grupo discreto (Vida amorosa): fora das fileiras, dos aniversários e da busca; só abre no fim da página.
  const escondida = (p: Pessoa) => p.grupos.some(g => discretos.some(d => d.id === g))
  const visiveis = pessoas.filter(p => !escondida(p))
  const nivers: Niver[] = visiveis.filter(p => p.aniversario).map(p => ({ p, ...proximoAniversario(p.aniversario!, hoje) })).sort((a, b) => a.faltam - b.faltam)
  const naoRevisadas = pessoas.filter(p => !p.revisada).length
  const pessoa = pessoas.find(p => p.id === aberta)
  const ir = (a: Aba) => { setAba(a); setTodos(null); scrollTo({ top: 0 }) }

  const q = normal(busca)
  const achadas = !q ? [] : pessoas.filter(p => escondida(p) ? q.length > 2 && [curto(p), p.nome].some(n => normal(n) === q) // só com o nome inteiro, para não cadastrar de novo
    : normal(`${p.nome} ${p.apelido ?? ''} ${nomesDe(p, grupos).join(' ')}`).includes(q))
  const lido = lerRapido(busca, grupos)
  const cadastrar = () => { if (!lido) return
    let id = ''
    rodar(async () => { const r = await salvarPessoa({ nome: lido.nome, apelido: '', aniversario: lido.aniversario, grupos: lido.grupos, sexo: lido.sexo ?? '', telefone: '', email: '', instagram: '', cidade: lido.cidade, como_conheci: lido.como_conheci.join(', '), gostos: '', lembrar_dias: '', datas: [] }); id = r.id ?? ''; return r },
      `${lido.nome} entrou. Complete quando quiser.`, () => { setBusca(''); if (id) setAberta(id) })
  }
  const entendido = lido && [...lido.grupos.map(g => grupos.find(x => x.id === g)?.nome), lido.sexo && (lido.sexo === 'f' ? 'ela' : 'ele'), lido.aniversario && `aniversário ${dm(lido.aniversario)}`, lido.cidade, ...lido.como_conheci].filter(Boolean).join(', ')

  const doGrupo = (id: string) => id === '__sem' ? pessoas.filter(p => !p.grupos.length) : pessoas.filter(p => p.grupos.includes(id))
  const fileira = (id: string, nome: string) => { const l = doGrupo(id)
    return l.length > 0 && <Fileira key={id} titulo={nome} n={l.length} classe="pe" verTudo={l.length > 5 ? () => { setTodos(id); scrollTo({ top: 0 }) } : undefined}>{l.slice(0, 30).map(p => <Cartao key={p.id} p={p} abrir={setAberta} />)}</Fileira> }

  return (
    <PaginaMundo titulo="Pessoas" dica='Procurar ou adicionar: "Ana, amiga, 12/03"' busca={busca} setBusca={setBusca} ocupado={ocupado}
      achados={achadas.map(p => ({ id: p.id, arte: <NomeArte id={p.id} nome={curto(p)} />, nome: curto(p), sub: [p.nome !== curto(p) && p.nome, ...nomesDe(p, grupos)].filter(Boolean).join(' · '), abrir: () => setAberta(p.id) }))}
      adicionar={lido ? { nome: `Adicionar ${lido.nome}`, sub: entendido || 'só o nome já basta', fn: cadastrar } : null}
      menu={[
        { nome: 'Preencher ficha completa', icone: UserPlus, onClick: () => setEditando('nova') },
        { nome: 'Grupos e encontros', icone: UsersRound, n: props.encontrosGrupo.filter(e => e.data >= hoje).length || null, onClick: () => ir('grupos') },
        { nome: 'Importar contatos', icone: Upload, onClick: () => ir('importar') },
        { nome: 'Revisar contatos', icone: ListChecks, n: naoRevisadas || null, onClick: () => ir('revisar') },
        ...(props.soltos.length ? [{ nome: 'Ligar nomes soltos', icone: Link2, n: props.soltos.length, onClick: () => ir('soltos') }] : []),
      ]}
      abas={ABAS} aba={DO_MENU[aba] ? null : aba} mudar={ir}
      painel={<>
        {pessoa && <Ficha key={pessoa.id} p={pessoa} {...props} irPara={setAberta} fechar={() => setAberta(null)} editar={() => setEditando(pessoa)} />}
        {editando && <Editar p={editando === 'nova' ? null : editando} grupos={grupos} fechar={() => setEditando(null)} salvo={id => { setEditando(null); setAberta(id) }} apagado={() => { setEditando(null); setAberta(null) }} />}
      </>}>
      {DO_MENU[aba] && <Volta para="Pessoas" titulo={DO_MENU[aba]!} voltar={() => ir('mural')} />}

      {aba === 'mural' && !pessoas.length && <section className="mn-vz"><div><h2 className="titulo">Quem é a primeira pessoa?</h2>
        <p>Escreva no campo do alto o nome e o que souber: “Ana, amiga da faculdade, 12/03”. O resto você completa quando quiser.</p>
        <div className="mn-chs"><button className="mn-bt" onClick={focarCampo}><Plus />Adicionar alguém</button><button className="mn-bt s" onClick={() => ir('importar')}>Importar contatos</button></div></div>
        <div className="mn-ex" aria-hidden>{[['Mãe', '23 dez'], ['Bia', '11 jan'], ['Rafa', '26 dez'], ['Vó', '30 dez']].map(([n, d], i) => <NomeArte key={n} id={'aegc'[i]} nome={n} alto={d} />)}</div></section>}

      {aba === 'mural' && pessoas.length > 0 && !todos && <>
        {naoRevisadas > 0 && <p className="mn-aviso">{naoRevisadas === 1 ? '1 contato espera' : `${naoRevisadas} contatos esperam`} revisão. <button onClick={() => ir('revisar')}>Revisar</button></p>}
        {nivers[0] && <Destaque a={nivers[0]} presentes={presentes} hoje={hoje} pronto={props.presentesPronto} abrir={setAberta} />}
        {nivers.length > 1 && <section className="pe-depois"><header><h3>Depois</h3><button onClick={() => ir('aniversarios')}>O ano todo</button></header>
          <div className="pe-vem">{nivers.slice(1, 6).map(a => { const dele = presentes.filter(x => x.pessoa_id === a.p.id && aFazer(x))
            return <button key={a.p.id} onClick={() => setAberta(a.p.id)}><span className="pe-dia titulo" style={cores(corDaPessoa(a.p.id))}>{Number(a.data.slice(8))}<small>{MESES[Number(a.data.slice(5, 7)) - 1]}</small></span>
              <span><b>{curto(a.p)}</b><i>{dele.some(x => comoL(x).status !== 'ideia') ? 'presente pronto' : dele.length ? 'tem ideia' : falta(a.faltam)}</i></span></button> })}</div></section>}
        {grupos.filter(g => !g.discreto).map(g => fileira(g.id, g.nome))}
        {fileira('__sem', 'Sem grupo')}
        {discretos.map(g => { const l = doGrupo(g.id)
          return l.length > 0 && <Dobrado key={g.id} titulo={g.nome} sub="grupo discreto, só abre aqui"><div className="mn-grade">{l.map(p => <Cartao key={p.id} p={p} abrir={setAberta} />)}</div></Dobrado> })}
      </>}
      {aba === 'mural' && todos && <><Volta para="Pessoas" titulo={todos === '__sem' ? 'Sem grupo' : grupos.find(g => g.id === todos)?.nome ?? ''} n={doGrupo(todos).length} voltar={() => setTodos(null)} />
        <div className="mn-grade">{doGrupo(todos).map(p => <Cartao key={p.id} p={p} abrir={setAberta} />)}</div></>}

      {aba === 'aniversarios' && <Ano lista={nivers} hoje={hoje} abrir={setAberta} />}
      {aba === 'presentes' && <AbaPresentes pessoas={pessoas} presentes={presentes} desejos={props.desejos} orcamentos={props.orcamentos} amigos={props.amigos} hoje={hoje} pronto={props.presentesPronto} abrir={setAberta} />}
      {aba === 'arvore' && <Arvore pessoas={pessoas} abrir={setAberta} />}
      {aba === 'grupos' && <Grupos pessoas={pessoas} encontros={props.encontrosGrupo} grupos={grupos} hoje={hoje} />}
      {aba === 'importar' && <Importar pessoas={pessoas} />}
      {aba === 'revisar' && <Revisar pessoas={pessoas} grupos={grupos} hoje={hoje} comPresente={new Set(presentes.map(x => x.pessoa_id))} />}
      {aba === 'soltos' && <Soltos soltos={props.soltos} pessoas={pessoas} lugares={props.lugares} />}
    </PaginaMundo>
  )
}

/** Uma ideia de presente em uma linha; com aniversário, já fica para a próxima data. */
function NovaIdeia({ p, hoje, pronto, dica }: { p: Pessoa; hoje: string; pronto: boolean; dica: string }) {
  const { ocupado, rodar } = useRodar()
  const [nome, setNome] = useState('')
  return <form className="mn-linha" onSubmit={e => { e.preventDefault(); if (!nome.trim()) return
    rodar(() => salvarPresente({ pessoa_id: p.id, nome, dado_em: null, ...(pronto && p.aniversario ? { status: 'ideia', ocasiao: 'Aniversário', para_data: proximoAniversario(p.aniversario, hoje).data } : {}) }), 'Ideia anotada', () => setNome('')) }}>
    <input value={nome} onChange={e => setNome(e.target.value)} placeholder={dica} aria-label={`${dica} para ${curto(p)}`} /><button className="mn-bt" disabled={ocupado || !nome.trim()}>Anotar</button></form>
}

function Destaque({ a, presentes, hoje, pronto, abrir }: { a: Niver; presentes: Presente[]; hoje: string; pronto: boolean; abrir: (id: string) => void }) {
  const nome = curto(a.p), dele = presentes.filter(x => x.pessoa_id === a.p.id && aFazer(x))
  return <section className="pe-dest" style={cores(corDaPessoa(a.p.id))}>
    <div className="pe-dn"><p>{quandoFaz(a)}</p><button className="titulo" style={css({ '--f': `${corpo(nome, 70, 98)}cqw` })} onClick={() => abrir(a.p.id)}>{nome}</button></div>
    <div className="pe-dl"><h2>{dele.length ? 'O presente' : 'Ainda sem presente'}</h2>
      {dele.length > 0 && <div>{dele.slice(0, 4).map(x => <LinhaPresente key={x.id} x={x} hoje={hoje} pronto={pronto} />)}</div>}
      {a.p.gostos && <p>Gosta de {a.p.gostos}</p>}
      <NovaIdeia key={a.p.id} p={a.p} hoje={hoje} pronto={pronto} dica={dele.length ? 'Outra ideia' : 'Uma ideia'} /></div>
  </section>
}

/** O ano em 12 meses, a partir do mês de agora. */
function Ano({ lista, hoje, abrir }: { lista: Niver[]; hoje: string; abrir: (id: string) => void }) {
  const agora = Number(hoje.slice(5, 7)) - 1
  return <>
    {!lista.length && <p className="mn-nada">Nenhum aniversário anotado. Abra uma pessoa, toque em Editar e ponha a data.</p>}
    <div className="pe-ano">{MESES.map((_, i) => (i + agora) % 12).map(m => {
      const l = lista.filter(a => Number(a.p.aniversario!.slice(5, 7)) - 1 === m).sort((a, b) => a.p.aniversario!.slice(5).localeCompare(b.p.aniversario!.slice(5)))
      return <section key={m} className={m === agora ? 'pe-ja' : ''}><h3 className="titulo">{MES_LONGO[m]}</h3>
        {l.map(a => <button key={a.p.id} style={cores(corDaPessoa(a.p.id))} onClick={() => abrir(a.p.id)}><b>{Number(a.p.aniversario!.slice(8))}</b><span>{curto(a.p)}{a.idade != null && `, ${a.idade}`}</span><i /></button>)}
        {!l.length && <p>Ninguém</p>}</section> })}</div>
  </>
}

function Ficha({ p, pessoas, presentes, presentesPronto: pronto, grupos, desejos, hoje, lugares, visitasL, fechar, editar, irPara }: Props & { p: Pessoa; fechar: () => void; editar: () => void; irPara: (id: string) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [momentos, setMomentos] = useState<Momento[]>()
  const [filmes, setFilmes] = useState<Junto[]>([])
  const [encontro, setEncontro] = useState<{ data: string; nota: string } | null>(null)
  const [versao, setVersao] = useState(0)
  const [tudo, setTudo] = useState(false)
  useEffect(() => { linhaDoTempo(p.id).then(r => { if (r.erro) return avisar(r.erro); setMomentos(r.momentos); setFilmes(r.juntos ?? []) }) }, [p.id, versao]) // eslint-disable-line react-hooks/exhaustive-deps
  const aniv = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
  const doDela = presentes.filter(x => x.pessoa_id === p.id)
  const dados = doDela.filter(x => comoL(x).direcao === 'dei' && comoL(x).status === 'entregue')
  const lembrar = lembrarEm(p, grupos)
  const casas = lugares.filter(l => l.pessoa_id === p.id)
  const juntos = new Map<string, number>()
  for (const v of visitasL) if (v.pessoas.includes(p.id)) juntos.set(v.lugar_id, (juntos.get(v.lugar_id) ?? 0) + 1)
  const saem = [...juntos].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ l: lugares.find(x => x.id === id), n })).filter((x): x is { l: LugarMin; n: number } => Boolean(x.l)).slice(0, 6)
  const ano = hoje.slice(0, 4)
  const noAno = new Set(momentos?.filter(m => (m.tipo === 'encontro' || m.tipo === 'visita') && m.data.startsWith(ano)).map(m => m.data)).size
  const desde = momentos?.length ? momentos[momentos.length - 1].data.slice(0, 4) : ''
  const fone = p.telefone?.replace(/\D/g, '')
  const parentes = parentesDe(p.id, pessoas).length
  const nome = curto(p)
  const sobre: [string, React.ReactNode][] = ([
    ['Gosta de', p.gostos], ['Conheci', p.como_conheci], ['Mora em', p.cidade],
    ['Telefone', p.telefone && <a href={`tel:${p.telefone}`}>{p.telefone}</a>], ['E-mail', p.email && <a href={`mailto:${p.email}`}>{p.email}</a>],
    ['Instagram', p.instagram && <a href={`https://www.instagram.com/${encodeURIComponent(p.instagram)}/`} target="_blank" rel="noreferrer">@{p.instagram}</a>],
    ...p.datas.map((d): [string, string] => [d.nome, dma(d.data)]),
    ['Última vez', p.visto && `${haQuanto(p.visto, hoje)}${noAno > 1 ? `, ${noAno} vezes em ${ano}` : ''}`],
    ['Lembrar', lembrar && `se não vir em ${lembrar} dias${lembrar !== p.lembrar_dias ? ' (pelo grupo)' : ''}`],
  ] as [string, React.ReactNode][]).filter(x => x[1])

  return <Painel titulo={nome} classe="mn-pn" fechar={fechar} alto={
    <div className="mn-alto" style={cores(corDaPessoa(p.id))}><b className="titulo" style={css({ '--f': `${corpo(nome, 46, 98)}cqw` })}>{nome}</b>
      <p>{[p.nome !== nome && p.nome, ...nomesDe(p, grupos)].filter(Boolean).join(' · ')}</p>
      <div className="mn-chs">{fone && <a className="mn-bt" href={`https://wa.me/${fone.length <= 11 ? `55${fone}` : fone}`} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a>}
        <button className="mn-bt v" aria-expanded={Boolean(encontro)} onClick={() => setEncontro(encontro ? null : { data: hoje, nota: '' })}><CalendarPlus />Nos vimos</button><button className="mn-bt v" onClick={editar}><Pencil />Editar</button></div></div>}>
    {encontro && <form className="mn-fm" onSubmit={e => { e.preventDefault(); rodar(() => anotarEncontro(p.id, encontro.data, encontro.nota), 'Encontro anotado', () => { setEncontro(null); setVersao(v => v + 1) }) }}>
      <label className="m">Quando<input type="date" max={hoje} value={encontro.data} onChange={e => setEncontro({ ...encontro, data: e.target.value })} /></label>
      <label>Como foi (opcional)<input autoFocus value={encontro.nota} onChange={e => setEncontro({ ...encontro, nota: e.target.value })} /></label>
      <button className="mn-bt" disabled={ocupado}>Guardar</button></form>}

    <section><h3>{aniv ? quandoFaz(aniv) : 'Aniversário não anotado'}</h3>
      {doDela.filter(aFazer).map(x => <LinhaPresente key={x.id} x={x} hoje={hoje} pronto={pronto} apagar deOnde={desejos.some(d => d.id === x.desejo_id) ? 'da Wishlist' : undefined} />)}
      <NovaIdeia p={p} hoje={hoje} pronto={pronto} dica="Ideia de presente" />
      {desejos.length > 0 && <select className="mn-sel pe-wish" value="" aria-label="Escolher da Wishlist" disabled={ocupado}
        onChange={e => { const d = desejos.find(w => w.id === e.target.value); if (d) rodar(() => salvarPresente({ pessoa_id: p.id, nome: d.nome, dado_em: null, desejo_id: d.id }), 'Presente da Wishlist anotado') }}>
        <option value="">Escolher da Wishlist…</option>{desejos.filter(d => !doDela.some(x => x.desejo_id === d.id)).map(d => <option key={d.id} value={d.id}>{d.nome}{d.preco != null ? ` · ${brl(d.preco)}` : ''}</option>)}</select>}
      {dados.length > 0 && <p className="mn-sv" style={{ marginTop: 10 }}>Já dei: {dados.map(x => `${x.nome}${x.dado_em ? ` (${dma(x.dado_em)})` : ''}`).join(', ')}</p>}
    </section>

    <section><h3>Sobre</h3>
      {sobre.length ? <div className="mn-kv">{sobre.flatMap(([k, v], i) => [<span key={`k${i}`}>{k}</span>, <span key={`v${i}`}>{v}</span>])}</div> : <p className="mn-sv">Nada anotado ainda.</p>}
      <div className="mn-chs" style={{ marginTop: 14 }}>
        {casas.map(c => <Link key={c.id} className="mn-bt s" href={`/lugares?l=${c.id}`}><Lock />{c.nome}</Link>)}
        <button className="mn-bt s" disabled={ocupado} onClick={() => { let id = ''
          rodar(async () => { const r = await salvarLugar({ nome: `Casa de ${nome}`, tipo: 'Casa', pessoa_id: p.id, endereco: '', bairro: '', lat: null, lng: null, preco: null, indicou_id: '', indicou: '', link: '', notas: '' }); id = r.id ?? ''; return r },
            'Casa criada. Complete o endereço em Lugares (fica só aqui).', () => { if (id) location.assign(`/lugares?l=${id}`) }) }}><Plus />{casas.length ? 'Outra casa' : 'Endereço de casa'}</button></div>
    </section>

    <section><h3>O que fizeram juntos</h3>
      {saem.length > 0 && <div className="mn-mini">{saem.map(({ l, n }) => <Link key={l.id} className="mn-lc" href={`/lugares?l=${l.id}`} title={l.nome}><Placa id={l.id} nome={l.nome} icone={l.pessoa_id ? 'house' : l.icone ?? 'map-pin'} />{n > 1 && <small>{n} vezes</small>}</Link>)}</div>}
      {filmes.length > 0 && <div className="mn-mini pe-filmes">{filmes.map(t => <Link key={t.id} href={`/filmes?t=${t.id}`} title={t.titulo}><Capa img={imagemDe(t.foto, imagemTmdb(t.poster, 'w185'))} titulo={t.titulo} /></Link>)}</div>}
      {!momentos && <p className="mn-sv">Carregando…</p>}
      {momentos?.length === 0 && !saem.length && !filmes.length && <p className="mn-sv">Nada ainda. Aparece quando você marcar {nome} numa visita, num filme ou num encontro.</p>}
      <div className="mn-tl">{momentos?.slice(0, tudo ? undefined : 6).map((m, i) => { const texto = <><b>{m.titulo}</b>{m.detalhe && <p>{m.tipo === 'diario' ? `“${m.detalhe}”, no diário` : m.detalhe}</p>}</>
        return <div key={i}><span>{m.data ? m.data.startsWith(ano) ? dm(m.data) : dma(m.data) : ''}</span>{m.href ? <Link href={m.href}>{texto}</Link> : <span>{texto}</span>}
          {m.tipo === 'encontro' && <button className="mn-x" aria-label="Apagar encontro" disabled={ocupado} onClick={() => rodar(() => apagarDe('encontros', m.id!), undefined, () => setVersao(v => v + 1))}>×</button>}</div> })}</div>
      {momentos && momentos.length > 6 && <button className="mn-lnk" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver tudo (${momentos.length}${desde ? `, desde ${desde}` : ''})`}</button>}
    </section>

    <Dobrado titulo="Família" sub={parentes ? `${parentes} ${parentes === 1 ? 'pessoa' : 'pessoas'}` : 'ninguém ligado'}><Familia p={p} pessoas={pessoas} irPara={irPara} semTitulo /></Dobrado>
  </Painel>
}

const PAPEIS: [Papel, string][] = [['pai', 'Pai'], ['mae', 'Mãe'], ['filho', 'Filho(a)'], ['irmao', 'Irmão(ã)'], ['par', 'Par (namoro, casamento)']]

/** Parentes: grava só pai, mãe e par; o resto aparece sozinho. Só os vínculos gravados têm "×". */
export function Familia({ p, pessoas, irPara, semTitulo }: { p: Pessoa; pessoas: Pessoa[]; irPara?: (id: string) => void; semTitulo?: boolean }) {
  const { ocupado, rodar } = useRodar()
  const [novo, setNovo] = useState<{ papel: Papel | ''; id: string; sexo: '' | 'm' | 'f' } | null>(null)
  const parentes = parentesDe(p.id, pessoas)
  const porId = new Map(pessoas.map(x => [x.id, x]))
  const ja = new Set(parentes.map(x => x.id))
  const precisaSexo = novo?.papel === 'filho' && !p.sexo
  return <div className="pv-box">{!semTitulo && <h3 className="pv-sec">Família</h3>}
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

/** Árvore: quem tem pai ou mãe ligados, e os pares. */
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
  const no = (p: Pessoa) => <Cartao key={p.id} p={p} abrir={abrir} semDia />
  const ramo = (p: Pessoa): React.ReactNode => {
    if (usados.has(p.id)) return null
    const casal = [p, ...par(p.id).map(id => pessoas.find(x => x.id === id)!).filter(x => x && !usados.has(x.id))]
    casal.forEach(c => usados.add(c.id))
    const f = filhos(casal.map(c => c.id))
    return <li key={p.id}><div className="pe-casal">{casal.map(no)}</div>{f.length > 0 && <ul>{f.map(ramo)}</ul>}</li>
  }
  const raizes = naFamilia.filter(p => !p.pai_id && !p.mae_id && par(p.id).every(id => { const o = pessoas.find(x => x.id === id); return !o?.pai_id && !o?.mae_id }))
  if (!naFamilia.length) return <p className="mn-nada">A árvore se monta sozinha: abra a ficha de alguém, em Família, e toque em “Adicionar parente”.</p>
  return <div className="pe-arvore"><ul>{raizes.map(ramo)}</ul></div>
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
    <div className="pe-fontes">{FONTES.map(([nome, ajuda, aceita]) => <label key={nome} className="mu-bloco mu-foto-btn"><b>{nome}</b><p className="mu-suave">{ajuda}</p>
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
    <div className="mu-bloco">
      <p className="mu-suave">Nomes escritos em tarefas, contas e looks que podem virar ligação. {soltos.length - prontos.length} de {soltos.length} sem reconhecer.</p>
      {soltos.map(s => <div key={chave(s)} className="mu-linha"><span className="meio"><b>{s.texto}</b><small>{{ tarefa: 'em tarefas', acerto: 'em Finanças › Pessoas', look: 'em looks usados' }[s.origem]} · {s.ids.length}x</small></span>
        <select className="mu-in" style={{ maxWidth: 240 }} value={valor(s)} onChange={e => setEscolha({ ...escolha, [chave(s)]: e.target.value })} aria-label={`Ligar ${s.texto}`}>
          <option value="">Não ligar</option>
          {s.origem !== 'look' && <optgroup label="Pessoas">{pessoas.map(p => <option key={p.id} value={`p:${p.id}`}>{p.nome}</option>)}</optgroup>}
          {s.origem !== 'acerto' && <optgroup label="Lugares">{lugares.map(l => <option key={l.id} value={`l:${l.id}`}>{l.nome}</option>)}</optgroup>}
        </select></div>)}
      <div className="mu-acoes"><button className="botao" disabled={ocupado || !prontos.length} onClick={() => rodar(() => ligarSoltos(prontos.map(s => {
        const [t, id] = valor(s).split(':'); return { origem: s.origem, ids: s.ids, ...(t === 'p' ? { pessoa: id } : { lugar: id }) }
      })), 'Ligado')}>Ligar {prontos.length}</button></div>
    </div>
  )
}
