'use client'
// Pessoas: mural de polaroids, ficha, aniversários, árvore e importação.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { atrasado, haQuanto, lerMeta, lerVCard, normal, proximoAniversario, type Contato } from '@/lib/mundo'
import { Campo, Dialogo, EscolherFoto, MESES, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { Revisar } from './revisar'
import { anotarEncontro, apagarDe, apagarPessoa, apagarPessoas, editarPessoas, fotoPessoa, salvarCampo, importarPessoas, ligarInstagram, ligar, ligarSoltos, linhaDoTempo, salvarPessoa, salvarPresente, type DadosPessoa, type Momento, type Solto } from './acoes'

export type Pessoa = {
  id: string; nome: string; apelido: string | null; aniversario: string | null; foto: string | null; grupo: string | null; relacao: string | null
  telefone: string | null; email: string | null; instagram: string | null; cidade: string | null; gostos: string | null; notas: string | null
  datas: { nome: string; data: string }[]; lembrar_dias: number | null; pai_id: string | null; mae_id: string | null; visto: string | null
}
export type Presente = { id: string; pessoa_id: string; nome: string; dado_em: string | null }
export type Ligacao = { id: string; a_id: string; b_id: string; tipo: string }
type Props = { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; pessoas: Pessoa[]; presentes: Presente[]; ligacoes: Ligacao[]; lugares: { id: string; nome: string }[]; soltos: Solto[] }
type Aba = 'mural' | 'revisar' | 'aniversarios' | 'arvore' | 'importar'
const ABAS: [Aba, string][] = [['mural', 'Pessoas'], ['revisar', 'Revisar'], ['aniversarios', 'Aniversários'], ['arvore', 'Árvore'], ['importar', 'Importar']]
const CORES = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']
const curto = (p: Pessoa) => p.apelido || p.nome.split(' ')[0]
const idadeTexto = (n: number | null) => n == null ? 'aniversário' : `faz ${n} anos`

function Retrato({ p, mini }: { p: Pessoa; mini?: boolean }) {
  const classe = `retrato titulo${mini ? ' mini' : ''}`
  if (p.foto) return <img className={classe} src={fotoMundo(p.foto)} alt="" loading="lazy" />
  const cor = CORES[[...p.id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]
  return <span className={classe} style={{ '--c': cor } as React.CSSProperties} aria-hidden="true">{curto(p)[0]?.toUpperCase()}</span>
}

export function TelaPessoas(props: Props) {
  const { pessoas, hoje } = props
  const [aba, setAba] = useState<Aba>(props.abaInicial)
  const [aberta, setAberta] = useState(props.abrir)
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(props.novo ? 'nova' : null)
  const [grupo, setGrupo] = useState('')
  const [busca, setBusca] = useState('')
  const [vista, setVista] = useState<'mural' | 'lista'>('mural')
  const [selecao, setSelecao] = useState<Set<string> | null>(null) // null = fora do modo Selecionar
  const [ultimo, setUltimo] = useState<string | null>(null)
  const pessoa = pessoas.find(p => p.id === aberta)
  const grupos = [...new Set(pessoas.map(p => p.grupo).filter(Boolean) as string[])].sort()
  const aniversariantes = pessoas.filter(p => p.aniversario).map(p => ({ p, ...proximoAniversario(p.aniversario!, hoje) })).sort((a, b) => a.faltam - b.faltam)
  const atrasadas = pessoas.filter(p => atrasado(p.lembrar_dias, p.visto, hoje))
  const filtradas = pessoas.filter(p => (!grupo || p.grupo === grupo) && (!busca || normal(`${p.nome} ${p.apelido ?? ''}`).includes(normal(busca))))

  // Selecionar: toque marca; Shift+clique (PC) marca o intervalo desde o último.
  const ordem = [...grupos, ''].flatMap(g => filtradas.filter(p => (p.grupo ?? '') === g))
  const marcar = (id: string, intervalo = false) => {
    setSelecao(atual => {
      const n = new Set(atual ?? [])
      const a = ordem.findIndex(p => p.id === ultimo), b = ordem.findIndex(p => p.id === id)
      if (intervalo && a >= 0 && b >= 0) { const ligar = !n.has(id); for (const p of ordem.slice(Math.min(a, b), Math.max(a, b) + 1)) if (ligar) n.add(p.id); else n.delete(p.id) }
      else if (!n.delete(id)) n.add(id)
      return n
    })
    setUltimo(id)
  }
  const tocar = (p: Pessoa, e: React.MouseEvent) => selecao ? marcar(p.id, e.shiftKey) : setAberta(p.id)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && selecao && !aberta && !editando) setSelecao(null) }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [selecao, aberta, editando])
  // Quem foi apagado em outro lugar sai da seleção.
  useEffect(() => { if (selecao) { const vivos = new Set(pessoas.map(p => p.id)); if ([...selecao].some(id => !vivos.has(id))) setSelecao(new Set([...selecao].filter(id => vivos.has(id)))) } }, [pessoas]) // eslint-disable-line react-hooks/exhaustive-deps

  const linha = (p: Pessoa, direita: string) => (
    <button key={p.id} className="mu-linha" onClick={() => setAberta(p.id)}><Retrato p={p} mini /><span className="meio"><b>{p.nome}</b><small>visto {haQuanto(p.visto, hoje)}</small></span><small>{direita}</small></button>)

  return (
    <main data-faixa="mundo" style={{ '--cor': 'var(--mundo)' } as React.CSSProperties}>
      <div className="mu-cab">
        <h1 className="pagina titulo">Pessoas<span>.</span></h1>
        <div className="segmentos">{ABAS.map(([id, n]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</div>
        <button className="btn-hoje" onClick={() => setEditando('nova')}>+ Pessoa</button>
      </div>

      {aba === 'mural' && <>
        {props.soltos.length > 0 && <Soltos soltos={props.soltos} pessoas={pessoas} lugares={props.lugares} />}
        <div className="mu-filtros">
          <button className="mu-filtro" aria-pressed={!grupo} onClick={() => setGrupo('')}>Todos</button>
          {grupos.map(g => <button key={g} className="mu-filtro" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{g}</button>)}
          <input className="mu-in" style={{ maxWidth: 220 }} placeholder="Procurar" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Procurar pessoa" />
          <span className="pe-ferramentas">
            <span className="segmentos" style={{ margin: 0 }}>{(['mural', 'lista'] as const).map(v => <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{v === 'mural' ? 'Mural' : 'Lista'}</button>)}</span>
            <button className="mu-filtro" aria-pressed={Boolean(selecao)} onClick={() => setSelecao(selecao ? null : new Set())}>{selecao ? 'Concluir' : 'Selecionar'}</button>
          </span>
        </div>
        {vista === 'lista' ? <ListaPessoas pessoas={ordem} grupos={grupos} selecao={selecao} marcar={marcar} abrir={setAberta} selecionar={() => setSelecao(new Set())} />
        : <div className="mu-duas">
          <div className="mu-pilha">
            {!pessoas.length && <p className="livre">Ninguém ainda. Use "+ Pessoa" (só o nome basta) ou a aba Importar.</p>}
            {[...grupos, ''].map(g => {
              const l = filtradas.filter(p => (p.grupo ?? '') === g)
              if (!l.length) return null
              return <section key={g}><div className="mu-rot">{g || (grupos.length ? 'Sem grupo' : 'Todo mundo')}<small>{l.length}</small></div>
                <div className="mural">{l.map(p => {
                  const a = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
                  return <button key={p.id} className="polaroide" aria-pressed={selecao ? selecao.has(p.id) : undefined} onClick={e => tocar(p, e)}><Retrato p={p} />
                    <span>{curto(p)}<small>{p.visto ? haQuanto(p.visto, hoje) : p.relacao ?? ' '}</small></span>
                    {a && a.faltam <= 14 && <em>{a.faltam === 0 ? 'hoje!' : dm(a.data)}</em>}</button>
                })}</div></section>
            })}
          </div>
          <div className="mu-pilha">
            <div className="mu-bloco"><div className="mu-rot">Próximos aniversários<button className="mu-chip" onClick={() => setAba('aniversarios')}>ver o ano</button></div>
              {aniversariantes.slice(0, 3).map(a => linha(a.p, a.faltam === 0 ? 'hoje' : `em ${a.faltam} dias`))}
              {!aniversariantes.length && <p className="mu-suave">Nenhum aniversário anotado.</p>}</div>
            <div className="mu-bloco"><div className="mu-rot">Faz tempo<small>só quem você marcou</small></div>
              {atrasadas.map(p => linha(p, `a cada ${p.lembrar_dias} dias`))}
              {!atrasadas.length && <p className="mu-suave">Tudo em dia.</p>}</div>
          </div>
        </div>}
        {selecao && <BarraSelecao selecao={selecao} visiveis={ordem} grupos={grupos} setSelecao={setSelecao} />}
      </>}

      {aba === 'aniversarios' && <Aniversarios lista={aniversariantes} hoje={hoje} presentes={props.presentes} abrir={setAberta} />}
      {aba === 'arvore' && <Arvore pessoas={pessoas} ligacoes={props.ligacoes} abrir={setAberta} />}
      {aba === 'importar' && <Importar pessoas={pessoas} />}
      {aba === 'revisar' && <Revisar pessoas={pessoas} hoje={hoje} comPresente={new Set(props.presentes.map(x => x.pessoa_id))} />}

      {pessoa && !editando && <Ficha key={pessoa.id} p={pessoa} {...props} irPara={setAberta} fechar={() => setAberta(null)} editar={() => setEditando(pessoa)} />}
      {editando && <Editar p={editando === 'nova' ? null : editando} pessoas={pessoas} grupos={grupos} fechar={() => setEditando(null)} salvo={id => { setEditando(null); setAberta(id) }} apagado={() => { setEditando(null); setAberta(null) }} />}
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

function Ficha({ p, pessoas, presentes, ligacoes, hoje, fechar, editar, irPara }: Pick<Props, 'pessoas' | 'presentes' | 'ligacoes' | 'hoje'> & { p: Pessoa; fechar: () => void; editar: () => void; irPara: (id: string) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [momentos, setMomentos] = useState<Momento[]>()
  const [encontro, setEncontro] = useState<{ data: string; nota: string } | null>(null)
  const [presente, setPresente] = useState('')
  const [outra, setOutra] = useState({ id: '', tipo: '' })
  const [versao, setVersao] = useState(0)
  useEffect(() => { linhaDoTempo(p.id).then(r => r.erro ? avisar(r.erro) : setMomentos(r.momentos)) }, [p.id, versao]) // eslint-disable-line react-hooks/exhaustive-deps
  const aniv = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
  const doDela = presentes.filter(x => x.pessoa_id === p.id)
  const dela = ligacoes.filter(l => l.a_id === p.id || l.b_id === p.id)
  const nomeDe = (id: string) => pessoas.find(x => x.id === id)

  return (
    <Dialogo titulo={curto(p)} fechar={fechar}>
      <div className="ficha-topo">
        <div className="polaroide"><Retrato p={p} /><span>{curto(p)}</span></div>
        <div>
          <b>{p.nome}</b>
          <div className="mu-chips" style={{ marginTop: 8 }}>
            {[p.relacao, p.grupo, aniv && `${dm(aniv.data)}${aniv.idade != null ? ` · ${idadeTexto(aniv.idade)}` : ''}`, p.cidade].filter(Boolean).map((x, i) => <span key={i} className="mu-chip">{x}</span>)}
            {p.telefone && <a className="mu-chip" href={`tel:${p.telefone}`}>{p.telefone}</a>}
            {p.email && <a className="mu-chip" href={`mailto:${p.email}`}>{p.email}</a>}
            {p.instagram && <a className="mu-chip" href={`https://instagram.com/${encodeURIComponent(p.instagram)}`} target="_blank" rel="noreferrer">@{p.instagram}</a>}
          </div>
          <p style={{ marginTop: 10 }}>Visto <b style={{ display: 'inline' }}>{haQuanto(p.visto, hoje)}</b>{p.lembrar_dias ? ` · lembrar a cada ${p.lembrar_dias} dias` : ''}</p>
          <div className="mu-acoes">
            <button className="botao" onClick={() => setEncontro(encontro ? null : { data: hoje, nota: '' })}>Nos vimos</button>
            <button className="botao secundario" onClick={editar}>Editar</button>
            <EscolherFoto rotulo={p.foto ? 'Trocar foto' : 'Foto'} aoEscolher={d => rodar(() => fotoPessoa(p.id, d), 'Foto salva')} />
            <button className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${p.nome}, com presentes e encontros?`) && rodar(() => apagarPessoa(p.id), 'Apagado', fechar)}>Apagar</button>
          </div>
        </div>
      </div>
      {encontro && <form className="mu-bloco mu-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => anotarEncontro(p.id, encontro.data, encontro.nota), 'Encontro anotado', () => { setEncontro(null); setVersao(v => v + 1) }) }}>
        <input className="mu-in" type="date" max={hoje} value={encontro.data} onChange={e => setEncontro({ ...encontro, data: e.target.value })} aria-label="Dia" />
        <input className="mu-in" placeholder="Como foi (opcional)" value={encontro.nota} onChange={e => setEncontro({ ...encontro, nota: e.target.value })} />
        <button className="botao" disabled={ocupado}>Guardar</button>
      </form>}

      {(p.gostos || p.notas || p.datas.length > 0) && <div className="mu-bloco">
        {p.gostos && <><div className="mu-rot">Gostos e restrições</div><p>{p.gostos}</p></>}
        {p.datas.map((d, i) => <div key={i} className="mu-linha"><span className="meio"><b>{d.nome}</b></span><small>{dma(d.data)}</small></div>)}
        {p.notas && <p style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{p.notas}</p>}
      </div>}

      <div className="mu-bloco"><div className="mu-rot">Presentes</div>
        {doDela.map(x => <div key={x.id} className="mu-linha"><span className="meio"><b>{x.nome}</b><small>{x.dado_em ? `dei em ${dma(x.dado_em)}` : 'ideia'}</small></span>
          <button className="mu-chip" disabled={ocupado} onClick={() => rodar(() => salvarPresente({ ...x, dado_em: x.dado_em ? null : hoje }))}>{x.dado_em ? 'voltar a ideia' : 'já dei'}</button>
          <button className="mu-chip" disabled={ocupado} onClick={() => rodar(() => apagarDe('presentes', x.id))} aria-label={`Apagar ${x.nome}`}>×</button></div>)}
        <form className="mu-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => salvarPresente({ pessoa_id: p.id, nome: presente, dado_em: null }), undefined, () => setPresente('')) }}>
          <input className="mu-in" placeholder="Ideia de presente" value={presente} onChange={e => setPresente(e.target.value)} /><button className="botao secundario" disabled={ocupado || !presente.trim()}>Anotar</button></form>
      </div>

      <div className="mu-bloco"><div className="mu-rot">Ligações</div>
        <div className="mu-chips">{dela.map(l => { const o = nomeDe(l.a_id === p.id ? l.b_id : l.a_id)
          return o && <span key={l.id} className="mu-chip"><button onClick={() => irPara(o.id)}>{l.a_id === p.id ? `${l.tipo} ${curto(o)}` : `${curto(o)}: ${l.tipo}`}</button><button onClick={() => rodar(() => apagarDe('ligacoes', l.id))} aria-label="Desfazer ligação">×</button></span> })}</div>
        <form className="mu-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => ligar(p.id, outra.id, outra.tipo), 'Ligação criada', () => setOutra({ id: '', tipo: '' })) }}>
          <input className="mu-in" list="tipos-lig" placeholder="par, amigo de…" value={outra.tipo} onChange={e => setOutra({ ...outra, tipo: e.target.value })} aria-label="Tipo de ligação" />
          <datalist id="tipos-lig">{['par', 'amigo de', 'irmão de', 'trabalha com', 'mora com'].map(t => <option key={t} value={t} />)}</datalist>
          <select className="mu-in" value={outra.id} onChange={e => setOutra({ ...outra, id: e.target.value })} aria-label="Com quem"><option value="">Com quem?</option>{pessoas.filter(x => x.id !== p.id).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          <button className="botao secundario" disabled={ocupado || !outra.id}>Ligar</button></form>
      </div>

      <div className="mu-bloco"><div className="mu-rot">Linha do tempo</div>
        {!momentos && <p className="mu-suave">Carregando…</p>}
        {momentos?.length === 0 && <p className="mu-suave">Nada ligado a {curto(p)} ainda.</p>}
        {momentos?.map((m, i) => {
          const meio = <><span className="meio"><b>{m.titulo}</b><small>{m.detalhe}</small></span><small>{m.data ? dma(m.data) : ''}</small></>
          return m.href ? <Link key={i} className="mu-linha" href={m.href}>{meio}</Link>
            : <div key={i} className="mu-linha">{meio}{m.tipo === 'encontro' && <button className="mu-chip" aria-label="Apagar encontro" onClick={() => rodar(() => apagarDe('encontros', m.id!), undefined, () => setVersao(v => v + 1))}>×</button>}</div>
        })}
      </div>
    </Dialogo>
  )
}

function Editar({ p, pessoas, grupos, fechar, salvo, apagado }: { p: Pessoa | null; pessoas: Pessoa[]; grupos: string[]; fechar: () => void; salvo: (id: string) => void; apagado: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState<DadosPessoa>(() => ({
    id: p?.id, nome: p?.nome ?? '', apelido: p?.apelido ?? '', aniversario: p?.aniversario ?? '', grupo: p?.grupo ?? '', relacao: p?.relacao ?? '', telefone: p?.telefone ?? '',
    email: p?.email ?? '', instagram: p?.instagram ?? '', cidade: p?.cidade ?? '', gostos: p?.gostos ?? '', notas: p?.notas ?? '', lembrar_dias: p?.lembrar_dias?.toString() ?? '',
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

/** Lista: uma linha por pessoa, com os campos do dia a dia editáveis ali mesmo (salva ao sair do campo). */
function ListaPessoas({ pessoas, grupos, selecao, marcar, abrir, selecionar }: { pessoas: Pessoa[]; grupos: string[]; selecao: Set<string> | null; marcar: (id: string, intervalo?: boolean) => void; abrir: (id: string) => void; selecionar: () => void }) {
  const [limite, setLimite] = useState(150) // mil linhas com campos pesam no iPhone: mostra aos poucos
  if (!pessoas.length) return <p className="livre">Ninguém com esse filtro.</p>
  return (
    <div className="mu-bloco pe-lista">
      <div className="pe-linha pe-cab" aria-hidden="true"><span /><span /><span>Nome</span><span>Grupo</span><span>Relação</span><span>Aniversário</span><span>Telefone</span><span /></div>
      <datalist id="grupos-lista">{grupos.map(g => <option key={g} value={g} />)}</datalist>
      {pessoas.slice(0, limite).map(p => <LinhaPessoa key={p.id} p={p} marcada={Boolean(selecao?.has(p.id))} marcar={e => { if (!selecao) selecionar(); marcar(p.id, e) }} abrir={() => abrir(p.id)} />)}
      {pessoas.length > limite && <button className="botao secundario" style={{ marginTop: 12 }} onClick={() => setLimite(l => l + 300)}>Mostrar mais ({pessoas.length - limite})</button>}
    </div>
  )
}

function LinhaPessoa({ p, marcada, marcar, abrir }: { p: Pessoa; marcada: boolean; marcar: (intervalo: boolean) => void; abrir: () => void }) {
  const { avisar } = useRodar()
  const salvar = (campo: Parameters<typeof salvarCampo>[1], antes: string | null) => (e: React.FocusEvent<HTMLInputElement>) => {
    const v = e.target.value.trim()
    if (v === (antes ?? '')) return
    salvarCampo(p.id, campo, v).then(r => { if (r.erro) { avisar(r.erro); e.target.value = antes ?? '' } })
  }
  const campo = (k: 'nome' | 'grupo' | 'relacao' | 'aniversario' | 'telefone', extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input className="mu-in" defaultValue={p[k] ?? ''} onBlur={salvar(k, p[k])} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} aria-label={`${k} de ${p.nome}`} {...extra} />
  return (
    <div className="pe-linha" aria-selected={marcada}>
      <input type="checkbox" checked={marcada} onChange={() => {}} onClick={e => marcar(e.shiftKey)} aria-label={`Selecionar ${p.nome}`} />
      <Retrato p={p} mini />
      {campo('nome', { required: true })}
      {campo('grupo', { list: 'grupos-lista', placeholder: '—' })}
      {campo('relacao', { placeholder: '—' })}
      {campo('aniversario', { type: 'date' })}
      {campo('telefone', { type: 'tel', placeholder: '—' })}
      <button className="mu-chip" onClick={abrir}>Abrir</button>
    </div>
  )
}

/** Barra do modo Selecionar: marcar todas, mudar grupo/relação/cidade/lembrete de uma vez, apagar. */
function BarraSelecao({ selecao, visiveis, grupos, setSelecao }: { selecao: Set<string>; visiveis: Pessoa[]; grupos: string[]; setSelecao: (s: Set<string> | null) => void }) {
  const { ocupado, rodar } = useRodar()
  const [mudar, setMudar] = useState<{ campo: 'grupo' | 'relacao' | 'cidade' | 'lembrar_dias'; valor: string } | null>(null)
  const n = selecao.size
  const todas = visiveis.length > 0 && visiveis.every(p => selecao.has(p.id))
  const NOMES = { grupo: 'Grupo', relacao: 'Relação', cidade: 'Cidade', lembrar_dias: 'Lembrar a cada (dias)' }
  return (
    <div className="pe-barra" role="toolbar" aria-label="Ações nas pessoas selecionadas">
      <b>{n} {n === 1 ? 'selecionada' : 'selecionadas'}</b>
      <button className="mu-chip" onClick={() => setSelecao(todas ? new Set() : new Set([...selecao, ...visiveis.map(p => p.id)]))}>{todas ? 'Nenhuma' : `Todas as ${visiveis.length}`}</button>
      {mudar ? <form className="mu-em-linha" onSubmit={e => { e.preventDefault(); rodar(() => editarPessoas([...selecao], { [mudar.campo]: mudar.valor }), `${NOMES[mudar.campo]} mudado em ${n}`, () => setMudar(null)) }}>
        <input className="mu-in" autoFocus placeholder={`${NOMES[mudar.campo]} (vazio tira)`} value={mudar.valor} onChange={e => setMudar({ ...mudar, valor: e.target.value })}
          list={mudar.campo === 'grupo' ? 'grupos-barra' : undefined} type={mudar.campo === 'lembrar_dias' ? 'number' : 'text'} min={1} max={730} />
        <datalist id="grupos-barra">{grupos.map(g => <option key={g} value={g} />)}</datalist>
        <button className="botao" disabled={ocupado || !n}>Aplicar</button><button type="button" className="botao secundario" onClick={() => setMudar(null)}>Voltar</button>
      </form> : <>
        {(['grupo', 'relacao', 'cidade', 'lembrar_dias'] as const).map(c => <button key={c} className="mu-chip" disabled={!n} onClick={() => setMudar({ campo: c, valor: '' })}>{c === 'lembrar_dias' ? 'Lembrete' : NOMES[c]}</button>)}
        <button className="mu-chip pe-apagar" disabled={!n || ocupado} onClick={() => confirm(`Apagar ${n} ${n === 1 ? 'pessoa' : 'pessoas'}, com presentes e encontros? Não dá para desfazer.`) && rodar(() => apagarPessoas([...selecao]), `${n} apagadas`, () => setSelecao(new Set()))}>Apagar</button>
      </>}
      <button className="mu-chip" onClick={() => setSelecao(null)} aria-label="Sair do modo Selecionar">×</button>
    </div>
  )
}

