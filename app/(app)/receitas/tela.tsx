'use client'
// Receitas (direção B · Bloco): caderno em livro aberto, receita com banda colorida, modo cozinha âmbar; Semana em lousa (./semana).
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  ArrowLeft, Bookmark, BookOpen, Shuffle, ClipboardPaste, CalendarPlus, Camera, Check, ChefHat, ChevronLeft, ChevronRight, Clock, ExternalLink, FileText, Heart, Link2, ListPlus, Minus, Pencil,
  Hand, Plus, ShoppingBasket, Star, Sun, Timer, Trash2, X,
} from 'lucide-react'
import { diasEntre, normalizar, type Lugar } from '@/lib/casa'
import { baixa, casar, daPraFazer, tresCartas, type ClimaCartas, diasDoLote, escalar, fmtPorcoes, fmtQtd, type Ing, type LinhaBaixa, type Passo } from '@/lib/receitas'
import type { Rascunho } from '@/lib/receitas-ia'
import { useItens } from '../itens'
import { BotaoNovo, Topo } from '../topo'
import { apagarReceita, cozinhei, faltantesParaLista, importarReceita, marcarReceita, salvarReceita, type DadosReceita } from './acoes'
import { DialogoRefeicao, Semana } from './semana'
import { DialogoAdaptar, colarImagem } from './adaptar'
import './receitas.css'
import { FerramentasCozinha } from './ideias'
import { falar, useMaosLivres, type Comando } from './maos-livres'
import { PaginaReceita } from './receita'
import { DialogoLista } from './lista'
import { BarraSalvos, DialogoSalvos } from './salvos'

export type Receita = {
  id: string; nome: string; tempo: number | null; porcoes: number; dificuldade: string | null; nota: number | null; observacoes: string | null; colecao: string | null
  favorita: boolean; testar: boolean; ingredientes: Ing[]; passos: Passo[]; fonte_url: string | null; origem: string; rascunho: boolean; cor: string | null; atualizado_em: string; tem_foto: boolean; original_id?: string | null
}
export type Refeicao = { id: string; data: string; tipo: string; nome_extra: string | null; hora_extra: string | null; espaco: string; receita_id: string | null; texto: string | null; comeu: boolean; preparo_id: string | null }
export type Est = { id: string; nome: string; quantidade: number; unidade: string; validade: string | null; estado: string }
export type DadosReceitas = {
  hoje: string; inicio: string; abaInicial: 'caderno' | 'semana'; abrir: string | null; daPra: boolean
  receitas: Receita[]; estoque: Est[]; refeicoes: Refeicao[]; preparos: { receita_id: string | null; data: string }[]; horarios: Record<string, string>
  livre?: { min: number; antes: string | null } | null; clima?: ClimaCartas | null
}
export type Ctx = DadosReceitas & { avisar: (t: string) => void; abrirDlg: (n: React.ReactNode) => void; fechar: () => void; verReceita: (id: string | null) => void }

export const corDa = (r: { id: string; cor: string | null }) => r.cor ?? `var(--c${1 + [...r.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 8})`
export const fotoDa = (r: Receita) => `/api/receita-foto/${r.id}?v=${encodeURIComponent(r.atualizado_em)}`
export const linhaIng = (i: Ing) => i.q == null ? i.nome : `${fmtQtd(i.q, i.un === 'un' ? '' : i.un)} ${i.nome}`
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const temEstoque = (estoque: Est[]) => estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')

export function TelaReceitas(p: DadosReceitas) {
  const { avisar } = useItens()
  const [aba, setAba] = useState(p.abaInicial)
  const [aberta, setAberta] = useState<string | null>(p.abrir)
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrirDlg = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => dlg.current?.showModal()) }, [])
  const fechar = () => dlg.current?.close()
  const endereco = (a: string, r: string | null) => history.replaceState(null, '', r ? `/receitas?r=${r}` : a === 'semana' ? `/receitas?aba=semana&s=${p.inicio}` : '/receitas')
  const verReceita = (id: string | null) => { setAberta(id); endereco(aba, id); scrollTo(0, 0) }
  const trocar = (a: 'caderno' | 'semana') => { setAba(a); setAberta(null); endereco(a, null) }
  const ctx: Ctx = { ...p, avisar, abrirDlg, fechar, verReceita }
  const receita = p.receitas.find(r => r.id === aberta)

  return (
    <main className="receitas" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
      {receita ? <PaginaReceita r={receita} {...ctx} /> : <>
        <Topo icone={ChefHat} titulo="Receitas"
          acoes={<BotaoNovo nome="Receita" onClick={() => abrirDlg(<DialogoImportar {...ctx} />)} />}
          aba={aba} mudar={trocar} abas={[{ id: 'caderno', nome: 'Caderno', n: p.receitas.length }, { id: 'semana', nome: 'Cardápio da semana' }]} />
        {aba === 'caderno' ? <Caderno {...ctx} /> : <Semana {...ctx} />}
      </>}
      <dialog className="criar item-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}

// ---------- Caderno: livro aberto ----------
type Filtro = 'todas' | 'favoritas' | 'testar' | 'feitas' | 'rascunhos'
function Caderno(p: Ctx) {
  const { receitas, estoque, preparos, hoje } = p
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>(receitas.some(r => r.rascunho) ? 'rascunhos' : 'todas')
  const ultima = useMemo(() => { const m = new Map<string, string>(); for (const x of preparos) if (x.receita_id && !m.has(x.receita_id)) m.set(x.receita_id, x.data); return m }, [preparos])
  const lista = receitas.filter(r => normalizar(`${r.nome} ${r.colecao ?? ''}`).includes(normalizar(busca)) && (
    filtro === 'favoritas' ? r.favorita : filtro === 'testar' ? r.testar : filtro === 'feitas' ? ultima.has(r.id) : filtro === 'rascunhos' ? r.rascunho : true))
  if (filtro === 'feitas') lista.sort((a, b) => ultima.get(b.id)!.localeCompare(ultima.get(a.id)!))
  const grupos = filtro === 'feitas' ? [['Mais recentes primeiro', lista] as const]
    : [...new Set(lista.map(r => r.colecao ?? 'Sem coleção'))].sort((a, b) => a === 'Sem coleção' ? 1 : b === 'Sem coleção' ? -1 : a.localeCompare(b)).map(c => [c, lista.filter(r => (r.colecao ?? 'Sem coleção') === c)] as const)
  const tocar = (r: Receita) => r.rascunho ? p.abrirDlg(<EditorReceita {...p} inicial={r} />) : p.verReceita(r.id)
  const agora = daPraFazer(receitas.filter(r => !r.rascunho), estoque, hoje).filter(x => x.tem > 0).slice(0, 4)

  const daPra = agora.length > 0 && <section className="agora-sec"><h2 className="sub-t">Dá para fazer agora<small>com o que tem no estoque</small></h2><div className="agora-b">{agora.map(x => (
    <button key={x.receita.id} onClick={() => p.verReceita(x.receita.id)}>
      <span className="n titulo">{x.tem}<small>/{x.total}</small></span><b>{x.receita.nome}</b>
      {x.usa.length > 0 && <span className="usa">usa {x.usa.map(e => e.nome.toLowerCase()).join(', ')}</span>}
      <small>{x.falta.length ? `falta ${x.falta.slice(0, 3).map(i => i.nome.toLowerCase()).join(', ')}${x.falta.length > 3 ? '…' : ''}` : 'tem tudo'}</small></button>))}</div></section>

  const fichas = [...receitas.filter(r => r.favorita && !r.rascunho), ...receitas.filter(r => !r.favorita && !r.rascunho && ultima.has(r.id)).sort((a, b) => ultima.get(b.id)!.localeCompare(ultima.get(a.id)!))].slice(0, 7)
  const colecoes = [...new Set(receitas.map(r => r.colecao).filter(Boolean))] as string[]
  const [colecao, setColecao] = useState<string | null>(null)
  const naColecao = (r: Receita) => !colecao || r.colecao === colecao
  const faltam = (r: Receita) => { const tem = temEstoque(estoque); return r.ingredientes.filter(i => !casar(i.nome, tem)).length }
  const [, iniciar] = useTransition()
  const coracao = (r: Receita) => iniciar(async () => { const x = await marcarReceita(r.id, { favorita: !r.favorita }); if (x.erro) p.avisar(x.erro) })

  const rever = () => { setColecao(null); setBusca(''); setFiltro('rascunhos'); const r = receitas.find(x => x.rascunho); if (r) tocar(r) }
  if (!receitas.length) return <><BarraSalvos rever={rever} /><div className="planta-vazia"><BookOpen size={36} /><b>O caderno está vazio</b>
    <span className="dica">Cole um link (site, YouTube, Instagram), tire foto de um livro, ou escreva.</span>
    <button className="botao" onClick={() => p.abrirDlg(<DialogoImportar {...p} />)}>Primeira receita</button></div></>

  return (
    <>
      <BarraSalvos rever={rever} />
      {fichas.length > 0 && <div className="fichario" aria-label="Favoritas e feitas por último">
        <div className="fc-fichas">{fichas.map((r, k) => (
          <button key={r.id} className="fc-ficha" style={{ '--rc': corDa(r), '--k': k, '--n': fichas.length } as React.CSSProperties} onClick={() => p.verReceita(r.id)}>
            <span className="fc-aba">{r.colecao ?? (r.favorita ? 'favorita' : 'feita')}</span>
            <b>{r.nome}</b>
            <small>{[r.tempo && `${r.tempo} min`, `${r.porcoes} porções`].filter(Boolean).join(' · ')}</small>
            {r.favorita && <Heart className="fc-coracao" size={14} fill="currentColor" />}
          </button>))}</div>
        <div className="fc-caixa"><span className="fc-etiqueta titulo">Receitas</span></div>
      </div>}
      <TresCartas {...p} feitas={ultima} />
      {daPra}
      <FerramentasCozinha estoque={estoque} hoje={hoje} avisar={p.avisar} />
      <div className="rc-barra">
        <label className="rc-busca"><BookOpen size={16} /><input placeholder="Buscar receita ou coleção" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar receita" /></label>
        <div className="rc-chips">{([['todas', 'Todas'], ['favoritas', 'Favoritas'], ['testar', 'Quero testar'], ['feitas', 'Já fiz'], ...(receitas.some(r => r.rascunho) ? [['rascunhos', 'Para revisar']] : [])] as [Filtro, string][]).map(([f, n]) =>
          <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{n}</button>)}</div>
      </div>
      {colecoes.length > 1 && <div className="rc-chips rc-colecoes"><button aria-pressed={!colecao} onClick={() => setColecao(null)}>Todas as coleções</button>
        {colecoes.sort().map(c => <button key={c} aria-pressed={colecao === c} onClick={() => setColecao(colecao === c ? null : c)}>{c}</button>)}</div>}
      {grupos.map(([g, rs]) => { const vis = rs.filter(naColecao); return vis.length > 0 && (
        <section key={g} className="rc-grupo">
          <h2 className="sub-t">{g}<small>{vis.length}</small></h2>
          <div className="rc-grade">{vis.map(r => { const f = r.rascunho ? 0 : faltam(r); return (
            <article key={r.id} className={`rc-card${r.rascunho ? ' rascunho' : ''}`} style={{ '--rc': corDa(r) } as React.CSSProperties}>
              <button className="rc-foto" onClick={() => tocar(r)} aria-label={`Abrir ${r.nome}`}>
                {r.tem_foto ? <img src={fotoDa(r)} alt="" loading="lazy" /> : <span className="rc-sem-foto"><ChefHat size={30} /><span className="titulo">{r.nome.split(' ')[0]}</span></span>}
                {r.rascunho ? <em className="rc-selo revisar">Revisar</em> : r.testar ? <em className="rc-selo">Quero testar</em> : null}
              </button>
              <button className={`rc-coracao${r.favorita ? ' on' : ''}`} onClick={() => coracao(r)} aria-label={r.favorita ? 'Tirar das favoritas' : 'Favoritar'}><Heart size={16} fill={r.favorita ? 'currentColor' : 'none'} /></button>
              <button className="rc-txt" onClick={() => tocar(r)}>
                <b>{r.nome}</b>
                <span className="rc-meta">{r.tempo ? <span><Clock size={13} />{r.tempo} min</span> : null}{r.nota ? <span>{'★'.repeat(r.nota)}</span> : null}
                  {filtro === 'feitas' && ultima.get(r.id) ? <span>feita {dm(ultima.get(r.id)!)}</span> : null}</span>
                {!r.rascunho && r.ingredientes.length > 0 && <span className={`rc-tem${f === 0 ? ' tudo' : ''}`}>{f === 0 ? 'Tem tudo em casa' : `Faltam ${f} ingrediente${f > 1 ? 's' : ''}`}</span>}
              </button>
            </article>) })}</div>
        </section>) })}
      {!lista.filter(naColecao).length && <p className="livre">Nada com esse filtro.</p>}
    </>
  )
}

// ---------- Receita ----------
// ---------- Modo cozinha: tela acesa, um passo por vez, timer ----------
export function ModoCozinha({ r, fator, sair, fim }: { r: Receita; fator: number; sair: () => void; fim: () => void }) {
  const [k, setK] = useState(0)
  const [acesa, setAcesa] = useState<boolean | null>(null)
  const [timer, setTimer] = useState<{ fim: number; total: number } | null>(null)
  const [, tique] = useState(0)
  useEffect(() => {
    let trava: WakeLockSentinel | null = null, vivo = true
    const pedir = async () => { try { trava = await navigator.wakeLock.request('screen'); setAcesa(true) } catch { setAcesa(false) } }
    if ('wakeLock' in navigator) pedir(); else setAcesa(false)
    const voltar = () => { if (vivo && document.visibilityState === 'visible') pedir() }
    document.addEventListener('visibilitychange', voltar)
    document.body.style.overflow = 'hidden'
    return () => { vivo = false; document.removeEventListener('visibilitychange', voltar); trava?.release().catch(() => null); document.body.style.overflow = '' }
  }, [])
  const resta = timer ? Math.max(0, Math.round((timer.fim - Date.now()) / 1000)) : 0
  useEffect(() => {
    if (!timer) return
    const t = setInterval(() => tique(x => x + 1), 500)
    return () => clearInterval(t)
  }, [timer])
  useEffect(() => {
    if (timer && resta === 0) {
      navigator.vibrate?.([300, 150, 300, 150, 300])
      try { const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + .8) } catch {}
    }
  }, [timer, resta])
  const passo = r.passos[k]
  const [livre, setLivre] = useState(false)
  const irPara = (n: number) => { if (n < 0 || n >= r.passos.length) return; setK(n); setTimer(null) }
  const agir = (c: Comando) => {
    if (c === 'proximo') { if (k === r.passos.length - 1) falar('Último passo. Quando terminar, toque em Cozinhei.'); else irPara(k + 1) }
    else if (c === 'voltar') irPara(k - 1)
    else if (c === 'timer' && passo.timer) setTimer({ fim: Date.now() + passo.timer * 60000, total: passo.timer })
    else if (c === 'parar') { setTimer(null); if ('speechSynthesis' in window) speechSynthesis.cancel() }
    else if (c === 'repetir') falar(passo.t)
  }
  const sensor = useMaosLivres(livre, agir)
  useEffect(() => { if (livre) falar(`Passo ${k + 1}. ${r.passos[k].t}`) }, [k, livre]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (livre && timer && resta === 0) falar('Tempo! O timer acabou.') }, [livre, timer, resta])
  useEffect(() => () => { if ('speechSynthesis' in window) speechSynthesis.cancel() }, [])
  const usados = r.ingredientes.filter(i => normalizar(passo.t).includes(normalizar(i.nome).split(' ')[0]))
  const ultimo = k === r.passos.length - 1
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="cozinha" role="dialog" aria-label="Modo cozinha">
      <header><span>{r.nome}</span>
        <span className="acesa">{acesa ? <><Sun />tela acesa</> : acesa === false ? 'a tela pode apagar: toque nela de vez em quando' : ''}</span>
        <button className={`livre${livre ? ' on' : ''}`} onClick={() => setLivre(!livre)} aria-pressed={livre} title="Mãos livres: acene para a câmera ou fale"><Hand size={20} /><span>Mãos livres</span></button>
        <button onClick={sair} aria-label="Sair do modo cozinha"><X size={22} /></button></header>
      {livre && <p className="livre-ajuda" role="status">
        {sensor.camera ? 'Acene na frente da câmera para o próximo passo' : sensor.camera === false ? 'Sem câmera' : 'Ligando a câmera…'}
        {' · '}{sensor.voz ? <>Fale “próximo”, “voltar”, “timer”, “parar” ou “repetir”{sensor.ouviu && <i> · ouvi “{sensor.ouviu}”</i>}</> : sensor.voz === false ? 'voz indisponível neste navegador' : ''}
      </p>}
      <div className="barra-passos">{r.passos.map((_, n) => <i key={n} className={n <= k ? 'on' : ''} />)}</div>
      <div className="passo-n titulo">{k + 1}<small>/{r.passos.length}</small></div>
      <p className="passo-t">{passo.t}</p>
      {usados.length > 0 && <div className="passo-ing">{usados.map((i, n) => <span key={n}>{linhaIng(escalar(i, fator))}</span>)}</div>}
      {r.passos[k + 1] && <p className="passo-prox"><small>Depois</small>{r.passos[k + 1].t}</p>}
      {passo.timer ? <button className={`timer${timer ? ' rodando' : ''}`} onClick={() => setTimer(timer ? null : { fim: Date.now() + passo.timer! * 60000, total: passo.timer! })}>
        <Timer /><b>{timer ? (resta ? mmss(resta) : 'Pronto!') : mmss(passo.timer * 60)}</b><small>{timer ? 'toque para parar' : 'toque para começar'}</small></button> : null}
      <footer>
        <button disabled={k === 0} onClick={() => irPara(k - 1)}><ChevronLeft size={20} />Anterior</button>
        {ultimo ? <button className="fim" onClick={fim}><Check size={20} />Cozinhei</button>
          : <button className="fim" onClick={() => irPara(k + 1)}>Próximo<ChevronRight size={20} /></button>}
      </footer>
    </div>
  )
}

// ---------- "O que eu faço hoje?": 3 cartas; arraste para a direita para abrir, para a esquerda para passar ----------
function TresCartas({ feitas, ...p }: Ctx & { feitas: Map<string, string> }) {
  const cartas = useMemo(() => tresCartas(p.receitas.filter(r => !r.rascunho), p.estoque, p.hoje, { livre: p.livre, clima: p.clima, feitas }), [p.receitas, p.estoque, p.hoje, p.livre, p.clima, feitas])
  const [k, setK] = useState(0)
  const [dx, setDx] = useState(0)
  const ini = useRef<number | null>(null)
  if (!cartas.length) return null
  const fim = k >= cartas.length
  const soltar = () => {
    if (ini.current == null) return; ini.current = null
    if (dx > 90) p.verReceita(cartas[k].receita.id); else if (dx < -90) setK(k + 1)
    setDx(0)
  }
  return (
    <section className="tres-sec" aria-label="O que eu faço hoje?">
      <h2 className="sub-t">O que eu faço hoje?<small>{p.livre ? `${p.livre.min >= 120 ? `${Math.floor(p.livre.min / 60)}h` : `${p.livre.min} min`} livres` : ''}{p.livre && p.clima ? ' · ' : ''}{p.clima ? `${p.clima.min}°–${p.clima.max}°${p.clima.chuva >= 50 ? `, ${p.clima.chuva}% de chuva` : ''}` : ''}</small></h2>
      <div className="tres">
        {fim ? <div className="tres-fim"><b>Essas eram as três.</b><button className="botao secundario" onClick={() => setK(0)}>Ver de novo</button></div>
          : cartas.map((c, n) => n < k ? null : (
            <div key={c.receita.id} className={`tres-c${n === k ? ' topo' : ''}`} style={{ '--rc': corDa(c.receita), '--n': n - k, ...(n === k && dx ? { transform: `translateX(${dx}px) rotate(${dx / 18}deg)`, transition: 'none' } : {}) } as React.CSSProperties}
              onPointerDown={n === k ? e => { if ((e.target as HTMLElement).closest('button')) return; ini.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) } : undefined}
              onPointerMove={n === k ? e => { if (ini.current != null) setDx(e.clientX - ini.current) } : undefined}
              onPointerUp={n === k ? soltar : undefined} onPointerCancel={() => { ini.current = null; setDx(0) }}>
              {c.receita.tem_foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={fotoDa(c.receita)} alt="" draggable={false} />}
              <span className={`tres-selo${dx > 40 && n === k ? ' on' : ''}`}>Essa!</span><span className={`tres-selo nao${dx < -40 && n === k ? ' on' : ''}`}>Outra</span>
              <div className="tres-txt"><small>{n + 1} de {cartas.length}</small><b className="titulo">{c.receita.nome}</b><span>{c.motivo}</span></div>
              {n === k && <div className="tres-bot">
                <button onClick={() => setK(k + 1)} aria-label="Passar"><X size={20} /></button>
                <button className="sim" onClick={() => p.verReceita(c.receita.id)}><ChefHat size={18} />Essa</button>
              </div>}
            </div>)).reverse()}
      </div>
    </section>
  )
}

// ---------- Cozinhei: baixa no estoque e lote ----------
type Linha = LinhaBaixa & { estado: 'manter' | 'acabando' | 'acabou' }
export function DialogoCozinhei({ r, porcoes: porcoesIni, estoque, refeicoes, hoje, avisar, fechar }: Ctx & { r: Receita; porcoes: number }) {
  const [porcoes, setPorcoes] = useState(porcoesIni)
  const calcular = (n: number): Linha[] => baixa(r.ingredientes, n / r.porcoes, temEstoque(estoque)).map(l => ({ ...l, estado: 'manter' }))
  const [linhas, setLinhas] = useState(() => calcular(porcoesIni))
  const [sobras, setSobras] = useState(0)
  const [tipo, setTipo] = useState('almoco')
  const [lugar, setLugar] = useState<Lugar>('geladeira')
  const [ocupado, iniciar] = useTransition()
  const ocupados = new Set(refeicoes.map(x => `${x.data}|${x.tipo}`))
  const dias = diasDoLote(hoje, sobras, tipo, ocupados)
  const mudar = (k: number, m: Partial<Linha>) => setLinhas(l => l.map((x, n) => n === k ? { ...x, ...m } : x))
  const enviar = () => iniciar(async () => {
    const x = await cozinhei({ receita_id: r.id, porcoes, sobras, tipo, dias, lugar,
      baixas: linhas.filter(l => l.item && l.marcado).map(l => ({ id: l.item!.id, fica: l.fica, estado: l.fica == null ? l.estado : 'manter' })) })
    if (x.erro) return avisar(x.erro)
    avisar(sobras ? `Anotado. ${sobras} ${sobras > 1 ? 'porções' : 'porção'} no cardápio${dias.length ? ` até ${dm(dias.at(-1)!)}` : ''}` : 'Anotado no histórico')
    fechar()
  })
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); enviar() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Cozinhei: {r.nome}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="porc-b"><span className="dica">Fiz</span><button type="button" onClick={() => { const n = Math.max(1, porcoes - 1); setPorcoes(n); setLinhas(calcular(n)) }} aria-label="Menos"><Minus size={16} /></button>
        <b>{porcoes}</b><button type="button" onClick={() => { const n = porcoes + 1; setPorcoes(n); setLinhas(calcular(n)) }} aria-label="Mais"><Plus size={16} /></button><span className="dica">porções</span></div>
      <h3 className="sub-d">O que sai do estoque</h3>
      <div className="baixa">{linhas.map((l, k) => l.item ? (
        <div key={k} className={`b-linha${l.marcado ? '' : ' fora'}`}>
          <label className="b-marca"><input type="checkbox" checked={l.marcado} onChange={e => mudar(k, { marcado: e.target.checked })} />
            <span><b>{l.item.nome}</b><small>usa {linhaIng(l.ing)}</small></span></label>
          {l.marcado && (l.fica != null
            ? <span className="b-fica">fica <input inputMode="decimal" value={String(l.fica).replace('.', ',')} onChange={e => mudar(k, { fica: Math.max(0, Number(e.target.value.replace(',', '.')) || 0) })} /> {l.item.unidade}</span>
            : <span className="segmentos mini">{(['manter', 'acabando', 'acabou'] as const).map(s => <button type="button" key={s} aria-pressed={l.estado === s} onClick={() => mudar(k, { estado: s })}>
              {{ manter: 'Ainda tem', acabando: 'Acabando', acabou: 'Acabou' }[s]}</button>)}</span>)}
        </div>) : <div key={k} className="b-linha fora"><span><b>{l.ing.nome}</b><small>não está no estoque</small></span></div>)}</div>
      <p className="dica">Zerou ou &quot;acabando&quot; manda para a lista do mercado.</p>
      <h3 className="sub-d">Sobrou? (lote)</h3>
      <div className="lote">
        <span className="porc-b"><button type="button" onClick={() => setSobras(Math.max(0, sobras - 1))} aria-label="Menos"><Minus size={16} /></button><b>{sobras}</b>
          <button type="button" onClick={() => setSobras(sobras + 1)} aria-label="Mais"><Plus size={16} /></button><span className="dica">porções guardadas</span></span>
        {sobras > 0 && <>
          <span className="segmentos mini">{[['almoco', 'Almoços'], ['jantar', 'Jantares']].map(([t, n]) => <button type="button" key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{n}</button>)}</span>
          <span className="segmentos mini">{(['geladeira', 'congelador'] as const).map(g => <button type="button" key={g} aria-pressed={lugar === g} onClick={() => setLugar(g)}>{g === 'geladeira' ? 'Geladeira' : 'Congelador'}</button>)}</span>
          <div className="lote-dias">{dias.map(d => <span key={d} className="chip">{dm(d)}</span>)}{dias.length < sobras && <span className="dica">sem mais espaços livres em 3 semanas</span>}</div>
        </>}
      </div>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado}>{ocupado ? 'Anotando…' : 'Anotar'}</button></div>
    </form>
  )
}

// ---------- Faltantes para a lista ----------
export function DialogoFaltantes({ nomes, avisar, fechar }: { nomes: string[]; avisar: (t: string) => void; fechar: () => void }) {
  const [marcados, setMarcados] = useState(() => new Set(nomes))
  const [ocupado, iniciar] = useTransition()
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); iniciar(async () => {
      const r = await faltantesParaLista([...marcados]); if (r.erro) return avisar(r.erro); avisar(`${marcados.size} itens na lista do mercado`); fechar() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Faltantes para a lista</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <p className="dica">Não estão no estoque. Desmarque o que você já tem (sal, água…).</p>
      <div className="baixa">{nomes.map(n => <label key={n} className="b-linha b-marca"><input type="checkbox" checked={marcados.has(n)}
        onChange={e => setMarcados(s => { const x = new Set(s); if (e.target.checked) x.add(n); else x.delete(n); return x })} /><b>{n}</b></label>)}</div>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado || !marcados.size}>Pôr na lista</button></div>
    </form>
  )
}

// ---------- Importar: link, foto, texto, manual ----------
async function comprimir(f: File, lado: number, q: number) {
  const img = await createImageBitmap(f)
  const k = Math.min(1, lado / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', q)
}
const paraGemini = (dataUrl: string) => ({ mime: 'image/jpeg', base64: dataUrl.split(',')[1] })

function DialogoImportar(p: Ctx) {
  const [modo, setModo] = useState<'link' | 'foto' | 'texto'>('link')
  const [url, setUrl] = useState(''), [texto, setTexto] = useState('')
  const [fotos, setFotos] = useState<string[]>([])
  const [planoB, setPlanoB] = useState<string | null>(null), [leuLegenda, setLeuLegenda] = useState(false)
  const [capa, setCapa] = useState<string | null>(null)
  const [achadas, setAchadas] = useState<Rascunho[]>([]), [vez, setVez] = useState(0) // um vídeo pode ter várias receitas: revisa uma por vez
  const [ocupado, iniciar] = useTransition()
  if (achadas.length) return <EditorReceita key={vez} {...p} rascunho={achadas[vez]}
    serie={achadas.length > 1 ? { vez, nomes: achadas.map(r => r.nome), proxima: () => vez + 1 < achadas.length ? setVez(vez + 1) : p.fechar() } : undefined} />
  const ler = () => iniciar(async () => {
    const r = await importarReceita(modo === 'link' && !planoB ? { url } : { url: planoB ?? undefined, texto: modo === 'texto' || planoB ? texto : undefined, imagens: fotos.map(paraGemini) })
    if ('erro' in r) return p.avisar(r.erro)
    if ('planoB' in r) { setPlanoB(r.fonte_url); setLeuLegenda(r.leuLegenda); setCapa(r.capa); setModo('texto'); return }
    setAchadas(r.rascunhos.map(x => x.foto || !capa ? x : { ...x, foto: capa }))
  })
  const escolher = async (lista: FileList | null) => setFotos([...fotos, ...await Promise.all([...lista ?? []].slice(0, 6 - fotos.length).map(f => comprimir(f, 1600, .8)))])
  const pode = planoB ? texto.trim() || fotos.length : modo === 'link' ? /^https?:\/\//.test(url.trim()) : modo === 'foto' ? fotos.length : texto.trim()
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); if (pode) ler() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Nova receita</span><button type="button" className="btn-icone" onClick={p.fechar} aria-label="Fechar"><X size={20} /></button></div>
      {!planoB && <div className="fontes">
        {([['link', Link2, 'Link', 'site, YouTube, Instagram'], ['foto', Camera, 'Foto', 'livro, caderno, prints'], ['texto', FileText, 'Texto', 'colar de qualquer lugar']] as const).map(([m, I, n, d]) =>
          <button type="button" key={m} aria-pressed={modo === m} onClick={() => setModo(m)}><I size={20} /><b>{n}</b><small>{d}</small></button>)}
        <button type="button" onClick={() => p.abrirDlg(<EditorReceita {...p} />)}><Pencil size={20} /><b>Escrever</b><small>do zero, sem IA</small></button>
        <button type="button" className="larga" onClick={() => p.abrirDlg(<DialogoLista {...p} />)}><ListPlus size={20} /><b>Lista de pratos</b><small>só os nomes: a IA classifica e preenche tudo, e você salva todos de uma vez</small></button>
        <button type="button" className="larga" onClick={() => p.abrirDlg(<DialogoSalvos {...p} />)}><Bookmark size={20} /><b>Salvos do Instagram</b><small>uma coleção inteira, pelo arquivo que o Instagram exporta</small></button>
      </div>}
      {planoB && <p className="aviso-b">{leuLegenda ? 'A legenda não traz a receita, e não consegui tirá-la do vídeo. Tire prints do vídeo, ou escreva o que ele ensina, e coloque aqui.' : 'O Instagram não deixou ler este post. No app do Instagram, toque em ··· e copie a legenda, ou tire prints da receita, e coloque aqui.'}{capa ? ' A capa do post já veio e vira a foto.' : ' Na revisão, "Colar print" põe a foto do prato.'}</p>}
      {modo === 'link' && !planoB && <input className="nl-grande" autoFocus inputMode="url" placeholder="Cole o link" value={url} onChange={e => setUrl(e.target.value)} aria-label="Link da receita" />}
      {(modo === 'texto' || planoB) && <textarea className="area-texto" rows={8} autoFocus value={texto} onChange={e => setTexto(e.target.value)} placeholder={planoB ? 'Cole a legenda do post' : 'Cole a receita'} />}
      {(modo === 'foto' || planoB) && <div className="fotos-imp">
        {fotos.map((f, k) => <span key={k} className="mini-foto"><img src={f} alt="" /><button type="button" onClick={() => setFotos(fotos.filter((_, n) => n !== k))} aria-label="Tirar foto"><X size={14} /></button></span>)}
        {fotos.length < 6 && <label className="add-foto"><Camera size={22} /><span>{fotos.length ? 'Mais' : planoB ? 'Prints' : 'Foto ou prints'}</span>
          <input type="file" accept="image/*" multiple hidden onChange={e => escolher(e.target.files)} /></label>}
      </div>}
      <p className="dica">Site com receita marcada é lido sem IA. O resto passa pelo Gemini, que só vê a receita. Você revisa antes de salvar.</p>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado || !pode}>{ocupado ? (modo === 'link' && /youtu|instagram\.com\/(.*\/)?reel/.test(url) ? 'Assistindo o vídeo…' : 'Lendo…') : 'Ler receita'}</button></div>
    </form>
  )
}

// ---------- Revisar / editar ----------
export type Copia = { de: Receita; ingredientes: Ing[]; passos: Passo[]; porcoes: number; nota?: string }
export function EditorReceita({ inicial, rascunho, copia, serie, ...p }: Ctx & { inicial?: Receita; rascunho?: Rascunho; copia?: Copia; serie?: { vez: number; nomes: string[]; proxima: () => void } }) {
  const { receitas, avisar, fechar, verReceita } = p
  // com vários para revisar, um puxa o outro
  const pos = inicial?.rascunho ? receitas.findIndex(r => r.id === inicial.id) : -1, outros = pos < 0 ? [] : [...receitas.slice(pos + 1), ...receitas.slice(0, pos)].filter(r => r.rascunho)
  const proximo = () => { document.querySelector('.receitas > dialog')?.scrollTo(0, 0); p.abrirDlg(<EditorReceita key={outros[0].id} {...p} receitas={receitas.filter(r => r.id !== inicial!.id || !salvo.current)} inicial={outros[0]} />) }, salvo = useRef(false)
  const conferir = inicial?.rascunho && inicial.observacoes?.startsWith('Conferir: ') ? inicial.observacoes : null // dúvidas da IA: valem só até a revisão
  const base = inicial ?? rascunho ?? (copia && { ...copia.de, nome: `${copia.de.nome} (minha versão)`, ingredientes: copia.ingredientes, passos: copia.passos, porcoes: copia.porcoes })
  const [f, setF] = useState<DadosReceita>({
    id: inicial?.id, nome: base?.nome ?? '', tempo: base?.tempo ?? null, porcoes: base?.porcoes ?? 2, dificuldade: base?.dificuldade ?? null, colecao: inicial?.colecao ?? copia?.de.colecao ?? null,
    ingredientes: (base?.ingredientes ?? []).map(linhaIng).join('\n'), passos: (base?.passos ?? []).map(s => s.t).join('\n'),
    fonte_url: base?.fonte_url ?? null, origem: base?.origem ?? 'manual', observacoes: conferir ? null : inicial?.observacoes ?? copia?.nota ?? null, foto: rascunho?.foto ?? undefined, original_id: copia?.de.id ?? null,
  })
  const [ocupado, iniciar] = useTransition()
  const set = <K extends keyof DadosReceita>(k: K, v: DadosReceita[K]) => setF(x => ({ ...x, [k]: v }))
  const colecoes = [...new Set(receitas.map(r => r.colecao).filter(Boolean))] as string[]
  const fotoAtual = f.foto !== undefined ? f.foto : inicial?.tem_foto ? fotoDa(inicial) : copia?.de.tem_foto ? fotoDa(copia.de) : null
  const salvar = () => iniciar(async () => {
    const r = await salvarReceita(f)
    if (r.erro) return avisar(r.erro)
    avisar(inicial && !inicial.rascunho ? 'Receita salva' : `${f.nome} no caderno`); if (serie) return serie.proxima(); if (outros.length) { salvo.current = true; return proximo() } fechar(); if (r.id) verReceita(r.id)
  })
  const apagar = () => iniciar(async () => { const r = await apagarReceita(inicial!.id); if (r.erro) return avisar(r.erro); avisar('Receita apagada'); if (outros.length) { salvo.current = true; return proximo() } fechar(); verReceita(null) })
  const campo = (rot: string, filho: React.ReactNode) => <label className="ed-campo">{rot}{filho}</label>
  return (
    <form className="item-form editor-r" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); salvar() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{copia ? 'Minha versão' : inicial && !inicial.rascunho ? 'Editar receita' : serie ? `Receita ${serie.vez + 1} de ${serie.nomes.length}` : 'Revisar antes de salvar'}</span><button type="button" className="btn-icone" onClick={() => { const faltam = serie ? serie.nomes.length - serie.vez : 0; if (!serie || confirm(`Sair sem salvar ${faltam > 1 ? `as ${faltam} receitas que faltam` : 'esta receita'}?`)) fechar() }} aria-label="Fechar"><X size={20} /></button></div>
      {serie && <div className="aviso-b"><b>Achei {serie.nomes.length} receitas.</b> Salve ou pule uma por vez.<ol className="rc-serie">{serie.nomes.map((n, k) => <li key={k} aria-current={k === serie.vez ? 'step' : undefined}>{n}</li>)}</ol></div>}
      {rascunho?.duvidas.length ? <div className="aviso-b"><b>Confira:</b><ul>{rascunho.duvidas.map((d, k) => <li key={k}>{d}</li>)}</ul></div> : null}
      {copia && <p className="aviso-b">Salva como receita nova, ligada a &quot;{copia.de.nome}&quot;. A original continua igual.</p>}
      {inicial?.rascunho && <p className="aviso-b">{outros.length > 0 && `Faltam ${outros.length + 1} para revisar. `}{inicial.ingredientes.length ? 'Confira e salve.' : 'O link não trouxe a receita: cole a legenda ou escreva abaixo.'}</p>}
      {conferir && <p className="aviso-b">{conferir}</p>}
      <input className="nl-grande" placeholder="Nome da receita" value={f.nome} onChange={e => set('nome', e.target.value)} aria-label="Nome" autoFocus={!base} />
      <div className="rev-linha">
        {campo('Minutos', <input type="number" min={1} value={f.tempo ?? ''} onChange={e => set('tempo', e.target.value ? Number(e.target.value) : null)} />)}
        {campo('Porções', <input type="number" min={1} value={f.porcoes} onChange={e => set('porcoes', Number(e.target.value))} />)}
        {campo('Dificuldade', <select value={f.dificuldade ?? ''} onChange={e => set('dificuldade', e.target.value || null)}><option value="">—</option><option>Fácil</option><option>Média</option><option>Difícil</option></select>)}
      </div>
      {campo('Coleção', <><input list="colecoes" value={f.colecao ?? ''} onChange={e => set('colecao', e.target.value)} placeholder="Ex.: Massas, Marmitas, Doces" /><datalist id="colecoes">{colecoes.map(c => <option key={c} value={c} />)}</datalist></>)}
      {campo('Ingredientes (um por linha, com quantidade)', <textarea className="area-texto" rows={8} value={f.ingredientes} onChange={e => set('ingredientes', e.target.value)} placeholder={'2 xícaras de farinha\n3 ovos\nsal a gosto'} />)}
      {campo('Modo de preparo (um passo por linha)', <textarea className="area-texto" rows={8} value={f.passos} onChange={e => set('passos', e.target.value)} placeholder={'Bata os ovos com o açúcar.\nAsse por 40 minutos.'} />)}
      <div className="foto-ed">
        {fotoAtual && <img src={fotoAtual} alt="" />}
        <label className="botao secundario"><Camera size={17} />{fotoAtual ? 'Trocar foto' : 'Foto do prato'}<input type="file" accept="image/*" hidden onChange={async e => { const a = e.target.files?.[0]; if (a) set('foto', await comprimir(a, 900, .72)) }} /></label>
        <button type="button" className="botao secundario" onClick={async () => { const d = await colarImagem(); if (d) set('foto', d); else avisar('Nada para colar. Copie um print (ou a foto) e toque de novo.') }}><ClipboardPaste size={17} />Colar print</button>
        {fotoAtual && <button type="button" className="botao secundario" onClick={() => set('foto', null)}>Tirar</button>}
      </div>
      {campo('Fonte', <input inputMode="url" value={f.fonte_url ?? ''} onChange={e => set('fonte_url', e.target.value)} placeholder="Link (opcional)" />)}
      <div className="dlg-rodape">
        {inicial && <button type="button" className="botao secundario" disabled={ocupado} onClick={apagar}><Trash2 size={17} />Apagar</button>}
        {outros.length > 0 && <button type="button" className="botao secundario" disabled={ocupado} onClick={proximo}>Deixar para depois</button>}
        {serie && <button type="button" className="botao secundario" disabled={ocupado} onClick={serie.proxima}>Pular esta</button>}
        <button className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : serie && serie.vez + 1 < serie.nomes.length || outros.length ? 'Salvar e ver a próxima' : 'Salvar no caderno'}</button></div>
    </form>
  )
}
