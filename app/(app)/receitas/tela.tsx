'use client'
// Receitas e Cardápio (cozinha acolhedora, paleta Tomate; protótipo em prototipos/receitas-nova): abas Cardápio, Mês, Receitas e Descobrir; a receita abre
// num painel (folha no iPhone) por cima. Aqui moram a moldura, o modo cozinha, o Cozinhei, importar e editar.
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Bookmark, Camera, Check, ChevronLeft, ChevronRight, ClipboardPaste, FileText, Hand, Link2, ListPlus, Minus, Pencil, Plus, Sun, Timer, Trash2, X } from 'lucide-react'
import { normalizar, type Lugar } from '@/lib/casa'
import { agrupar, comido, type Grupo, type Marmita, type Refeicao } from '@/lib/cardapio'
import { baixa, daPraFazer, type ClimaCartas, diasDoLote, escalar, fmtQtd, type Ing, type LinhaBaixa, type Passo } from '@/lib/receitas'
import type { Rascunho } from '@/lib/receitas-ia'
import { apagarReceita, cozinhei, faltantesParaLista, importarReceita, mexerCardapio, salvarReceita, type DadosReceita, type Mudanca } from './acoes'
import { Caderno } from './caderno'
import { Cardapio, Mes } from './cardapio'
import { colarImagem } from './adaptar'
import './receitas.css'
import './cardapio.css'
import './descobrir.css'
import './montar.css'
import { falar, useMaosLivres, type Comando } from './maos-livres'
import { PaginaReceita } from './receita'
import { Descobrir } from './descobrir'
import { DialogoLista } from './lista'
import { DialogoSalvos } from './salvos'

export type Receita = {
  id: string; nome: string; tempo: number | null; porcoes: number; dificuldade: string | null; nota: number | null; observacoes: string | null; colecao: string | null
  favorita: boolean; testar: boolean; ingredientes: Ing[]; passos: Passo[]; fonte_url: string | null; origem: string; rascunho: boolean; cor: string | null; atualizado_em: string; tem_foto: boolean; original_id?: string | null
}
export type Est = { id: string; nome: string; quantidade: number; unidade: string; validade: string | null; estado: string }
export type DadosReceitas = {
  hoje: string; agora: number; inicio: string; mes: string
  receitas: Receita[]; estoque: Est[]; refeicoes: Refeicao[]; marmitas: Marmita[]; preparos: { receita_id: string | null; data: string }[]; horarios: Record<string, string>
  naLista: string[]; corredores: Record<string, string> // já na lista do mercado; e o corredor que você ensinou para cada item
  livre?: { min: number; antes: string | null } | null; clima?: ClimaCartas | null
}
export type Aba = 'cardapio' | 'mes' | 'receitas' | 'descobrir'
type EmCasa = ReturnType<typeof daPraFazer<Receita>>[number]
type Acao = { nome: string; fazer: () => void }
/** O que está "na mão": uma receita esperando os dias (rid), ou pratos do cardápio esperando o destino (gs: um só, ou a refeição toda). */
export type Pega = { rid?: string; tipo?: string; dias?: string[]; gs?: Grupo[]; copia: boolean } | null
export type Ctx = DadosReceitas & {
  avisar: (t: string, acao?: Acao) => void; abrirDlg: (n: React.ReactNode) => void; fechar: () => void; verReceita: (id: string | null) => void
  grupos: Grupo[]; foi: (g: Grupo) => boolean; daPra: EmCasa[]; emCasa: Map<string, EmCasa>
  mexer: (msg: string, m: Mudanca, acao?: Acao) => void; desfazer: (m: Mudanca) => void; rodar: (f: () => Promise<{ erro?: string }>) => void
  volta: Mudanca[] // o que o botão Desfazer desfaz, do mais antigo ao mais novo
  aba: Aba; irAba: (a: Aba) => void; ir: (m: { s?: string | null; m?: string | null }) => void; pega: Pega; setPega: (p: Pega) => void
}

export const corDa = (r: { id: string; cor: string | null }) => r.cor ?? `var(--c${1 + [...r.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 8})`
export const fotoDa = (r: Receita) => `/api/receita-foto/${r.id}?v=${encodeURIComponent(r.atualizado_em)}`
export const linhaIng = (i: Ing) => i.q == null ? i.nome : `${fmtQtd(i.q, i.un === 'un' ? '' : i.un)} ${i.nome}`
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const temEstoque = (estoque: Est[]) => estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')

const ABAS: [Aba, string][] = [['cardapio', 'Cardápio'], ['mes', 'Mês'], ['receitas', 'Receitas'], ['descobrir', 'Descobrir']]
export function TelaReceitas(p: DadosReceitas) {
  const router = useRouter(), sp = useSearchParams()
  // Aba e receita aberta vêm do endereço (?aba=, ?r=): links de outras páginas e o "voltar" caem no lugar certo.
  const qa = sp.get('aba'), aberta = sp.get('r'), aba: Aba = qa === 'mes' || qa === 'receitas' || qa === 'descobrir' ? qa : qa ? 'cardapio' : aberta || sp.has('dapra') ? 'receitas' : 'cardapio'
  const novoEndereco = (m: Record<string, string | null>) => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(m)) if (v) q.set(k, v); else q.delete(k); return `/receitas${q.size ? `?${q}` : ''}` }
  const [pega, setPega] = useState<Pega>(null)
  const irAba = (a: Aba) => { history.replaceState(null, '', novoEndereco({ aba: a, r: null, dapra: a === aba ? sp.get('dapra') : null })); if (a !== aba) scrollTo(0, 0) }
  const verReceita = (id: string | null) => history.replaceState(null, '', novoEndereco({ aba, r: id }))
  const ir = (m: { s?: string | null; m?: string | null }) => router.push(novoEndereco({ aba, ...m }), { scroll: false })

  const dlg = useRef<HTMLDialogElement>(null), [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrirDlg = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => { if (!dlg.current?.open) dlg.current?.showModal(); dlg.current?.scrollTo(0, 0) }) }, [])
  const fechar = () => dlg.current?.close()

  // Aviso próprio, na camada de cima (popover): aparece também com um painel aberto, e leva o "Desfazer".
  const caixa = useRef<HTMLDivElement>(null), relogio = useRef<ReturnType<typeof setTimeout>>(undefined), [aviso, setAviso] = useState<{ t: string; acao?: Acao } | null>(null)
  const sumir = useCallback(() => { clearTimeout(relogio.current); if (caixa.current?.matches(':popover-open')) caixa.current.hidePopover() }, [])
  const avisar = useCallback((t: string, acao?: Acao) => { sumir(); setAviso({ t, acao }); caixa.current?.showPopover(); relogio.current = setTimeout(sumir, acao ? 7000 : 4500) }, [sumir])
  useEffect(() => () => clearTimeout(relogio.current), [])

  const [ocupado, iniciar] = useTransition()
  const [refeicoes, adiantar] = useOptimistic(p.refeicoes, (l: Refeicao[], m: Mudanca) => [...l.filter(x => !m.tirar.includes(x.id) && !m.por.some(y => y.id === x.id)), ...m.por])
  const rodar = (f: () => Promise<{ erro?: string }>) => iniciar(async () => { const r = await f().catch(() => ({ erro: 'Sem conexão. Tente de novo.' })); if (r.erro) avisar(r.erro) })
  const [volta, setVolta] = useState<Mudanca[]>([])
  const desfazer = (m: Mudanca) => { setVolta(l => l.filter(x => x !== m)); iniciar(async () => { adiantar(m); const r = await mexerCardapio(m).catch(() => ({ erro: 'Sem conexão. Não deu para desfazer.' })); avisar(r.erro ?? 'Desfeito') }) }
  const mexer = (msg: string, m: Mudanca, acao?: Acao) => iniciar(async () => {
    adiantar(m)
    const r = await mexerCardapio(m).catch(() => ({ erro: 'Sem conexão. Tente de novo.', antes: undefined }))
    if (r.antes && !r.erro) setVolta(l => [...l.slice(-19), r.antes!])
    avisar(r.erro ?? msg, r.erro ? undefined : acao ?? (r.antes && { nome: 'Desfazer', fazer: () => desfazer(r.antes!) }))
  })

  const grupos = useMemo(() => agrupar(refeicoes), [refeicoes]), foi = (g: Grupo) => comido(g, p.hoje, p.agora, p.horarios)
  const daPra = useMemo(() => daPraFazer(p.receitas.filter(r => !r.rascunho), p.estoque, p.hoje), [p.receitas, p.estoque, p.hoje]), emCasa = useMemo(() => new Map(daPra.map(x => [x.receita.id, x])), [daPra])
  const ctx: Ctx = { ...p, refeicoes, avisar, abrirDlg, fechar, verReceita, grupos, foi, daPra, emCasa, mexer, desfazer, volta, rodar, aba, irAba, ir, pega, setPega }
  const receita = p.receitas.find(r => r.id === aberta)
  useEffect(() => {
    if (!pega) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setPega(null) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [pega])

  return (
    <main className="receitas" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} aria-busy={ocupado}>
      <div className="k-rx">
        <header className="k-alto"><h1 className="k-so-leitor">Receitas e cardápio</h1><div role="tablist">{ABAS.map(([k, n]) => <button key={k} role="tab" className="titulo" aria-selected={aba === k} onClick={() => irAba(k)}>{n}</button>)}</div></header>
        {aba === 'cardapio' ? <Cardapio {...ctx} /> : aba === 'mes' ? <Mes {...ctx} /> : aba === 'descobrir' ? <Descobrir {...ctx} /> : <Caderno {...ctx} filtroInicial={sp.has('dapra') ? 'dapra' : 'todas'} />}
      </div>
      {receita && <Folha key={receita.id} fechar={() => verReceita(null)}>{(cheia, mudar) => <PaginaReceita r={receita} {...ctx} cheia={cheia} mudarCheia={mudar} />}</Folha>}
      <dialog className="criar item-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
      <div ref={caixa} popover="manual" className="k-aviso" role="status"><span>{aviso?.t}</span>{aviso?.acao && <button onClick={() => { sumir(); aviso.acao!.fazer() }}>{aviso.acao.nome}</button>}</div>
    </main>
  )
}

/** A receita por cima da página: painel à direita no PC, folha no iPhone, ou a tela inteira. */
function Folha({ fechar, children }: { fechar: () => void; children: (cheia: boolean, mudar: () => void) => React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), [cheia, setCheia] = useState(false)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  return <dialog ref={ref} className={`k-folha${cheia ? ' k-cheia' : ''}`} aria-label="Receita" onClose={e => { if (e.target === ref.current) fechar() }} onClick={e => e.target === ref.current && fechar()}
    onCancel={e => { if (document.querySelector('.cozinha')) e.preventDefault() }}>{children(cheia, () => setCheia(!cheia))}</dialog>
}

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

export function DialogoImportar({ link, ...p }: Ctx & { link?: string }) {
  const [modo, setModo] = useState<'link' | 'foto' | 'texto'>('link')
  const [url, setUrl] = useState(link ?? ''), [texto, setTexto] = useState('')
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
export function EditorReceita({ inicial, rascunho, copia, serie, nomeInicial, ...p }: Ctx & { nomeInicial?: string; inicial?: Receita; rascunho?: Rascunho; copia?: Copia; serie?: { vez: number; nomes: string[]; proxima: () => void } }) {
  const { receitas, avisar, fechar, verReceita } = p
  // com vários para revisar, um puxa o outro
  const pos = inicial?.rascunho ? receitas.findIndex(r => r.id === inicial.id) : -1, outros = pos < 0 ? [] : [...receitas.slice(pos + 1), ...receitas.slice(0, pos)].filter(r => r.rascunho)
  const proximo = () => { document.querySelector('.receitas > dialog.criar')?.scrollTo(0, 0); p.abrirDlg(<EditorReceita key={outros[0].id} {...p} receitas={receitas.filter(r => r.id !== inicial!.id || !salvo.current)} inicial={outros[0]} />) }, salvo = useRef(false)
  const conferir = inicial?.rascunho && inicial.observacoes?.startsWith('Conferir: ') ? inicial.observacoes : null // dúvidas da IA: valem só até a revisão
  const base = inicial ?? rascunho ?? (copia && { ...copia.de, nome: `${copia.de.nome} (minha versão)`, ingredientes: copia.ingredientes, passos: copia.passos, porcoes: copia.porcoes })
  const [f, setF] = useState<DadosReceita>({
    id: inicial?.id, nome: base?.nome ?? nomeInicial ?? '', tempo: base?.tempo ?? null, porcoes: base?.porcoes ?? 2, dificuldade: base?.dificuldade ?? null, colecao: inicial?.colecao ?? copia?.de.colecao ?? null,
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
