'use client'
// Receitas: a semana sempre à vista (o "+" do cartão acende os dias), um campo só para buscar, colar link ou criar,
// o destaque do que fazer hoje, as fileiras e todas as receitas.
import { useMemo, useState, useTransition } from 'react'
import { ArrowLeftRight, Bookmark, BookOpen, CalendarPlus, Check, ChefHat, ExternalLink, Heart, Link2, Plus, Search, Sparkles, X } from 'lucide-react'
import { maisDias, normalizar, REFEICOES } from '@/lib/casa'
import { original, tresCartas } from '@/lib/receitas'
import { marcarReceita } from './acoes'
import { alvo, DialogoDia } from './cardapio'
import { IdeiasDoEstoque, Substituicoes } from './ideias'
import { cor, DIAS, DIAS_L, dm, doDia, ds, Foto, FotoGrupo, linhaNova, nomeGrupo, nomeTipo, num, plural, Topo } from './pecas'
import { BarraSalvos } from './salvos'
import { DialogoRefeicao } from './semana'
import { corDa, DialogoImportar, EditorReceita, type Ctx, type Receita } from './tela'

function Faixa(p: Ctx) {
  const { pega, setPega, grupos, receitas, hoje } = p, r = receitas.find(x => x.id === pega?.rid), dias = pega?.dias ?? []
  const tocar = (d: string) => r ? setPega({ ...pega!, dias: dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d] }) : p.abrirDlg(<DialogoDia key={d} {...p} data={d} />)
  const concluir = () => { setPega(null); p.mexer(`${r!.nome} em ${plural(dias.length, 'dia', 'dias')}`, { tirar: [], por: dias.map(d => linhaNova({ data: d, tipo: pega!.tipo!, receita_id: r!.id })) }) }
  return <div className="k-faixa">
    {r && <div className="k-pondo"><b role="status">{r.nome}: toque nos dias</b><div className="k-seg">{REFEICOES.map(([t, n]) => <button key={t} aria-pressed={pega!.tipo === t} onClick={() => setPega({ ...pega!, tipo: t })}>{n}</button>)}</div>
      <button className="k-bt" onClick={() => { setPega(null); p.abrirDlg(<DialogoRefeicao {...p} data={hoje} tipo={pega!.tipo!} receitaInicial={r.id} escolherDia />) }}>Outra data</button>
      <button className="k-bt" onClick={() => setPega(null)}>Cancelar</button><button className="k-bt k-pri" disabled={!dias.length} onClick={concluir}><Check />{dias.length ? `Pôr em ${plural(dias.length, 'dia', 'dias')}` : 'Pôr'}</button></div>}
    <div className={`k-f7${r ? ' k-acesa' : ''}`}>{Array.from({ length: 7 }, (_, k) => maisDias(p.inicio, k)).map(d => {
      const l = [...new Map(doDia(grupos, d).filter(g => g.tipo !== 'cafe').map(g => [nomeGrupo(g, receitas), g])).values()]
      return <button key={d} className={`${d === hoje ? 'k-hj' : ''}${dias.includes(d) ? ' k-on' : ''}`} aria-pressed={r ? dias.includes(d) : undefined} aria-label={`${DIAS_L[ds(d)]} ${dm(d)}: ${l.map(g => nomeGrupo(g, receitas)).join(', ') || 'vazio'}`} onClick={() => tocar(d)} {...alvo(p, d, null)}>
        <b className="titulo">{DIAS[ds(d)]}<small>{num(d)}</small></b><i>{l.slice(0, 3).map(g => <FotoGrupo key={g.chave} g={g} receitas={receitas} mudo />)}</i></button> })}</div></div>
}

export function CartaoReceita({ r, feita, ...p }: Ctx & { r: Receita; feita?: string }) {
  const [, iniciar] = useTransition(), x = p.emCasa.get(r.id), f = x?.falta.length ?? 0, orig = original(r.fonte_url)
  const abrir = () => r.rascunho ? p.abrirDlg(<EditorReceita key={r.id} {...p} inicial={r} />) : p.verReceita(r.id)
  const coracao = () => iniciar(async () => { const y = await marcarReceita(r.id, { favorita: !r.favorita }); if (y.erro) p.avisar(y.erro) })
  const testar = () => iniciar(async () => { const y = await marcarReceita(r.id, { testar: !r.testar }); p.avisar(y.erro ?? (r.testar ? `${r.nome} saiu de Quero testar` : `${r.nome} foi para Quero testar`)) })
  const pegar = () => { p.setPega(p.pega?.rid === r.id ? null : { rid: r.id, tipo: 'jantar', dias: [], copia: false }) }
  return <article className={`k-rc${r.tem_foto ? '' : ' k-sem'}${p.pega?.rid === r.id ? ' k-pego' : ''}`} style={cor(corDa(r))} draggable={!r.rascunho} onDragStart={e => { e.dataTransfer.setData('text/receita', r.id); e.dataTransfer.effectAllowed = 'copy' }}>
    {r.tem_foto && <Foto r={r} />}
    <button className="k-abre" onClick={abrir}><b>{r.nome}</b><span>{[r.tempo && `${r.tempo} min`, r.nota && '★'.repeat(r.nota), feita && `feita ${dm(feita)}`].filter(Boolean).join(', ')}{r.rascunho ? <em>Para revisar</em> : x && (f ? <em>{f > 1 ? `faltam ${f}` : 'falta 1'}</em> : <em className="k-tudo">tem tudo</em>)}</span></button>
    <div className="k-topo"><button className={r.favorita ? 'k-on' : ''} aria-pressed={r.favorita} onClick={coracao} aria-label={`Favoritar ${r.nome}`}><Heart /></button>
      {orig && <a href={orig.url} target="_blank" rel="noreferrer" draggable={false} aria-label={`Ver ${r.nome} no ${orig.site}`} title={`Original no ${orig.site}`}><ExternalLink /></a>}
      {!r.rascunho && <button className={`k-testar${r.testar ? ' k-on' : ''}`} aria-pressed={r.testar} onClick={testar} aria-label={`Quero testar ${r.nome}`} title={r.testar ? 'Tirar de Quero testar' : 'Quero testar'}><Bookmark /></button>}
      {!r.rascunho && <button className="k-claro" onClick={pegar} aria-label={`Pôr ${r.nome} no cardápio`} title="Pôr no cardápio">{p.pega?.rid === r.id ? <X /> : <Plus />}</button>}</div></article>
}

type Filtro = 'todas' | 'dapra' | 'favoritas' | 'testar' | 'feitas' | 'rascunhos'
export function Caderno({ filtroInicial, ...p }: Ctx & { filtroInicial: Filtro }) {
  const { receitas, preparos } = p
  const [busca, setBusca] = useState(''), [filtro, setFiltro] = useState<Filtro>(filtroInicial), [colecao, setColecao] = useState(''), [k, setK] = useState(0)
  const ultima = useMemo(() => { const m = new Map<string, string>(); for (const x of preparos) if (x.receita_id && !m.has(x.receita_id)) m.set(x.receita_id, x.data); return m }, [preparos])
  const prontas = useMemo(() => receitas.filter(r => !r.rascunho), [receitas]), revisar = receitas.filter(r => r.rascunho), paraTestar = prontas.filter(r => r.testar)
  const cartas = useMemo(() => tresCartas(prontas, p.estoque, p.hoje, { livre: p.livre, clima: p.clima, feitas: ultima, n: 12 }), [prontas, p.estoque, p.hoje, p.livre, p.clima, ultima])
  const texto = busca.trim(), url = /^https?:\/\//.test(texto), palavras = url ? [] : normalizar(texto).split(/\s+/).filter(Boolean), limpo = !texto && filtro === 'todas' && !colecao
  const daPra = p.daPra.filter(x => x.tem > 0), perto = daPra.filter(x => x.falta.length <= 1)
  const base = filtro === 'dapra' ? daPra.map(x => x.receita) : filtro === 'rascunhos' ? revisar : filtro === 'feitas' ? prontas.filter(r => ultima.has(r.id)).sort((a, b) => ultima.get(b.id)!.localeCompare(ultima.get(a.id)!))
    : filtro === 'favoritas' ? prontas.filter(r => r.favorita) : filtro === 'testar' ? paraTestar : prontas
  const lista = base.filter(r => (!colecao || r.colecao === colecao) && palavras.every(w => normalizar(`${r.nome} ${r.colecao ?? ''}`).includes(w)))
  const colecoes = [...new Set(receitas.map(r => r.colecao).filter(Boolean))].sort() as string[]
  const importar = (link?: string) => { p.abrirDlg(<DialogoImportar {...p} link={link} />); if (link) setBusca('') }
  const criar = () => { p.abrirDlg(<EditorReceita {...p} nomeInicial={texto} />); setBusca('') }
  const rever = () => { setColecao(''); setBusca(''); setFiltro('rascunhos'); if (revisar[0]) p.abrirDlg(<EditorReceita key={revisar[0].id} {...p} inicial={revisar[0]} />) }
  const c = cartas.length ? cartas[k % cartas.length] : null, casa = c && p.emCasa.get(c.receita.id)
  const porHoje = (r: Receita) => {
    const t = !doDia(p.grupos, p.hoje, 'jantar').length ? 'jantar' : !doDia(p.grupos, p.hoje, 'almoco').length && p.agora < 14 * 60 ? 'almoco' : 'jantar'
    p.mexer(`${r.nome} no ${nomeTipo(t).toLowerCase()} de hoje`, { tirar: doDia(p.grupos, p.hoje, t).flatMap(g => g.linhas.map(l => l.id)), por: [linhaNova({ data: p.hoje, tipo: t, receita_id: r.id })] })
  }
  const ideias = () => p.abrirDlg(<div className="item-form"><Topo titulo="Ideia nova" fechar={p.fechar} /><IdeiasDoEstoque avisar={p.avisar} /><h3 className="k-h3">Não tenho um ingrediente</h3><Substituicoes avisar={p.avisar} /></div>)
  const cartao = (r: Receita) => <CartaoReceita key={r.id} {...p} r={r} feita={filtro === 'feitas' ? ultima.get(r.id) : undefined} />
  const fileira = (t: string, l: Receita[], f: Filtro) => l.length > 0 && <section className="k-fil"><header><h2 className="titulo">{t}</h2><button className="k-bt k-txt" onClick={() => { setFiltro(f); scrollTo({ top: 0 }) }}>Ver todas</button></header><div className="k-desl">{l.slice(0, 14).map(cartao)}</div></section>
  const chips: [Filtro, string][] = [['todas', 'Todas'], ['dapra', 'Dá para fazer'], ['testar', `Quero testar${paraTestar.length ? ` (${paraTestar.length})` : ''}`], ['favoritas', 'Favoritas'], ['feitas', 'Já fiz'], ...(revisar.length ? [['rascunhos', `Para revisar (${revisar.length})`] as [Filtro, string]] : [])]
  return <>
    <Faixa {...p} />
    <div className="k-solto"><BarraSalvos rever={rever} /></div>
    <form className="k-campo" onSubmit={e => { e.preventDefault(); if (url) importar(texto); else if (texto && !lista.length) criar() }}><label><Search /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar, colar um link ou escrever" aria-label="Buscar ou adicionar receita" autoComplete="off" enterKeyHint="search" /></label>
      <button type="button" className="k-bt k-pri" onClick={() => importar()} aria-label="Nova receita"><Plus /><span>Nova receita</span></button></form>
    {receitas.length > 0 && <div className="k-chips">{chips.map(([f, n]) => <button key={f} className="k-chip" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{n}</button>)}
      {colecoes.length > 0 && <select className="k-chip" value={colecao} onChange={e => setColecao(e.target.value)} aria-label="Coleção"><option value="">Coleção</option>{colecoes.map(x => <option key={x}>{x}</option>)}</select>}</div>}
    {limpo && (c ? <section className="k-dest" aria-label="O que fazer hoje"><Foto r={c.receita} /><div><span className="k-mot">{c.motivo[0].toUpperCase() + c.motivo.slice(1)}</span><h2>{c.receita.nome}</h2>
      <small>{c.receita.tempo ? `${c.receita.tempo} min. ` : ''}{casa ? casa.falta.length ? `Falta ${casa.falta.slice(0, 4).map(i => i.nome.toLowerCase()).join(', ')}${casa.falta.length > 4 ? '…' : ''}.` : 'Você tem tudo em casa.' : ''}</small>
      <div className="k-linha"><button className="k-bt" onClick={() => p.verReceita(c.receita.id)}><ChefHat />Cozinhar</button><button className="k-bt" onClick={() => porHoje(c.receita)}><CalendarPlus />Pôr hoje</button>
        {cartas.length > 1 && <button className="k-bt k-sec" onClick={() => setK(k + 1)}><ArrowLeftRight />Outra</button>}<button className="k-bt k-sec" onClick={ideias}><Sparkles />Ideia nova</button></div></div></section>
      : receitas.length > 0 && <div className="k-solto"><button className="k-bt" onClick={ideias}><Sparkles />Ideia nova com o que tenho</button></div>)}
    {limpo && <>{fileira('Dá para fazer', (perto.length ? perto : daPra.slice(0, 6)).map(x => x.receita), 'dapra')}{fileira('Quero testar', paraTestar, 'testar')}{fileira('Favoritas', prontas.filter(r => r.favorita), 'favoritas')}</>}
    {texto && <div className="k-linha k-solto">{url ? <button className="k-bt k-pri" onClick={() => importar(texto)}><Link2 />Ler a receita deste link</button> : <button className="k-bt" onClick={criar}><Plus />Criar “{texto}”</button>}</div>}
    {!receitas.length ? <div className="planta-vazia k-solto"><BookOpen size={36} /><b>O caderno está vazio</b><span className="dica">Cole um link (site, YouTube, Instagram) no campo acima, tire foto de um livro, ou escreva.</span><button className="k-bt k-pri" onClick={() => importar()}>Primeira receita</button></div>
      : !url && <section className="k-fil k-tds"><header><h2 className="titulo">{limpo ? 'Todas as receitas' : plural(lista.length, 'receita', 'receitas')}</h2></header>{lista.length ? <div className="k-grade">{lista.map(cartao)}</div> : <p className="livre">Nada com esse filtro.</p>}</section>}
  </>
}
