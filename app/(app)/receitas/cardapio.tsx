'use client'
// Cardápio: hoje grande (trocar em um toque, quantas marmitas restam), ações, e a semana inteira em 7 colunas (no iPhone, um dia embaixo do outro).
// E o Mês: nomes dos pratos no PC, cores e a lista do dia embaixo no iPhone. Arrastar muda de dia; com Alt, copia.
import { useState } from 'react'
import { ArrowLeftRight, ArrowRight, CalendarPlus, Check, ChefHat, ChevronLeft, ChevronRight, Copy, ListPlus, Package, Plus, Repeat, Shuffle, ShoppingBasket, Sparkles, Trash2, X } from 'lucide-react'
import { maisDias, REFEICOES } from '@/lib/casa'
import { parteMarmita, restam, type Grupo, type Refeicao } from '@/lib/cardapio'
import { ajustarMarmita } from './acoes'
import { DialogoCompras, DialogoSugerir } from './compras'
import { DialogoLista } from './lista'
import { Caixa, DialogoMarmita, DialogoPartes, nomeParte } from './marmitas'
import { Conta, cor, corGrupo, DIAS, DIAS_L, dm, doDia, ds, ESPACOS, Foto, FotoGrupo, linhaNova, MESES, nomeGrupo, nomeTipo, num, Opcao, plural, receitaGrupo, restoGrupo, resumo, segunda, TIPOS_FIXOS, Topo } from './pecas'
import { DialogoRefeicao } from './semana'
import type { Ctx, Receita } from './tela'

const FORA_DO_ALMOCO = /doce|sobremesa|bolo|lanche|cafe da manha|café da manhã|bebida|molho/i
/** Receitas para um almoço ou jantar sem plano: até 35 minutos, primeiro as que usam o que vence e as que têm tudo. */
export const rapidas = (p: Ctx) => p.daPra.filter(x => x.tem > 0 && x.receita.tempo && x.receita.tempo <= 35 && !FORA_DO_ALMOCO.test(x.receita.colecao ?? '')).map(x => x.receita)

/** Leva um prato, ou a refeição toda, para outro dia (ou copia). Sem `tipo`, fica na mesma refeição. */
export function levar(p: Ctx, gs: Grupo[], data: string, tipo: string | null, copia: boolean) {
  const g = gs[0], t = tipo ?? g.tipo
  if (!copia && data === g.data && t === g.tipo) return
  const por = gs.flatMap(x => x.linhas).map((l): Refeicao => { const x = { ...l, data, tipo: t, comeu: false, nao_comi: false, nome_extra: t === 'extra' ? l.nome_extra : null, hora_extra: t === 'extra' ? l.hora_extra : null }; return copia ? linhaNova({ ...x, id: crypto.randomUUID(), criado_em: undefined }) : x })
  p.mexer(`${nomesDe(p, gs)}: ${nomeTipo(t).toLowerCase()} de ${DIAS_L[ds(data)]}`, { tirar: [], por })
}
const nomesDe = (p: Ctx, gs: Grupo[]) => gs.length > 1 ? `${nomeTipo(gs[0].tipo)} com ${gs.length} pratos` : nomeGrupo(gs[0], p.receitas)
/** Põe na mão: o próximo espaço (ou dia do mês) tocado recebe. */
const pegar = (p: Ctx, gs: Grupo[], copia: boolean) => { p.fechar(); p.setPega({ gs, copia }); if (p.aba === 'receitas') p.irAba('cardapio') }
/** Refeição com vários pratos: copia todos de uma vez. */
const CopiarTudo = ({ l, ...p }: Ctx & { l: Grupo[] }) => l.length > 1 && l[0].tipo !== 'extra' && !p.pega ? <button type="button" className="k-bt k-txt" onClick={() => pegar(p, l, true)} aria-label={`Copiar ${nomeTipo(l[0].tipo).toLowerCase()} de ${DIAS_L[ds(l[0].data)]} com os ${l.length} pratos`}><Copy />Copiar tudo</button> : null

/** Solta em (data, tipo) o que foi arrastado: um prato do cardápio ou uma receita do caderno. */
export function alvo(p: Ctx, data: string, tipo: string | null) {
  const marca = (e: React.DragEvent, sim: boolean) => e.currentTarget.classList.toggle('k-larga', sim)
  return {
    onDragOver: (e: React.DragEvent) => { if (!e.dataTransfer.types.some(t => t === 'text/prato' || t === 'text/receita')) return; e.preventDefault(); marca(e, true) },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) marca(e, false) },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); marca(e, false)
      const g = p.grupos.find(x => x.chave === e.dataTransfer.getData('text/prato')), r = p.receitas.find(x => x.id === e.dataTransfer.getData('text/receita'))
      if (g) return levar(p, [g], data, tipo, e.altKey)
      if (!r) return
      const t = tipo ?? (doDia(p.grupos, data, 'almoco').length && !doDia(p.grupos, data, 'jantar').length ? 'jantar' : 'almoco')
      p.mexer(`${r.nome}: ${nomeTipo(t).toLowerCase()} de ${DIAS_L[ds(data)]}`, { tirar: [], por: [linhaNova({ data, tipo: t, receita_id: r.id })] })
    },
  }
}
const arrasta = (g: Grupo) => ({ draggable: true, onDragStart: (e: React.DragEvent) => { e.stopPropagation(); e.dataTransfer.setData('text/prato', g.chave); e.dataTransfer.effectAllowed = 'copyMove' } })
const marcar = (g: Grupo, comeu: boolean) => g.linhas.map(l => ({ ...l, comeu, nao_comi: !comeu }))
const naoComi = (p: Ctx, g: Grupo) => p.mexer(g.marmita ? 'A marmita voltou para a conta' : 'Anotado', { tirar: [], por: marcar(g, false) }, { nome: 'Pôr em outro dia', fazer: () => { p.setPega({ gs: [g], copia: true }); p.irAba('cardapio') } })
/** Espaço tocado: se há um prato na mão, solta; senão abre a escolha. */
const tocarEspaco = (p: Ctx, data: string, tipo: string) => { if (p.pega?.gs) { const { gs, copia } = p.pega; p.setPega(null); return levar(p, gs, data, tipo, copia) } p.abrirDlg(<DialogoRefeicao {...p} data={data} tipo={tipo} />) }

// ---------- Um prato do cardápio ----------
export function DialogoPrato({ g, ...p }: Ctx & { g: Grupo }) {
  const r = receitaGrupo(g, p.receitas), l = g.linhas[0], resto = restoGrupo(g, p.receitas), m = p.marmitas.find(x => x.id === g.marmita), foi = p.foi(g)
  const faz = (f: () => void) => { p.fechar(); f() }
  const parecido = () => {
    const outros = p.receitas.filter(x => !x.rascunho && x.id !== r?.id && (r ? (r.colecao ? x.colecao === r.colecao : true) : true)), base = outros.length ? outros : rapidas(p)
    const n: Receita | undefined = base[Math.floor(Math.random() * base.length)]
    if (!n) return p.avisar('Não achei outro parecido no caderno')
    p.mexer(`Trocado por ${n.nome}`, { tirar: g.linhas.slice(1).map(x => x.id), por: [{ ...l, espaco: 'receita', receita_id: n.id, texto: null, marmita_id: null, preparo_id: null, comeu: false, nao_comi: false }] })
  }
  const todos = g.tipo === 'extra' ? [g] : doDia(p.grupos, g.data, g.tipo)
  return (
    <div className="item-form">
      <Topo titulo={l.nome_extra ?? nomeTipo(g.tipo)} fechar={p.fechar} />
      <div className="k-heroi"><FotoGrupo g={g} receitas={p.receitas} /></div>
      <div><b className="k-nome">{nomeGrupo(g, p.receitas)}</b><p className="k-sua">{DIAS_L[ds(g.data)]}, {dm(g.data)}{l.hora_extra ? ` às ${l.hora_extra}` : ''}{resto && `. Com ${resto.toLowerCase()}`}{l.espaco !== 'receita' && `. ${ESPACOS[l.espaco as keyof typeof ESPACOS]}`}{m && `. ${restam(m, p.grupos, p.foi)} restando`}</p></div>
      {r && <button className="k-bt k-pri" onClick={() => faz(() => p.verReceita(r.id))}><ChefHat />Abrir a receita</button>}
      {todos.length > 1 && <button className="k-bt k-todos" onClick={() => pegar(p, todos, true)}><Copy />Copiar {nomeTipo(g.tipo).toLowerCase()} com os {todos.length} pratos</button>}
      <div className="k-g2">
        <button className="k-bt" onClick={() => p.abrirDlg(<DialogoRefeicao key="troca" {...p} data={g.data} tipo={g.tipo} trocar={[g]} />)}><ArrowLeftRight />{g.tipo === 'extra' ? 'Trocar ou editar' : 'Trocar'}</button>
        <button className="k-bt" onClick={() => faz(parecido)}><Shuffle />Um parecido</button>
        <button className="k-bt" onClick={() => pegar(p, [g], false)}><ArrowRight />Mover</button>
        <button className="k-bt" onClick={() => pegar(p, [g], true)}><Copy />{todos.length > 1 ? 'Copiar só este' : 'Copiar'}</button>
        <button className="k-bt" onClick={() => p.abrirDlg(<DialogoRefeicao key="mais" {...p} data={g.data} tipo={g.tipo} />)}><Plus />Pôr mais um</button>
        {foi ? <button className="k-bt" onClick={() => faz(() => naoComi(p, g))}><X />Não comi</button> : <button className="k-bt" onClick={() => faz(() => p.mexer('Marcado como comido', { tirar: [], por: marcar(g, true) }))}><Check />Já comi</button>}
      </div>
      <button className="k-bt k-txt" onClick={() => faz(() => p.mexer('Tirado do cardápio', { tirar: g.linhas.map(x => x.id), por: [] }))}><Trash2 />Tirar do cardápio</button>
    </div>
  )
}
const abrirPrato = (p: Ctx, g: Grupo) => p.abrirDlg(<DialogoPrato key={g.chave} {...p} g={g} />)

/** As refeições de um dia, uma por linha. */
export function ListaDia({ data, ...p }: Ctx & { data: string }) {
  const linha = (g: Grupo) => <Opcao key={g.chave} foto={<FotoGrupo g={g} receitas={p.receitas} />} nome={nomeGrupo(g, p.receitas)} sub={[g.linhas[0].nome_extra ?? nomeTipo(g.tipo), g.linhas[0].hora_extra].filter(Boolean).join(', ')} onClick={() => abrirPrato(p, g)} />
  return <>{REFEICOES.map(([t, n]) => { const l = doDia(p.grupos, data, t); return l.length ? <div key={t}>{l.map(linha)}<CopiarTudo {...p} l={l} /></div> : <Opcao key={t} nome="Escolher" sub={n} onClick={() => tocarEspaco(p, data, t)} /> })}
    {p.grupos.filter(g => g.data === data && !TIPOS_FIXOS.includes(g.tipo)).map(linha)}
    <button type="button" className="k-bt k-txt" onClick={() => tocarEspaco(p, data, 'extra')}><Plus />Refeição extra</button></>
}
export const DialogoDia = ({ data, ...p }: Ctx & { data: string }) => <div className="item-form"><Topo titulo={`${DIAS_L[ds(data)]}, ${dm(data)}`} fechar={p.fechar} /><ListaDia {...p} data={data} /></div>

// ---------- Hoje ----------
function Hoje(p: Ctx) {
  const { hoje, receitas, horarios } = p
  const ativas = p.marmitas.flatMap(m => { const n = restam(m, p.grupos, p.foi); return m.data <= hoje && m.vence >= hoje && n > 0 ? [{ m, n }] : [] })
  const ajustar = (id: string, ajuste: number) => p.rodar(() => ajustarMarmita(id, ajuste))
  const conta = ativas.map(({ m, n }) => <div key={m.id} className="k-restam"><span><b>{n > 1 ? `Restam ${n} marmitas` : 'Resta 1 marmita'}</b><small>{parteMarmita(m.itens) ? nomeParte(parteMarmita(m.itens), p) : ''}, {m.vence === hoje ? 'vence hoje' : `vence ${DIAS_L[ds(m.vence)]}`}</small></span><Conta nome="marmita" mudar={d => ajustar(m.id, m.ajuste + d)} /></div>)
  const compras = () => p.abrirDlg(<DialogoCompras {...p} de={hoje} ate={maisDias(segunda(hoje), 6)} />)
  const marmita = () => p.abrirDlg(<DialogoMarmita {...p} />)
  const proxima = TIPOS_FIXOS.find(t => !doDia(p.grupos, hoje, t).some(p.foi) && horarios[t] > `${String(Math.floor(p.agora / 60)).padStart(2, '0')}:${String(p.agora % 60).padStart(2, '0')}`)
  const ultima = p.marmitas[0], feitaHoje = ultima?.data === hoje
  return <section className="k-hoje">
    {ds(hoje) === 6 && <div className="k-marmdia"><div><h2 className="titulo">Dia de marmita</h2>
      <p>{feitaHoje ? 'As de hoje já estão no cardápio. Confira as compras e cozinhe as partes.' : 'Monte as próximas, confira as compras e cozinhe as partes.'}</p>
      <div className="k-linha"><button className="k-bt k-pri" onClick={marmita}><Package />Montar marmitas</button><button className="k-bt" onClick={compras}><ShoppingBasket />Ver compras</button><button className="k-bt" onClick={() => p.abrirDlg(<DialogoPartes {...p} />)}><ChefHat />Cozinhar as partes</button></div></div>
      <Caixa {...p} itens={ultima?.itens ?? []} lugares={Math.max(3, ...(ultima?.itens ?? []).map(i => i.l + 1))} tocar={marmita} /></div>}
    <header><h2 className="titulo">Hoje, {DIAS_L[ds(hoje)]}</h2><p>{num(hoje)} de {MESES[Number(hoje.slice(5, 7)) - 1].toLowerCase()}</p>{conta}</header>
    <div className="k-pratos">{REFEICOES.map(([t, n]) => {
      const l = doDia(p.grupos, hoje, t), g = l[0], menor = t !== 'almoco' && t !== 'jantar' ? ' k-peq2' : '', escolher = () => tocarEspaco(p, hoje, t), foi = l.length > 0 && l.every(p.foi)
      if (!g) return <div key={t} className={`k-ph k-vazio${menor}`} {...alvo(p, hoje, t)}><Foto /><span className="k-rotulo">{n} {horarios[t]}</span><button className="k-abre" onClick={escolher}><b>Nada ainda</b><span>Toque para escolher</span></button><footer><button className="k-bt" onClick={escolher}><Plus />Escolher</button></footer></div>
      const nomes = l.map(x => nomeGrupo(x, receitas)).join(' e '), com = l.map(x => restoGrupo(x, receitas)).filter(Boolean).join(', ')
      return <div key={t} className={`k-ph${foi ? ' k-foi' : ''}${menor}`} {...alvo(p, hoje, t)}><FotoGrupo g={g} receitas={receitas} /><span className="k-rotulo">{n} {horarios[t]}</span>
        <button className="k-abre" onClick={() => l.length > 1 ? p.abrirDlg(<DialogoDia {...p} data={hoje} />) : abrirPrato(p, g)}><b>{nomes}</b><span>{foi ? 'Já comeu' : com ? `com ${com.toLowerCase()}` : g.marmita ? 'Marmita pronta' : t === proxima ? 'A próxima refeição' : g.linhas[0].espaco !== 'receita' ? ESPACOS[g.linhas[0].espaco as 'sobra'] : ''}</span></button>
        <footer>{foi ? <button className="k-bt k-sec" onClick={() => naoComi(p, g)}>Não comi</button> : <button className="k-bt" onClick={() => p.abrirDlg(<DialogoRefeicao {...p} data={hoje} tipo={t} trocar={l} />)}><ArrowLeftRight />Trocar</button>}</footer></div> })}</div>
  </section>
}

// ---------- Semana ----------
function Cartao({ g, grande, ...p }: Ctx & { g: Grupo; grande: boolean }) {
  const r = receitaGrupo(g, p.receitas), resto = restoGrupo(g, p.receitas), l = g.linhas[0], nome = nomeGrupo(g, p.receitas), esp = ESPACOS[l.espaco as keyof typeof ESPACOS]
  const sub = [resto && `com ${resto.toLowerCase()}`, l.espaco !== 'receita' ? esp !== nome && esp : !g.marmita && r?.tempo ? `${r.tempo} min` : ''].filter(Boolean).join(', ')
  // Com um prato na mão, tocar num que já existe solta ali também.
  const tocar = () => p.pega?.gs ? tocarEspaco(p, g.data, g.tipo) : abrirPrato(p, g)
  return <button className={`k-cp${grande ? r ? '' : ' k-simples' : ' k-mini'}`} style={cor(corGrupo(g, p.receitas))} onClick={tocar} {...arrasta(g)}>
    {grande && r && <Foto r={r} />}<b>{nome}</b>{grande ? sub && <span>{sub}</span> : g.marmita && <Package aria-label="Marmita" />}</button>
}
export function Cardapio(p: Ctx) {
  const { inicio, hoje, grupos, receitas, pega } = p, dias = Array.from({ length: 7 }, (_, k) => maisDias(inicio, k)), atual = dias.includes(hoje)
  const [sug, setSug] = useState<Record<string, number>>({})
  const feitas = REFEICOES.reduce((n, [t]) => n + dias.filter(d => doDia(grupos, d, t).length).length, 0), ideias = rapidas(p)
  const repetir = () => {
    const ocupado = new Set(grupos.map(g => `${g.data}|${g.tipo}`))
    const l = grupos.filter(g => g.data >= maisDias(inicio, -7) && g.data < inicio && TIPOS_FIXOS.includes(g.tipo) && maisDias(g.data, 7) >= hoje && !ocupado.has(`${maisDias(g.data, 7)}|${g.tipo}`))
    if (!l.length) return p.avisar('Não há espaço vazio ou prato da semana anterior para repetir')
    // A marmita da semana passada já foi comida: repete o prato, sem contar nas marmitas de agora.
    p.mexer(`${plural(l.length, 'refeição copiada', 'refeições copiadas')} da semana anterior`, { tirar: [], por: l.flatMap(g => g.linhas.map(x => linhaNova({ data: maisDias(g.data, 7), tipo: g.tipo, espaco: x.espaco === 'sobra' ? 'receita' : x.espaco, receita_id: x.receita_id, texto: x.texto }))) })
  }
  // Primeira vez do prato na semana: cartão com foto. Repetido: só o nome.
  const vistos = new Set<string>(); let vazios = 0
  const espaco = (d: string, t: string, n: string) => {
    const l = doDia(grupos, d, t), maior = t === 'almoco' || t === 'jantar', ideia = !l.length && !pega && d >= hoje && maior && ideias.length > 0 && vazios < 2 ? vazios++ : -1, chave = d + t, r = ideia < 0 ? null : ideias[(ideia + (sug[chave] ?? 0) * 2) % ideias.length]
    return <div key={t} className="k-sl" {...alvo(p, d, t)}><small>{n}</small>
      {l.map(g => { const k = g.marmita ?? g.linhas[0].receita_id ?? g.chave, grande = maior && !vistos.has(k); if (maior) vistos.add(k); return <Cartao key={g.chave} {...p} g={g} grande={grande} /> })}
      <CopiarTudo {...p} l={l} />
      {r ? <div className="k-sug"><b>{r.nome}</b><span>{resumo(r, p)}</span><div><button onClick={() => p.mexer(`${r.nome} no cardápio`, { tirar: [], por: [linhaNova({ data: d, tipo: t, receita_id: r.id })] })}>Pôr</button><button onClick={() => setSug({ ...sug, [chave]: (sug[chave] ?? 0) + 1 })}>Outra</button><button onClick={() => tocarEspaco(p, d, t)}>Buscar</button></div></div>
        : (!l.length || pega) && <button className="k-mais1" onClick={() => tocarEspaco(p, d, t)} aria-label={`${n} de ${DIAS_L[ds(d)]}: escolher prato`}><Plus /></button>}</div>
  }
  const mc = (d: string) => MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)
  return <>
    {atual && <Hoje {...p} />}
    <div className="k-acoes">
      <button className="k-bt k-pri" onClick={() => p.abrirDlg(<DialogoMarmita {...p} />)}><Package />Marmitas</button>
      <button className="k-bt" onClick={() => p.abrirDlg(<DialogoCompras {...p} de={inicio > hoje ? inicio : hoje} ate={maisDias(inicio > hoje ? inicio : segunda(hoje), 6)} />)}><ShoppingBasket />Compras</button>
      <button className="k-bt" onClick={repetir}><Repeat />Repetir semana</button>
      <button className="k-bt" onClick={() => p.abrirDlg(<DialogoSugerir {...p} />)}><Sparkles />Sugerir semana</button>
      <button className="k-bt" onClick={() => p.abrirDlg(<DialogoLista {...p} />)}><ListPlus />Adicionar pratos</button>
    </div>
    <div className="k-cabsem"><h2 className="titulo">{num(dias[0])} {mc(dias[0])} a {num(dias[6])} {mc(dias[6])}<small>{feitas} de {7 * REFEICOES.length}</small></h2>
      {!atual && <button className="k-bt" onClick={() => p.ir({ s: null })}>Esta semana</button>}
      <button className="k-red" onClick={() => p.ir({ s: maisDias(inicio, -7) })} aria-label="Semana anterior"><ChevronLeft /></button><button className="k-red" onClick={() => p.ir({ s: maisDias(inicio, 7) })} aria-label="Próxima semana"><ChevronRight /></button></div>
    <nav className="k-tira" aria-label="Pular para o dia">{dias.map(d => <button key={d} className={d === hoje ? 'k-hj' : ''} onClick={() => document.getElementById(`dia-${d}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{DIAS[ds(d)]}<b className="titulo">{num(d)}</b></button>)}</nav>
    <NaMao {...p} />
    <div className={`k-semana${pega ? ' k-pegando' : ''}`}>{dias.map(d => <section key={d} id={`dia-${d}`} aria-label={DIAS_L[ds(d)]} className={`k-dia${d === hoje ? ' k-hj' : ''}${d < hoje ? ' k-foi' : ''}`}>
      <header><b className="titulo">{DIAS[ds(d)]}</b><span>{num(d)}</span><button onClick={() => tocarEspaco(p, d, 'extra')} aria-label={`Refeição extra em ${DIAS_L[ds(d)]}`} title="Refeição extra"><CalendarPlus /></button></header>
      {REFEICOES.map(([t, n]) => espaco(d, t, n))}
      {doDia(grupos, d).filter(g => !TIPOS_FIXOS.includes(g.tipo)).map(g => <div key={g.chave} className="k-sl k-nao"><small>{[g.linhas[0].nome_extra ?? nomeTipo(g.tipo), g.linhas[0].hora_extra].filter(Boolean).join(' ')}</small><Cartao {...p} g={g} grande={false} /></div>)}
    </section>)}</div>
    {!receitas.length && <p className="livre k-fim">O caderno está vazio: em Receitas dá para colar um link ou escrever. Aqui você já pode pôr pratos só pelo nome.</p>}
  </>
}
const NaMao = (p: Ctx) => p.pega?.gs ? <div className="k-pondo" role="status"><b>{p.pega.copia ? 'Copiar' : 'Mover'} {nomesDe(p, p.pega.gs)}: toque no destino</b><button className="k-bt" onClick={() => p.setPega(null)}>Cancelar</button></div> : null

// ---------- Mês ----------
export function Mes(p: Ctx) {
  const { mes, hoje, grupos, receitas } = p, ini = segunda(`${mes}-01`), todos = Array.from({ length: 42 }, (_, k) => maisDias(ini, k)), dias = todos[35].startsWith(mes) ? todos : todos.slice(0, 35)
  const [sel, setSel] = useState(hoje), dia = sel.startsWith(mes) ? sel : mes === hoje.slice(0, 7) ? hoje : `${mes}-01`, ultimo = dias.filter(d => d.startsWith(mes)).at(-1)!
  const mudar = (n: number) => { const d = new Date(`${mes}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); p.ir({ m: d.toISOString().slice(0, 7) }) }
  const tocar = (d: string) => {
    if (p.pega?.gs) { const { gs, copia } = p.pega; p.setPega(null); return levar(p, gs, d, null, copia) }
    setSel(d); if (matchMedia('(min-width: 761px)').matches) p.abrirDlg(<DialogoDia key={d} {...p} data={d} />)
  }
  return <>
    <div className="k-cabsem"><h2 className="titulo">{MESES[Number(mes.slice(5)) - 1]}{mes.slice(0, 4) !== hoje.slice(0, 4) && <small>{mes.slice(0, 4)}</small>}</h2>
      {mes !== hoje.slice(0, 7) && <button className="k-bt" onClick={() => p.ir({ m: null })}>Este mês</button>}
      {ultimo >= hoje && <button className="k-bt" onClick={() => p.abrirDlg(<DialogoCompras {...p} de={mes === hoje.slice(0, 7) ? hoje : `${mes}-01`} ate={ultimo} />)}><ShoppingBasket />Compras</button>}
      <button className="k-red" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft /></button><button className="k-red" onClick={() => mudar(1)} aria-label="Próximo mês"><ChevronRight /></button></div>
    <NaMao {...p} />
    <div className="k-mesg">{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => <small key={x}>{x}</small>)}{dias.map(d => {
      const l = doDia(grupos, d).filter(g => g.tipo !== 'cafe' && !g.tipo.startsWith('lanche'))
      return <button key={d} className={`k-md${d.startsWith(mes) ? '' : ' k-fora'}${d === hoje ? ' k-hj' : ''}${d < hoje ? ' k-foi' : ''}${d === dia ? ' k-sel' : ''}`} onClick={() => tocar(d)} {...alvo(p, d, null)} aria-label={`${DIAS_L[ds(d)]} ${dm(d)}, ${plural(doDia(grupos, d).length, 'prato', 'pratos')}`}>
        <b className="titulo">{num(d)}</b>{l.map(g => <span key={g.chave} style={cor(corGrupo(g, receitas))} {...arrasta(g)}>{nomeGrupo(g, receitas)}</span>)}<i className="k-bol" aria-hidden>{l.map(g => <i key={g.chave} style={cor(corGrupo(g, receitas))} />)}</i></button> })}</div>
    <section className="k-lisdia"><h3 className="k-h3">{DIAS_L[ds(dia)]}, {dm(dia)}</h3><ListaDia {...p} data={dia} /></section>
  </>
}
