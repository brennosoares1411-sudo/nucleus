'use client'
// Casa (direção A · Traço): planta de arquiteto com o cômodo acendendo + lista; editor de cômodos; mercado (abre sem internet); estoque.
import { EstimarValidade, HistoricoPreco, ProblemaPorFoto } from './extras'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Archive, Bath, BedDouble, Check, CloudCheck, CookingPot, DoorOpen, Footprints, Minus, Monitor, Pencil, Plus,
  ArrowUpRight, CalendarDays, Home, Search, Snowflake, ShoppingCart, Refrigerator, ShoppingBasket, Sofa, Sun, Trash2, WashingMachine, WifiOff, X, Camera, ListChecks, ReceiptText, SprayCan, ScanLine, CheckCheck, RotateCcw, Carrot, Croissant, Beef, Milk, CupSoda, Package, type LucideIcon,
} from 'lucide-react'
import { TIPOS_ESTOQUE, passoQtd, VALIDADE_RAPIDA, diasEntre, frescor, lugarSugerido, normalizar, somarValidade, tipoSugerido, validadeSugerida, type Lugar, type TipoEstoque } from '@/lib/casa'
import { fmtQtd } from '@/lib/receitas'
import { useItens } from '../itens'
import { BotaoNovo, Topo } from '../topo'
import { DialogoMercado, DialogoPendencia, STATUS, type Comodo, type MovelPend, type Pendencia } from './dialogos'
import { MODULOS, salaDe, type Planta } from '@/lib/planta'
import { PlantaCasa } from './planta-casa'
import { EditorPlanta } from './editor'
import { DialogoInventario, DialogoNota, DialogoPrateleira } from './entrada'
import './compras.css'
import {
  adicionarAoMercado, apagarEstoque, apagarItemMercado, apagarRotina, editarItemMercado, estadoEstoque, guardarCompras, rotinaFeita, restaurarItensMercado, salvarCorredores,
  salvarEstoque, salvarRotina, statusPendencia, type Guardar,
} from './acoes'

export type Rotina = { id: string; nome: string; comodo_id: string | null; cada: number; ultima: string | null }
export type ItemMercado = { id: string; nome: string; quantidade: string | null; corredor: string; feito: boolean; estoque_id: string | null; origem: string | null }
export type ItemEstoque = { id: string; nome: string; quantidade: number; unidade: string; lugar: Lugar; validade: string | null; estado: 'ok' | 'acabando' | 'acabou'; lote: boolean; tipo: TipoEstoque }
type Aba = 'casa' | 'mercado' | 'estoque'
export type Dados = {
  hoje: string; gerado: number; modo: 'casa' | 'compras'; abaInicial: Aba; pendenciaAberta: string | null
  comodos: Comodo[]; rotinas: Rotina[]; feitas: { rotina_id: string; feita_em: string }[]; pendencias: Pendencia[]
  mercado: ItemMercado[]; estoque: ItemEstoque[]; corredores: string[]; planta: Planta; desejos: { id: string; nome: string }[]
  sugestoes?: { semana: { nome: string; receita: string }[]; sempre: string[]; daPra: string[] } | null
}

export const ICONES: Record<string, LucideIcon> = { sofa: Sofa, 'cooking-pot': CookingPot, 'bed-double': BedDouble, bath: Bath, 'washing-machine': WashingMachine,
  sun: Sun, footprints: Footprints, monitor: Monitor, 'door-open': DoorOpen }
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const quando = (n: number) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n < 0 ? `há ${-n} dias` : `em ${n} dias`
const LUGARES: Record<Lugar, string> = { geladeira: 'Geladeira', congelador: 'Congelador', armario: 'Armário' }

export function TelaCasa(p: Dados) {
  const { avisar } = useItens()
  const [aba, setAba] = useState<Aba>(p.abaInicial)
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrir = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => dlg.current?.showModal()) }, [])
  const fechar = () => dlg.current?.close()

  // A aba vive no endereço sem ir ao servidor: a página em cache abre direto no mercado sem internet.
  useEffect(() => { if (p.modo === 'compras') setAba(new URLSearchParams(location.search).get('aba') === 'estoque' ? 'estoque' : 'mercado') }, [p.modo])
  // Guarda a página no aparelho para a lista de mercado abrir sem internet (mesmo quem chega pelo menu, sem recarregar). No máximo 1x por hora.
  useEffect(() => {
    if (!('caches' in window) || !navigator.onLine || Date.now() - Number(localStorage.getItem('nucleus-casa-guardada') ?? 0) < 3600_000) return
    caches.open('nucleus-v1').then(c => c.addAll(['/casa', '/compras'])).then(() => localStorage.setItem('nucleus-casa-guardada', String(Date.now()))).catch(() => null)
  }, [])
  const trocar = (a: Aba) => { setAba(a); history.replaceState(null, '', a === 'estoque' ? '/compras?aba=estoque' : '/compras') }
  useEffect(() => {
    const pend = p.pendencias.find(x => x.id === p.pendenciaAberta)
    if (pend) abrir(<DialogoPendencia inicial={pend} comodos={p.comodos} avisar={avisar} fechar={fechar} moveis={moveisDa(p.planta)} />)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const naLista = p.mercado.filter(m => !m.feito).length
  const acabando = p.estoque.filter(e => e.estado !== 'ok').length
  const ctx = { ...p, avisar, abrir, fechar }

  return (
    <main className="casa" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
      {p.modo === 'casa'
        ? <Topo icone={Home} titulo="Casa"
            acoes={<BotaoNovo nome="Pendência" onClick={() => abrir(<DialogoPendencia comodos={p.comodos} avisar={avisar} fechar={fechar} moveis={moveisDa(p.planta)} />)} />} />
        : <Topo icone={ShoppingCart} titulo="Compras"
            acoes={<BotaoNovo nome={aba === 'mercado' ? 'Item' : 'No estoque'} onClick={() => aba === 'mercado' ? abrir(<DialogoMercado avisar={avisar} fechar={fechar} />) : abrir(<DialogoEstoque hoje={p.hoje} avisar={avisar} fechar={fechar} />)} />}
            aba={aba} mudar={trocar} abas={[{ id: 'mercado', nome: 'Mercado', n: naLista }, { id: 'estoque', nome: 'Estoque', n: acabando || null }]} />}

      {aba === 'casa' && <PlantaELista {...ctx} />}
      {aba === 'mercado' && <Mercado {...ctx} />}
      {aba === 'estoque' && <Estoque {...ctx} />}

      <dialog className="criar item-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}
type Ctx = Dados & { avisar: (t: string) => void; abrir: (n: React.ReactNode) => void; fechar: () => void }

// ---------- Planta ----------
function estadoComodo(id: string, pendencias: Pendencia[], comodos: Comodo[]) {
  // Cômodo em L: dois retângulos com o mesmo nome contam juntos.
  const nome = comodos.find(c => c.id === id)?.nome
  const ids = new Set(comodos.filter(c => c.nome === nome).map(c => c.id)); ids.add(id)
  return { ids, n: pendencias.filter(x => x.comodo_id && ids.has(x.comodo_id) && x.status !== 'feito').length }
}
/** Móveis que podem ter pendência (os da Wishlist ainda não existem). */
export const moveisDa = (planta: Planta): MovelPend[] => planta.moveis.filter(m => !m.desejo_id && m.tipo !== 'tapete').map(m => ({ id: m.id, nome: m.nome, sala: salaDe(planta, m.x, m.y)?.id ?? null }))

function PlantaELista(p: Ctx) {
  const [sel, setSel] = useState<string | null>(null)
  const [selMovel, setSelMovel] = useState<string | null>(null)
  const { hoje, comodos, rotinas, pendencias, planta, avisar, abrir, fechar } = p
  const [editando, setEditando] = useState(false)
  const moveis = useMemo(() => moveisDa(planta), [planta])
  const ids = sel ? estadoComodo(sel, pendencias, comodos).ids : null
  const doComodo = (x: { comodo_id: string | null }) => !ids || (x.comodo_id != null && ids.has(x.comodo_id))
  const daPend = (x: Pendencia) => selMovel ? x.movel === selMovel : doComodo(x)
  const rot = rotinas.filter(doComodo).map(r => ({ r, f: frescor(r.cada, r.ultima, hoje) })).sort((a, b) => a.f.resta - b.f.resta)
  const abertas = pendencias.filter(x => x.status !== 'feito' && daPend(x)), feitas = pendencias.filter(x => x.status === 'feito' && daPend(x))
  const [, iniciar] = useTransition()
    const abrirRotina = (r?: Rotina) => abrir(<DialogoRotina rotina={r} {...p} comodoInicial={sel} />)
  const abrirPend = (x?: Pendencia) => abrir(<DialogoPendencia inicial={x} comodos={comodos} avisar={avisar} fechar={fechar} comodoInicial={sel} moveis={moveis} movelInicial={selMovel} />)
  const nomeComodo = (id: string | null) => comodos.find(c => c.id === id)?.nome ?? planta.salas.find(s => s.id === id)?.nome ?? 'Casa toda'
  const nomeMovel = (id: string | null | undefined) => planta.moveis.find(m => m.id === id)?.nome
  const movel = planta.moveis.find(m => m.id === selMovel)

  return (
    <div className="casa-a casa-b">
      <div className="lista-a cs-vidro">
        {sel && !movel && <button className="cs-voltar" onClick={() => setSel(null)}><X size={14} />Ver a casa toda</button>}
        {movel && <div className="pc-movel">
          <div className="pc-movel-topo"><span><small>{nomeComodo(sel)}</small><b className="titulo">{movel.nome}</b></span>
            <button className="btn-ic" onClick={() => setSelMovel(null)} aria-label="Voltar ao cômodo"><X size={18} /></button></div>
          {movel.desejo_id && <p className="dica">Ainda na Wishlist: está na planta para ver se cabe.</p>}
          <div className="pc-movel-acoes">
            {movel.abre && <Link className="botao" href={MODULOS[movel.abre][1]}><ArrowUpRight size={17} />Abrir {MODULOS[movel.abre][0]}</Link>}
            {movel.desejo_id && <Link className="botao" href="/wishlist"><ArrowUpRight size={17} />Ver na Wishlist</Link>}
            {!movel.desejo_id && <button className="botao secundario" onClick={() => abrirPend()}><Plus size={17} />Pendência aqui</button>}
          </div>
        </div>}
        <ParaFazer {...p} rot={rot} abertas={abertas} nomeComodo={nomeComodo} nomeMovel={nomeMovel} abrirRotina={abrirRotina} abrirPend={abrirPend} sel={sel} />
        {feitas.length > 0 && <details className="feitas"><summary>Pendências feitas nos últimos 30 dias ({feitas.length})</summary>
          {feitas.map(x => <div key={x.id} className="linha-a pend feito"><span className="corpo-l"><b>{x.nome}</b><small>{nomeComodo(x.comodo_id)}{x.feito_em ? ` · ${dm(x.feito_em)}` : ''}</small></span>
            <button className="feita-btn" onClick={() => iniciar(async () => { const r = await statusPendencia(x.id, 'afazer'); if (r.erro) avisar(r.erro) })}>Reabrir</button></div>)}</details>}
      </div>
      <div className="cs-planta">
        <PlantaCasa planta={planta} comodos={comodos} rotinas={rotinas} pendencias={pendencias} hoje={hoje} selComodo={sel} selMovel={selMovel}
          escolher={(c, m) => { setSel(c); setSelMovel(m) }} editar={() => setEditando(true)} />
        {editando && <EditorPlanta planta={planta} desejos={p.desejos} avisar={avisar} fechar={() => setEditando(false)} />}
      </div>
    </div>
  )
}

// ---------- Para fazer (lista do dia) e tanques (rotinas que esvaziam) ----------
type FR = ReturnType<typeof frescor>
const ONTEM = (hoje: string) => maisDias(hoje, -1)
const maisDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** Marca rotina ou pendência num dia. Some da lista na hora; se der erro, volta. */
function useMarcar(avisar: (t: string) => void) {
  const [feitos, setFeitos] = useState<Record<string, string>>({})
  const [, iniciar] = useTransition()
  const marcar = (chave: string, nome: string, acao: (dia: string) => Promise<{ erro?: string }>, dia: string, hoje: string) => {
    setFeitos(f => ({ ...f, [chave]: dia }))
    iniciar(async () => {
      const r = await acao(dia)
      if (r.erro) { setFeitos(f => { const n = { ...f }; delete n[chave]; return n }); return avisar(r.erro) }
      avisar(`${nome}: feito ${dia === hoje ? 'hoje' : dia === ONTEM(hoje) ? 'ontem' : `em ${dm(dia)}`}`)
    })
  }
  return { feitos, marcar }
}

/** Escolher o dia em que fez: hoje, ontem, anteontem ou qualquer outro. */
function DialogoQuando({ nome, hoje, escolher, fechar }: { nome: string; hoje: string; escolher: (dia: string) => void; fechar: () => void }) {
  const [outro, setOutro] = useState('')
  const ir = (d: string) => { escolher(d); fechar() }
  return (
    <div className="item-form cs-quando" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
      <div className="dlg-topo"><span className="tipo-rotulo">Quando você fez?</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <b className="cs-quando-nome">{nome}</b>
      <div className="cs-quando-dias">
        {[[hoje, 'Hoje'], [ONTEM(hoje), 'Ontem'], [maisDias(hoje, -2), 'Anteontem']].map(([d, n]) => <button key={d} onClick={() => ir(d)}><b>{n}</b><small>{dm(d)}</small></button>)}
      </div>
      <div className="outro-dia"><span className="dica">Outro dia:</span><input type="date" max={hoje} value={outro} onChange={e => setOutro(e.target.value)} />
        <button className="botao" disabled={!outro} onClick={() => ir(outro)}>Marcar</button></div>
    </div>
  )
}

type PFProps = Ctx & {
  rot: { r: Rotina; f: FR }[]; abertas: Pendencia[]; sel: string | null
  nomeComodo: (id: string | null) => string; nomeMovel: (id: string | null | undefined) => string | undefined
  abrirRotina: (r?: Rotina) => void; abrirPend: (x?: Pendencia) => void
}

function ParaFazer(p: PFProps) {
  const { hoje, avisar, abrir, fechar } = p
  const { feitos, marcar } = useMarcar(avisar)
  type Linha = { chave: string; nome: string; detalhe: string; tom: 'atrasada' | 'quase' | 'emdia' | 'aguardando'; cheio?: number; abrir: () => void; acao: (dia: string) => Promise<{ erro?: string }> }
  const daRotina = ({ r, f }: { r: Rotina; f: FR }): Linha => ({ chave: `r${r.id}`, nome: r.nome, detalhe: `${p.nomeComodo(r.comodo_id)} · ${f.texto}`, tom: f.estado, cheio: f.cheio,
    abrir: () => p.abrirRotina(r), acao: d => rotinaFeita(r.id, d) })
  const daPend = (x: Pendencia): Linha => ({ chave: `p${x.id}`, nome: x.nome,
    detalhe: [[p.nomeComodo(x.comodo_id), p.nomeMovel(x.movel)].filter(Boolean).join(' › '), x.status === 'aguardando' ? `aguardando${x.quem ? ` ${x.quem}` : ''}` : x.quem, x.prazo && `até ${dm(x.prazo)}`].filter(Boolean).join(' · '),
    tom: x.status === 'aguardando' ? 'aguardando' : x.prazo && x.prazo < hoje ? 'atrasada' : 'quase', abrir: () => p.abrirPend(x), acao: d => statusPendencia(x.id, 'feito', d) })
  // Uma lista só: o que está atrasado primeiro (rotinas e pendências), depois as pendências, depois as rotinas em dia.
  const grupos: [string, Linha[]][] = [
    ['Atrasado', [...p.rot.filter(x => x.f.resta <= 0).map(daRotina), ...p.abertas.filter(x => x.status === 'afazer' && x.prazo && x.prazo <= hoje).map(daPend)]],
    ['Pendências', p.abertas.filter(x => x.status === 'aguardando' || !x.prazo || x.prazo > hoje).map(daPend)],
    ['Em dia', p.rot.filter(x => x.f.resta > 0).map(daRotina)],
  ]
  const total = grupos.slice(0, 2).reduce((t, [, l]) => t + l.filter(x => !feitos[x.chave]).length, 0)
  return (
    <section className="cs-bloco cs-fazer">
      <h3>{p.sel ? p.nomeComodo(p.sel) : 'A casa'}<span>{total ? `${total} para fazer · toque no círculo = fiz hoje` : 'tudo em dia'}</span></h3>
      {grupos.map(([nome, linhas]) => linhas.length > 0 && (
        <div key={nome} className="cs-grupo">
          <h4>{nome}</h4>
          {linhas.map(l => {
            const feito = feitos[l.chave]
            return (
              <div key={l.chave} className={`cs-linha ${l.tom}${feito ? ' feito' : ''}`}>
                <button className="cs-check" aria-label={`Fiz hoje: ${l.nome}`} disabled={Boolean(feito)} onClick={() => marcar(l.chave, l.nome, l.acao, hoje, hoje)}><Check size={16} strokeWidth={3.5} /></button>
                <button className="cs-corpo" onClick={l.abrir}>{l.cheio != null && <i className="cs-nivel" style={{ '--n': feito ? 1 : l.cheio } as React.CSSProperties} />}<b>{l.nome}</b><small>{feito ? `feito ${feito === hoje ? 'hoje' : feito === ONTEM(hoje) ? 'ontem' : dm(feito)}` : l.detalhe}</small></button>
                {!feito && <button className="cs-ontem" onClick={() => marcar(l.chave, l.nome, l.acao, ONTEM(hoje), hoje)} title="Fiz ontem">Ontem</button>}
                {!feito && <button className="cs-mais" aria-label="Fiz em outro dia" title="Fiz em outro dia"
                  onClick={() => abrir(<DialogoQuando nome={l.nome} hoje={hoje} fechar={fechar} escolher={d => marcar(l.chave, l.nome, l.acao, d, hoje)} />)}><CalendarDays size={16} /></button>}
              </div>)
          })}
        </div>))}
      {!total && !grupos[2][1].length && <p className="cs-vazio">Nada aqui{p.sel ? ' neste cômodo' : ''}. Crie uma rotina (lavar roupa, tirar o pó) ou uma pendência.</p>}
      <div className="cs-novos"><button className="add-l" onClick={() => p.abrirPend()}><Plus size={16} />Pendência</button><button className="add-l" onClick={() => p.abrirRotina()}><Plus size={16} />Rotina</button></div>
      <ProblemaPorFoto />
    </section>
  )
}

function DialogoRotina({ rotina, comodos, feitas, hoje, avisar, fechar, comodoInicial }: Ctx & { rotina?: Rotina; comodoInicial: string | null }) {
  const [nome, setNome] = useState(rotina?.nome ?? ''), [cada, setCada] = useState(String(rotina?.cada ?? 7)), [comodo, setComodo] = useState(rotina?.comodo_id ?? comodoInicial ?? '')
  const [outroDia, setOutroDia] = useState('')
  const [ocupado, iniciar] = useTransition()
  const f = rotina ? frescor(rotina.cada, rotina.ultima, hoje) : null
  const rodar = (acao: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await acao(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const hist = rotina ? feitas.filter(x => x.rotina_id === rotina.id).slice(0, 8) : []
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); rodar(() => salvarRotina({ id: rotina?.id, nome, cada: Number(cada), comodo_id: comodo || null }), 'Rotina salva') }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Rotina{f && <span className={`etq ${f.estado}`}>{f.texto}</span>}</span>
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" autoFocus={!rotina} placeholder="Ex.: lavar roupa" value={nome} onChange={e => setNome(e.target.value)} aria-label="Nome" />
      {f && <span className={`frescor grande-f ${f.estado}`}><i style={{ width: `${f.cheio * 100}%` }} /></span>}
      <div className="campos">
        <label className="campo"><span className="rot">A cada</span><span className="val"><input type="number" min={1} max={730} value={cada} onChange={e => setCada(e.target.value)} style={{ width: 80 }} /> dias, contando da última vez</span></label>
        <label className="campo"><span className="rot">Cômodo</span><span className="val"><select value={comodo} onChange={e => setComodo(e.target.value)}>
          <option value="">Casa toda</option>{[...new Map(comodos.map(c => [c.nome, c])).values()].map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></span></label>
        {rotina && <div className="campo"><span className="rot">Última vez</span><span className="val">{rotina.ultima ? `${dm(rotina.ultima)} (${quando(diasEntre(hoje, rotina.ultima))})` : 'nunca'}</span></div>}
      </div>
      {hist.length > 0 && <div className="hist"><span className="dica">Histórico</span>{hist.map((h, i) => <span key={i} className="pt-h">{dm(h.feita_em)}</span>)}</div>}
      {rotina && <div className="outro-dia"><span className="dica">Fiz em outro dia:</span><input type="date" max={hoje} value={outroDia} onChange={e => setOutroDia(e.target.value)} />
        <button type="button" className="botao secundario" disabled={!outroDia || ocupado} onClick={() => rodar(() => rotinaFeita(rotina.id, outroDia), `${rotina.nome}: feita em ${dm(outroDia)}`)}>Marcar</button></div>}
      <div className="dlg-rodape">
        {rotina && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarRotina(rotina.id), 'Rotina apagada')}><Trash2 size={17} />Apagar</button>}
        {rotina && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => rotinaFeita(rotina.id), `${rotina.nome}: feita hoje`)}><Check size={17} />Feita hoje</button>}
        <button className="botao" disabled={ocupado}>{rotina ? 'Salvar' : 'Criar'}</button>
      </div>
    </form>
  )
}

// ---------- Mercado (abre e marca sem internet) ----------
const SNAP = 'nucleus-mercado', FILA = 'nucleus-mercado-fila'
type Op = { id: string; feito: boolean }
const ler = <T,>(k: string, padrao: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return padrao } }

function Mercado(p: Ctx) {
  const router = useRouter()
  const [todos, setItens] = useState(p.mercado)
  const [tirados, setTirados] = useState<Set<string>>(new Set()) // somem na hora, antes de o servidor responder
  const [desfazer, setDesfazer] = useState<ItemMercado[]>([])
  const [editando, setEditando] = useState<{ id: string; qtd: boolean } | null>(null)
  const itens = todos.filter(i => !tirados.has(i.id))
  const [online, setOnline] = useState(true)
  const [fila, setFila] = useState(0)

  const enviar = useCallback(async () => {
    const ops = ler<Op[]>(FILA, [])
    if (!ops.length || !navigator.onLine) return setFila(ops.length)
    try {
      const r = await fetch('/api/mercado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) })
      if (!r.ok || r.redirected) throw new Error() // sessão vencida: o proxy manda para /entrar; a fila fica
      const resto = ler<Op[]>(FILA, []).slice(ops.length) // o que foi marcado enquanto enviava fica para a próxima
      localStorage.setItem(FILA, JSON.stringify(resto)); setFila(resto.length)
      if (!resto.length) router.refresh()
    } catch { setFila(ler<Op[]>(FILA, []).length) }
  }, [router])

  // Dados: os do servidor, a não ser que a cópia do aparelho seja mais nova (página antiga em cache, sem internet). A fila por cima.
  useEffect(() => {
    const snap = ler<{ gerado: number; itens: ItemMercado[] } | null>(SNAP, null)
    const base = snap && snap.gerado > p.gerado ? snap.itens : p.mercado
    if (base === p.mercado) localStorage.setItem(SNAP, JSON.stringify({ gerado: p.gerado, itens: p.mercado }))
    const ops = ler<Op[]>(FILA, [])
    setItens(base.map(i => { const o = ops.findLast(x => x.id === i.id); return o ? { ...i, feito: o.feito } : i }))
    setFila(ops.length)
  }, [p.mercado, p.gerado])
  useEffect(() => {
    const on = () => { setOnline(true); enviar() }, off = () => setOnline(false)
    setOnline(navigator.onLine); enviar()
    addEventListener('online', on); addEventListener('offline', off)
    return () => { removeEventListener('online', on); removeEventListener('offline', off) }
  }, [enviar])

  const marcar = (i: ItemMercado) => {
    const novos = itens.map(x => x.id === i.id ? { ...x, feito: !x.feito } : x)
    setItens(novos)
    localStorage.setItem(SNAP, JSON.stringify({ gerado: Date.now(), itens: novos }))
    const ops = [...ler<Op[]>(FILA, []), { id: i.id, feito: !i.feito }]
    localStorage.setItem(FILA, JSON.stringify(ops)); setFila(ops.length)
    enviar()
  }
  const SEM_REDE = { erro: 'Sem conexão. Tente de novo.' }
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(relogio.current), [])
  const voltar = (ids: string[]) => setTirados(s => new Set([...s].filter(x => !ids.includes(x))))
  const tirar = async (i: ItemMercado) => {
    setTirados(s => new Set(s).add(i.id)); setDesfazer(d => [...d, i])
    clearTimeout(relogio.current); relogio.current = setTimeout(() => setDesfazer([]), 7000)
    const r = await apagarItemMercado(i.id).catch(() => SEM_REDE)
    if (r.erro) { voltar([i.id]); setDesfazer(d => d.filter(x => x.id !== i.id)); p.avisar(r.erro) }
  }
  const desfazerTirar = async () => {
    const l = desfazer
    clearTimeout(relogio.current); setDesfazer([])
    const r = await restaurarItensMercado(l).catch(() => SEM_REDE)
    if (r.erro) { setDesfazer(l); return p.avisar(r.erro) }
    voltar(l.map(i => i.id))
  }
  const editar = async (i: ItemMercado, m: { nome: string; quantidade: string | null; corredor: string }) => {
    setEditando(null)
    if (m.nome === i.nome && m.quantidade === i.quantidade && m.corredor === i.corredor) return
    setItens(l => l.map(x => x.id === i.id ? { ...x, ...m } : x))
    const r = await editarItemMercado(i.id, m).catch(() => SEM_REDE)
    if (r.erro) { setItens(l => l.map(x => x.id === i.id ? { ...x, nome: i.nome, quantidade: i.quantidade, corredor: i.corredor } : x)); return p.avisar(r.erro) }
    if (m.corredor !== i.corredor) p.avisar(`Anotado: ${m.nome} fica em ${m.corredor}`)
  }
  const corredores = [...p.corredores, ...new Set(itens.map(i => i.corredor).filter(c => !p.corredores.includes(c)))]
  const noCarrinho = itens.filter(i => i.feito)
  const [texto, setTexto] = useState('')
  const [ocupado, iniciar] = useTransition()
  const [postos, setPostos] = useState<Set<string>>(new Set())
  const por = (t: string, origem?: string, depois?: () => void) => iniciar(async () => {
    const r = await adicionarAoMercado(t, origem); if (r.erro) return p.avisar(r.erro)
    depois?.(); router.refresh()
  })
  const sug = p.sugestoes
  const acabandoCasa = p.estoque.filter(e => e.estado === 'ok' && (e.quantidade === 0 || (e.tipo === 'comida' && e.validade != null && diasEntre(p.hoje, e.validade) < 0)))
    .filter(e => !itens.some(i => i.estoque_id === e.id || normalizar(i.nome) === normalizar(e.nome)))
  const chip = (nome: string, f: () => void, dica?: string) => postos.has(nome) ? null
    : <button key={nome} className="cp-chip" disabled={!online || ocupado} title={dica} onClick={() => { setPostos(s => new Set(s).add(nome)); f() }}><Plus size={13} />{nome}</button>
  const pct = itens.length ? noCarrinho.length / itens.length * 100 : 0

  return (
    <div className="cp-mercado">
      <div className="cp-principal">
        <div className="cp-prog">
          <b>{noCarrinho.length}/{itens.length}</b>
          <span className="cp-barra"><i style={{ width: `${pct}%` }} /></span>
          <span>{itens.length && noCarrinho.length === itens.length ? 'tudo no carrinho' : 'no carrinho'}</span>
        </div>
        <form className="cp-add" onSubmit={e => { e.preventDefault(); if (texto.trim()) por(texto, undefined, () => setTexto('')) }}>
          <input value={texto} onChange={e => setTexto(e.target.value)} placeholder="Adicionar: “2 leite, pão”" aria-label="Adicionar à lista" disabled={!online} />
          <button className="cp-mais" disabled={!online || ocupado || !texto.trim()} aria-label="Pôr na lista"><Plus size={20} /></button>
          <button type="button" className="cp-nota" disabled={!online} onClick={() => p.abrir(<DialogoNota hoje={p.hoje} avisar={p.avisar} fechar={p.fechar} />)} title="Ler nota fiscal" aria-label="Ler nota fiscal"><ScanLine size={19} /></button>
        </form>
        <div className={`cp-rede${online ? '' : ' off'}`}>
          {online ? <CloudCheck size={15} /> : <WifiOff size={15} />}
          <span>{online ? (fila ? `Enviando ${fila} marcações…` : 'Abre e marca sem internet') : `Sem internet · funciona igual${fila ? ` · ${fila} esperando` : ''}`}</span>
          <button onClick={() => p.abrir(<DialogoCorredores corredores={p.corredores} avisar={p.avisar} fechar={p.fechar} />)}>Ordem dos corredores</button>
        </div>
        {itens.length === 0 && <p className="cp-vazio">Lista vazia. Escreva acima, toque numa sugestão ou marque algo como “acabando” no estoque.</p>}
        {corredores.filter(c => itens.some(i => i.corredor === c)).map(c => { const [I, cor] = corredorVisual(c); const doC = itens.filter(i => i.corredor === c); return (
          <section key={c} className="cp-corr">
            <h3><span className="cp-ce" style={{ background: cor }}><I size={14} /></span>{c}<small>{doC.filter(i => i.feito).length}/{doC.length}</small></h3>
            {doC.map(i => editando?.id === i.id
              ? <EditorItem key={i.id} item={i} focoQtd={editando.qtd} corredores={corredores} online={online} salvar={m => editar(i, m)} fechar={() => setEditando(null)} />
              : <div key={i.id} className={`cp-it${i.feito ? ' ok' : ''}`}>
                <button className="cp-marca" onClick={() => marcar(i)} aria-pressed={i.feito}>
                  <span className="cp-ck">{i.feito && <Check size={15} strokeWidth={3} />}</span>
                  <span className="cp-nm">{i.nome}{i.origem && <small className={/acab/i.test(i.origem) ? 'acab' : ''}>{i.origem}</small>}</span>
                </button>
                {i.quantidade && <button className="cp-qt" disabled={!online} onClick={() => setEditando({ id: i.id, qtd: true })} aria-label={`Mudar quantidade de ${i.nome}: ${i.quantidade}`}>{i.quantidade}</button>}
                <button className="cp-ed" disabled={!online} onClick={() => setEditando({ id: i.id, qtd: false })} aria-label={`Editar ${i.nome}`} title="Editar"><Pencil size={16} /></button>
                <button className="cp-ed cp-tirar" disabled={!online} onClick={() => tirar(i)} aria-label={`Tirar ${i.nome} da lista`} title="Tirar da lista"><Trash2 size={16} /></button>
              </div>)}
          </section>) })}
        {(noCarrinho.length > 0 || desfazer.length > 0) && <div className="cp-fim">
          {desfazer.length > 0 && <div className="cp-desfazer" role="status"><span>{desfazer.length === 1 ? `${desfazer[0].nome}: fora da lista` : `${desfazer.length} itens fora da lista`}</span>
            <button disabled={!online} onClick={desfazerTirar}><RotateCcw size={15} />Desfazer</button></div>}
          {noCarrinho.length > 0 && <button className="cp-terminei" disabled={!online} onClick={() => p.abrir(<DialogoGuardar itens={noCarrinho} hoje={p.hoje} avisar={p.avisar} fechar={p.fechar} />)}>
            <CheckCheck size={20} />Terminei: guardar no estoque<small>{noCarrinho.length} {noCarrinho.length === 1 ? 'item' : 'itens'}</small></button>}</div>}
      </div>
      <aside className="cp-lado">
        <div className="cp-sug"><h4><Archive size={14} />Acabando em casa</h4>
          {acabandoCasa.length ? acabandoCasa.slice(0, 10).map(e => chip(e.nome, () => estadoEstoque(e.id, 'acabando').then(r => r.erro ? p.avisar(r.erro) : router.refresh()), e.quantidade === 0 ? 'acabou' : 'venceu'))
            : <p>Nada zerado no estoque.</p>}</div>
        <div className="cp-sug"><h4><CookingPot size={14} />Para as receitas da semana</h4>
          {sug?.semana.length ? sug.semana.map(x => chip(x.nome, () => por(x.nome, `receita: ${x.receita}`), x.receita))
            : <p>{sug ? 'As receitas planejadas já têm tudo.' : 'Planeje receitas na semana e o que falta aparece aqui.'}</p>}</div>
        <div className="cp-sug"><h4><RotateCcw size={14} />Sempre compra</h4>
          {sug?.sempre.length ? sug.sempre.map(n => chip(n, () => por(n)))
            : <p>Aparece depois de ler algumas notas fiscais.</p>}</div>
      </aside>
    </div>
  )
}

const VISUAL_CORREDOR: [RegExp, LucideIcon, string][] = [
  [/horti|fruta|verdura|feira/i, Carrot, '#34d27f'], [/padaria|pão/i, Croissant, '#ffb51f'], [/açougue|carne|peixe/i, Beef, '#ff6d4d'],
  [/frio|latic|leite/i, Milk, '#5b8cff'], [/bebida/i, CupSoda, '#d38bff'], [/congel/i, Snowflake, '#7cc7ff'], [/limpeza/i, SprayCan, '#2dd2bf'],
  [/higiene|banho/i, Bath, '#ff8fc7'], [/mercearia/i, Package, '#ff9f1c'],
]
function corredorVisual(c: string): [LucideIcon, string] {
  const v = VISUAL_CORREDOR.find(([r]) => r.test(c)); return v ? [v[1], v[2]] : [Package, '#a5a5ab']
}

/** Edita o item na própria linha da lista: nome, quantidade com − e +, corredor. Enter salva, Esc cancela. */
function EditorItem({ item, focoQtd, corredores, online, salvar, fechar }: { item: ItemMercado; focoQtd: boolean; corredores: string[]; online: boolean; salvar: (m: { nome: string; quantidade: string | null; corredor: string }) => void; fechar: () => void }) {
  const [nome, setNome] = useState(item.nome), [qtd, setQtd] = useState(item.quantidade ?? ''), [corredor, setCorredor] = useState(item.corredor)
  const menos = passoQtd(qtd, -1), mais = passoQtd(qtd, 1)
  return (
    <form className="cp-editor" onKeyDown={e => e.key === 'Escape' && fechar()} onSubmit={e => { e.preventDefault(); if (nome.trim()) salvar({ nome: nome.trim(), quantidade: qtd.trim() || null, corredor }) }}>
      <input className="cp-e-nome" autoFocus={!focoQtd} value={nome} maxLength={120} onChange={e => setNome(e.target.value)} aria-label="Nome do item" enterKeyHint="done" />
      <div className="cp-e-qtd">
        <button type="button" disabled={menos == null} onClick={() => setQtd(menos!)} aria-label="Diminuir"><Minus size={18} /></button>
        <input autoFocus={focoQtd} value={qtd} maxLength={40} onChange={e => setQtd(e.target.value)} placeholder="Quantidade" aria-label="Quantidade" enterKeyHint="done" />
        <button type="button" disabled={mais == null} onClick={() => setQtd(mais!)} aria-label="Aumentar"><Plus size={18} /></button>
      </div>
      <select value={corredor} onChange={e => setCorredor(e.target.value)} aria-label="Corredor">{corredores.map(c => <option key={c}>{c}</option>)}</select>
      <div className="cp-e-fim"><button type="button" className="botao secundario" onClick={fechar}>Cancelar</button><button className="botao" disabled={!online || !nome.trim()}>Salvar</button></div>
    </form>
  )
}

function DialogoCorredores({ corredores, avisar, fechar }: { corredores: string[]; avisar: (t: string) => void; fechar: () => void }) {
  const [texto, setTexto] = useState(corredores.join('\n'))
  const [ocupado, iniciar] = useTransition()
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); iniciar(async () => { const r = await salvarCorredores(texto.split('\n')); if (r.erro) return avisar(r.erro); avisar('Corredores salvos'); fechar() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Corredores, na ordem do seu mercado</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <textarea className="area-texto" rows={11} value={texto} onChange={e => setTexto(e.target.value)} />
      <p className="dica">Um por linha. A lista segue esta ordem.</p>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado}>Salvar</button></div>
    </form>
  )
}

/** "2 L" → 2 e "l"; "1 maço" → 1 e "maço"; vazio → 1 un. */
function lerQtd(t: string | null): [number, string] {
  const m = (t ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/)
  return m ? [Number(m[1].replace(',', '.')), (m[2] || 'un').toLowerCase()] : [1, 'un']
}

function DialogoGuardar({ itens, hoje, avisar, fechar }: { itens: ItemMercado[]; hoje: string; avisar: (t: string) => void; fechar: () => void }) {
  const [linhas, setLinhas] = useState<Guardar[]>(() => itens.map(i => {
    const [quantidade, unidade] = lerQtd(i.quantidade)
    const tipo: TipoEstoque = i.corredor === 'Limpeza' ? 'limpeza' : i.corredor === 'Higiene' ? 'higiene' : tipoSugerido(i.nome)
    const lugar: Lugar = tipo === 'comida' ? lugarSugerido(i.nome) : 'armario'
    return { id: i.id, nome: i.nome, quantidade, unidade, lugar, tipo, validade: tipo === 'comida' ? validadeSugerida(i.nome, lugar, hoje) : null }
  }))
  const [ocupado, iniciar] = useTransition()
  const mudar = (k: number, m: Partial<Guardar>) => setLinhas(l => l.map((x, i) => i !== k ? x : { ...x, ...m,
    ...(m.lugar || m.tipo ? { validade: (m.lugar ?? x.lugar) === 'fora' || (m.tipo ?? x.tipo) !== 'comida' ? null : validadeSugerida(x.nome, (m.lugar ?? x.lugar) as Lugar, hoje) } : {}) }))
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); iniciar(async () => { const r = await guardarCompras(linhas); if (r.erro) return avisar(r.erro); avisar(`${linhas.filter(l => l.lugar !== 'fora').length} itens no estoque`); fechar() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Guardar as compras</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <p className="dica">O que você marcou entra no estoque e sai da lista. A validade vem sugerida: confira na embalagem.</p>
      <div className="guardar">{linhas.map((l, k) => (
        <div key={l.id} className="g-item">
          <b>{l.nome}</b>
          <span className="g-qtd"><input type="number" min={0} step="any" value={l.quantidade} onChange={e => mudar(k, { quantidade: Number(e.target.value) })} aria-label="Quantidade" />
            <input value={l.unidade} onChange={e => mudar(k, { unidade: e.target.value })} aria-label="Unidade" /></span>
          <span className="segmentos mini">{(['comida', 'limpeza', 'higiene', 'casa'] as const).map(t => (
            <button type="button" key={t} aria-pressed={l.tipo === t} onClick={() => mudar(k, { tipo: t, ...(t !== 'comida' && l.lugar !== 'fora' ? { lugar: 'armario' } : {}) })}>{TIPOS_ESTOQUE[t]}</button>))}</span>
          <span className="segmentos mini">{(l.tipo === 'comida' ? ['geladeira', 'congelador', 'armario', 'fora'] as const : ['armario', 'fora'] as const).map(g => (
            <button type="button" key={g} aria-pressed={l.lugar === g} onClick={() => mudar(k, { lugar: g })}>{g === 'fora' ? 'Não guardar' : l.tipo === 'comida' ? LUGARES[g] : 'Guardar'}</button>))}</span>
          {l.lugar !== 'fora' && l.tipo === 'comida' && <span className="en-val"><label className="val-in">Vence<input type="date" value={l.validade ?? ''} onChange={e => mudar(k, { validade: e.target.value || null })} /></label>
            {VALIDADE_RAPIDA.map(([r, n]) => <button type="button" key={r} className="en-mais" onClick={() => mudar(k, { validade: somarValidade(l.validade, hoje, n) })}>{r}</button>)}</span>}
        </div>))}</div>
      <div className="dlg-rodape"><button type="button" className="botao secundario" onClick={fechar}>Depois</button><button className="botao" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button></div>
    </form>
  )
}

// ---------- Estoque: cartões com +/− no próprio cartão, filtro por lugar e o que vence primeiro ----------
type Filtro = 'tudo' | Lugar | 'casa'
const ICONE_LUGAR: Record<Filtro, LucideIcon> = { tudo: ListChecks, geladeira: Refrigerator, congelador: Snowflake, armario: Archive, casa: SprayCan }
const NOME_FILTRO: Record<Filtro, string> = { tudo: 'Tudo', geladeira: 'Geladeira', congelador: 'Congelador', armario: 'Armário', casa: 'Limpeza e casa' }

function Estoque(p: Ctx) {
  const { hoje, avisar, abrir, fechar } = p
  const [filtro, setFiltro] = useState<Filtro>(() => typeof location !== 'undefined' && new URLSearchParams(location.search).get('tipo') === 'casa' ? 'casa' : 'tudo')
  const [busca, setBusca] = useState('')
  const [local, setLocal] = useState<Record<string, Partial<ItemEstoque>>>({})
  const [, iniciar] = useTransition()
  useEffect(() => setLocal({}), [p.estoque])
  const todos = p.estoque.map(e => ({ ...e, ...local[e.id] }))
  const dias = (e: ItemEstoque) => e.validade ? diasEntre(hoje, e.validade) : 999
  const noFiltro = (e: ItemEstoque) => filtro === 'tudo' ? true : filtro === 'casa' ? e.tipo !== 'comida' : e.tipo === 'comida' && e.lugar === filtro
  const achou = (e: ItemEstoque) => !busca.trim() || normalizar(e.nome).includes(normalizar(busca))
  const lista = todos.filter(e => noFiltro(e) && achou(e)).sort((a, b) => Number(a.estado === 'acabou') - Number(b.estado === 'acabou') || dias(a) - dias(b) || a.nome.localeCompare(b.nome))
  const conta = (f: Filtro) => todos.filter(e => f === 'tudo' ? true : f === 'casa' ? e.tipo !== 'comida' : e.tipo === 'comida' && e.lugar === f).length
  const vencendo = todos.filter(e => e.tipo === 'comida' && e.quantidade > 0 && dias(e) <= 3).sort((a, b) => dias(a) - dias(b))
  const rodar = (id: string, m: Partial<ItemEstoque>, f: () => Promise<{ erro?: string }>, msg?: string) => {
    setLocal(l => ({ ...l, [id]: { ...l[id], ...m } }))
    iniciar(async () => { const r = await f(); if (r.erro) { setLocal(l => { const n = { ...l }; delete n[id]; return n }); avisar(r.erro) } else if (msg) avisar(msg) })
  }
  const passo = (e: ItemEstoque) => /^(g|ml)$/.test(e.unidade) ? 100 : 1
  const mudarQtd = (e: ItemEstoque, d: number) => { const q = Math.max(0, e.quantidade + d); rodar(e.id, { quantidade: q }, () => salvarEstoque({ ...e, quantidade: q })) }
  const naLista = (e: ItemEstoque) => e.estado === 'ok'
    ? rodar(e.id, { estado: 'acabando' }, () => estadoEstoque(e.id, 'acabando'), `${e.nome} foi para a lista de compras`)
    : rodar(e.id, { estado: 'ok' }, () => estadoEstoque(e.id, 'ok'), `${e.nome}: tem em casa`)
  const editar = (e: ItemEstoque) => abrir(<DialogoEstoque item={e} hoje={hoje} avisar={avisar} fechar={fechar} />)
  const novo = () => abrir(<DialogoEstoque hoje={hoje} tipo={filtro === 'casa' ? 'limpeza' : 'comida'} lugar={filtro === 'geladeira' || filtro === 'congelador' || filtro === 'armario' ? filtro : undefined} avisar={avisar} fechar={fechar} />)
  const trocar = (f: Filtro) => { setFiltro(f); history.replaceState(null, '', f === 'casa' ? '/compras?aba=estoque&tipo=casa' : '/compras?aba=estoque') }
  const comum = { hoje, avisar, fechar }
  const listaCompras = todos.filter(e => e.estado !== 'ok')
  const daPra = p.sugestoes?.daPra ?? []
  const nomes = (l: string[]) => l.slice(0, 4).join(', ') + (l.length > 4 ? '…' : '')
  const adiar = (e: ItemEstoque) => { if (!e.validade) return; const v = somarValidade(e.validade, hoje, 3); rodar(e.id, { validade: v }, () => salvarEstoque({ ...e, validade: v }), `${e.nome}: vence ${dm(v)}`) }

  return (<>
    <div className="cp-alertas">
      <button className="cp-al" style={{ background: 'var(--eu)' }} onClick={() => vencendo[0] && editar(vencendo[0])} disabled={!vencendo.length}>
        <small>Vence em 3 dias</small><b>{vencendo.length}</b><p>{vencendo.length ? nomes(vencendo.map(e => e.nome)) : 'Nada vencendo'}</p></button>
      <Link className="cp-al" style={{ background: 'var(--casa)' }} href="/compras">
        <small>Acabando</small><b>{listaCompras.length}</b><p>{listaCompras.length ? `${nomes(listaCompras.map(e => e.nome))} · na lista` : 'Nada acabando'}</p></Link>
      <Link className="cp-al" style={{ background: 'var(--dinheiro)' }} href="/receitas?dapra=1">
        <small>Dá para fazer</small><b>{daPra.length}</b><p>{daPra.length ? nomes(daPra) : 'Ver o que chega perto'}</p></Link>
    </div>
    <div className="es-filtros">
      {(['tudo', 'geladeira', 'congelador', 'armario', 'casa'] as Filtro[]).map(f => { const I = ICONE_LUGAR[f]; return (
        <button key={f} aria-pressed={filtro === f} onClick={() => trocar(f)}><I size={17} />{NOME_FILTRO[f]}<small>{conta(f)}</small></button>) })}
    </div>
    <div className="es-ferramentas">
      <label className="es-busca"><Search size={16} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Procurar no estoque" /></label>
      <button onClick={() => abrir(<DialogoNota {...comum} />)}><ScanLine size={15} />Ler nota fiscal</button>
      <button onClick={() => abrir(<DialogoPrateleira {...comum} />)}><Camera size={15} />Foto da prateleira</button>
      <button onClick={() => abrir(<DialogoInventario {...comum} jaTem={p.estoque.map(e => e.nome)} />)}><ListChecks size={15} />Modo inventário</button>
    </div>
    <div className="cp-potes">
      {lista.map(e => { const d = dias(e); const cor = e.tipo !== 'comida' || !e.validade ? null : d < 0 ? 'var(--eu)' : d <= 3 ? 'var(--eu)' : d <= 7 ? 'var(--casa)' : null; return (
        <div key={e.id} className={`cp-pote ${e.estado}${e.quantidade === 0 ? ' zero' : ''}`}>
          <button className="cp-pote-topo" onClick={() => editar(e)}>
            <span className="cp-em" aria-hidden>{emojiDe(e)}</span>
            {cor && <span className="cp-val" style={{ background: cor }}>{d < 0 ? 'venceu' : d === 0 ? 'hoje' : `${d}d`}</span>}
            <b>{e.nome}</b>
            <span className="cp-q">{fmtQtd(e.quantidade)} {e.unidade}{e.tipo === 'comida' && e.validade ? ` · ${d < 0 ? `venceu ${dm(e.validade)}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : d <= 30 ? `vence em ${d} dias` : `vence ${dm(e.validade)}`}` : ` · ${e.tipo === 'comida' ? LUGARES[e.lugar] : TIPOS_ESTOQUE[e.tipo]}`}</span>
          </button>
          <div className="cp-mm">
            <button onClick={() => mudarQtd(e, -passo(e))} aria-label={`Menos ${e.nome}`} disabled={e.quantidade === 0}><Minus size={15} /></button>
            <button onClick={() => mudarQtd(e, passo(e))} aria-label={`Mais ${e.nome}`}><Plus size={15} /></button>
            {e.tipo === 'comida' && e.validade && <button onClick={() => adiar(e)} title="Mais 3 dias de validade">+3d</button>}
            <button className={`cp-cart${e.estado !== 'ok' ? ' on' : ''}`} onClick={() => naLista(e)} title={e.estado !== 'ok' ? 'Está na lista de compras (toque para tirar)' : 'Acabando: pôr na lista'} aria-label={e.estado !== 'ok' ? `Tirar ${e.nome} da lista` : `${e.nome} acabando`}><ShoppingCart size={15} /></button>
          </div>
        </div>) })}
      <button className="cp-pote cp-novo" onClick={novo}><Plus size={22} /><b>Adicionar</b><small>{filtro === 'tudo' || filtro === 'casa' ? 'ao estoque' : `na ${NOME_FILTRO[filtro].toLowerCase()}`}</small></button>
    </div>
    {!lista.length && busca && <p className="dica" style={{ marginTop: 12 }}>Nada com “{busca}”.</p>}
  </>)
}

const EMOJIS: [RegExp, string][] = [
  [/iogurte/, '🥛'], [/leite/, '🥛'], [/frango|peito/, '🍗'], [/carne|bife|patinho|alcatra|picanha|acém|moída/, '🥩'], [/peixe|salmão|tilápia|atum|sardinha/, '🐟'],
  [/camarão/, '🦐'], [/ovo/, '🥚'], [/queijo|parmesão|mussarela|muçarela/, '🧀'], [/manteiga|margarina/, '🧈'], [/presunto|bacon|linguiça|salsicha/, '🥓'],
  [/pão|torrada/, '🍞'], [/arroz/, '🍚'], [/macarrão|massa|espaguete|penne/, '🍝'], [/feijão|lentilha|grão/, '🫘'], [/tomate/, '🍅'], [/cenoura/, '🥕'],
  [/batata/, '🥔'], [/cebola/, '🧅'], [/alho/, '🧄'], [/alface|espinafre|couve|rúcula|salsinha|cebolinha|manjericão|folha/, '🥬'], [/brócolis/, '🥦'],
  [/cogumelo|champignon|shimeji/, '🍄'], [/milho/, '🌽'], [/pimentão|pimenta/, '🫑'], [/pepino|abobrinha/, '🥒'], [/abacate/, '🥑'], [/limão/, '🍋'],
  [/banana/, '🍌'], [/maçã/, '🍎'], [/laranja|tangerina/, '🍊'], [/uva/, '🍇'], [/morango/, '🍓'], [/abacaxi/, '🍍'], [/melancia|melão/, '🍉'], [/manga/, '🥭'],
  [/café/, '☕'], [/chá/, '🍵'], [/açúcar|sal\b/, '🧂'], [/azeite|óleo|vinagre/, '🫒'], [/farinha|aveia|trigo/, '🌾'], [/chocolate|cacau/, '🍫'],
  [/biscoito|bolacha|cookie/, '🍪'], [/mel\b/, '🍯'], [/suco/, '🧃'], [/refrigerante|água com gás/, '🥤'], [/água/, '💧'], [/cerveja/, '🍺'], [/vinho/, '🍷'],
  [/sorvete/, '🍨'], [/pizza/, '🍕'], [/caldo|sopa/, '🍲'], [/molho|extrato|ketchup|maionese|mostarda/, '🥫'],
]
function emojiDe(e: ItemEstoque) {
  if (e.tipo === 'limpeza') return /papel|toalha/i.test(e.nome) ? '🧻' : /esponja/i.test(e.nome) ? '🧽' : '🧴'
  if (e.tipo === 'higiene') return /papel/i.test(e.nome) ? '🧻' : /escova|pasta|dente/i.test(e.nome) ? '🪥' : /sabonete/i.test(e.nome) ? '🧼' : '🧴'
  if (e.tipo === 'casa') return /lâmpada/i.test(e.nome) ? '💡' : /pilha/i.test(e.nome) ? '🔋' : '📦'
  const n = e.nome.toLowerCase()
  return EMOJIS.find(([r]) => r.test(n))?.[1] ?? (e.lugar === 'congelador' ? '🧊' : e.lugar === 'geladeira' ? '🥡' : '🫙')
}

function DialogoEstoque({ item, hoje, avisar, fechar, tipo: tipoInicial = 'comida', lugar: lugarInicial }: { item?: ItemEstoque; hoje: string; avisar: (t: string) => void; fechar: () => void; tipo?: TipoEstoque; lugar?: Lugar }) {
  const [f, setF] = useState({ nome: item?.nome ?? '', quantidade: String(item?.quantidade ?? 1), unidade: item?.unidade ?? 'un', lugar: item?.lugar ?? lugarInicial ?? 'armario' as Lugar, validade: item?.validade ?? '', tipo: item?.tipo ?? tipoInicial })
  const [tocouTipo, setTocouTipo] = useState(Boolean(item))
  const [tocouValidade, setTocou] = useState(Boolean(item))
  const [ocupado, iniciar] = useTransition()
  const sugerida = useMemo(() => f.nome.trim() && f.tipo === 'comida' ? validadeSugerida(f.nome, f.lugar, hoje) : null, [f.nome, f.lugar, f.tipo, hoje])
  const validade = tocouValidade ? f.validade : sugerida ?? ''
  const rodar = (acao: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await acao(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const linha = (rot: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rot}</span><span className="val">{filho}</span></label>
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}
      onSubmit={e => { e.preventDefault(); rodar(() => salvarEstoque({ id: item?.id, nome: f.nome, quantidade: Number(f.quantidade.replace(',', '.')), unidade: f.unidade, lugar: f.tipo === 'comida' ? f.lugar : 'armario', tipo: f.tipo, validade: f.tipo === 'comida' ? validade || null : null }), item ? 'Item salvo' : `${f.nome} no estoque`) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{item ? 'Item do estoque' : 'Novo no estoque'}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" autoFocus={!item} placeholder="Ex.: arroz" value={f.nome} onChange={e => setF({ ...f, nome: e.target.value, lugar: item || lugarInicial ? f.lugar : lugarSugerido(e.target.value), tipo: tocouTipo ? f.tipo : tipoSugerido(e.target.value) })} aria-label="Nome" />
      <div className="campos">
        {linha('Quantidade', <span className="g-qtd"><input inputMode="decimal" value={f.quantidade} onChange={e => setF({ ...f, quantidade: e.target.value })} /><input value={f.unidade} onChange={e => setF({ ...f, unidade: e.target.value })} aria-label="Unidade" placeholder="un, g, kg, L" /></span>)}
        {linha('Tipo', <span className="segmentos mini">{(Object.keys(TIPOS_ESTOQUE) as TipoEstoque[]).map(t => <button type="button" key={t} aria-pressed={f.tipo === t} onClick={() => { setTocouTipo(true); setF({ ...f, tipo: t }) }}>{TIPOS_ESTOQUE[t]}</button>)}</span>)}
        {f.tipo === 'comida' && linha('Lugar', <span className="segmentos mini">{(Object.keys(LUGARES) as Lugar[]).map(l => <button type="button" key={l} aria-pressed={f.lugar === l} onClick={() => setF({ ...f, lugar: l })}>{LUGARES[l]}</button>)}</span>)}
        {f.tipo === 'comida' && linha('Validade', <span className="quando"><input type="date" value={validade} onChange={e => { setTocou(true); setF({ ...f, validade: e.target.value }) }} />{!tocouValidade && sugerida && <span className="dica">sugerida</span>}</span>)}
      </div>
      {f.tipo === 'comida' && f.nome.trim() && <div className="dlg-ia"><EstimarValidade nome={f.nome} lugar={f.lugar} hoje={hoje} aoEstimar={d => { setTocou(true); setF(x => ({ ...x, validade: d })) }} /></div>}
      {item && <HistoricoPreco nome={item.nome} />}
      <div className="dlg-rodape">
        {item && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarEstoque(item.id), 'Item apagado')}><Trash2 size={17} />Apagar</button>}
        <button className="botao" disabled={ocupado}>{item ? 'Salvar' : 'Guardar'}</button></div>
    </form>
  )
}
