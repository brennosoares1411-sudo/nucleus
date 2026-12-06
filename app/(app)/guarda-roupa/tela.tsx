'use client'
// Guarda-roupa (direção A · Portas): o armário real de frente, portas que abrem e gavetas que puxam; ao lado, o look do dia num boneco.
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronLeft, ChevronRight, CloudRain, DoorClosed, DoorOpen, Inbox, Lock, LockOpen, Pencil, Plus, RefreshCw, Shuffle, Sun } from 'lucide-react'
import { CATEGORIAS, COMPARTIMENTOS, OCASIOES, doarVender, numeros, porques, sugerir, usosPorPeca, type Clima, type Compartimento, type Vaga } from '@/lib/guarda-roupa'
import type { Look, PecaLinha, Usado } from '@/lib/guarda-roupa-dados'
import { useItens } from '../itens'
import { DialogoPeca, DialogoUsei, EnviarFotos, Foto, Revisar } from './dialogos'
import { Colagem, ListaLooks, Montar, posicaoPara, type Rascunho } from './looks'
import { apagarUso, destinoPeca, saiuPeca } from './acoes'

type Aba = 'armario' | 'looks' | 'calendario' | 'numeros'
export type Dados = { hoje: string; pecas: PecaLinha[]; looks: Look[]; usados: Usado[]; clima: Clima | null; ocasiao: string; motivo: string | null; abaInicial: Aba; revisar: boolean; peca: string | null }
const SEM_CLIMA: Clima = { min: 18, max: 26, chuva: 0, chuvaHora: null, codigo: 2 }
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const diasDesde = (d: string, hoje: string) => Math.round((Date.parse(hoje) - Date.parse(d)) / 864e5)

export function TelaGuardaRoupa(p: Dados) {
  const { avisar } = useItens()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>(p.abaInicial)
  const [montando, setMontando] = useState<Rascunho | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrir = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => dlg.current?.showModal()) }, [])
  const fechar = () => dlg.current?.close()
  const rascunhos = p.pecas.filter(x => x.rascunho)
  const ativas = p.pecas.filter(x => !x.rascunho)

  const trocar = (a: Aba) => { setAba(a); setMontando(null); history.replaceState(null, '', a === 'armario' ? '/guarda-roupa' : `/guarda-roupa?aba=${a}`) }
  const verPeca = (x: PecaLinha) => abrir(<DialogoPeca key={x.id + x.foto} peca={x} usados={p.usados} looks={p.looks} hoje={p.hoje} avisar={avisar} fechar={fechar}
    montarCom={id => { const pc = p.pecas.find(y => y.id === id)!; setAba('looks'); setMontando({ nome: '', ocasiao: null, favorito: false, itens: [posicaoPara(pc, 0)] }) }} />)
  const revisar = () => abrir(<Revisar key={rascunhos.map(r => r.id).join()} rascunhos={rascunhos} avisar={avisar} fechar={fechar} />)
  const adicionar = () => abrir(<EnviarFotos rascunhos={rascunhos.length} avisar={avisar} fechar={fechar} />)
  const usei = (u: { data?: string; look_id: string | null; pecas: string[]; lugar?: string | null; ocasiao?: string | null }) =>
    abrir(<DialogoUsei inicial={{ data: u.data ?? p.hoje, look_id: u.look_id, pecas: u.pecas, lugar: u.lugar ?? null, ocasiao: u.ocasiao ?? p.ocasiao }} pecas={p.pecas} avisar={avisar} fechar={fechar} />)

  useEffect(() => {
    if (p.revisar && rascunhos.length) revisar()
    const x = p.pecas.find(y => y.id === p.peca); if (x) verPeca(x)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = { ...p, ativas, verPeca, usei, avisar, abrir, fechar, montar: (r: Rascunho) => { setAba('looks'); setMontando(r) } }

  return (
    <main className="casa gr" data-faixa="casa">
      <header className="cab-fin">
        <div><p className="data">{ativas.filter(x => !x.saiu_em).length} peças · {p.looks.length} looks</p><h1 className="pagina titulo">Armário<span className="ponto-casa">.</span></h1></div>
        <div className="cab-acoes">
          {rascunhos.length > 0 && <button id="gr-revisar" className="botao secundario" onClick={revisar}><Inbox size={17} />{rascunhos.length} para revisar</button>}
          <button className="btn-hoje" onClick={aba === 'looks' ? () => setMontando({ nome: '', ocasiao: null, favorito: false, itens: [] }) : adicionar}>
            <Plus size={18} strokeWidth={3} />{aba === 'looks' ? 'Montar look' : 'Peças'}</button>
        </div>
        <nav className="abas abas-casa" aria-label="Seções">
          {([['armario', 'Armário'], ['looks', 'Looks'], ['calendario', 'Calendário'], ['numeros', 'Números']] as const).map(([a, n]) =>
            <button key={a} aria-pressed={aba === a} onClick={() => trocar(a)}>{n}{a === 'numeros' && doarVender(ativas, p.usados, p.hoje).candidatas.length > 0 && <span className="badge">{doarVender(ativas, p.usados, p.hoje).candidatas.length}</span>}</button>)}
        </nav>
      </header>

      {aba === 'armario' && <Armario {...ctx} />}
      {aba === 'looks' && (montando
        ? <Montar key={montando.id ?? 'novo'} inicial={montando} pecas={p.pecas} avisar={avisar} voltar={() => setMontando(null)} usar={l => usei({ look_id: l.id ?? null, pecas: l.itens.map(i => i.p) })} />
        : <ListaLooks looks={p.looks} pecas={p.pecas} usados={p.usados} abrir={setMontando} />)}
      {aba === 'calendario' && <Calendario {...ctx} />}
      {aba === 'numeros' && <Numeros {...ctx} />}

      <dialog className="criar item-dlg gr-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}
type Ctx = Dados & { ativas: PecaLinha[]; verPeca: (x: PecaLinha) => void; usei: (u: { data?: string; look_id: string | null; pecas: string[]; lugar?: string | null; ocasiao?: string | null }) => void
  avisar: (t: string) => void; abrir: (n: React.ReactNode) => void; fechar: () => void; montar: (r: Rascunho) => void }

// ---------- Armário (fixo, desenhado da foto) ----------
function Armario(p: Ctx) {
  const [aberto, setAberto] = useState<Compartimento | null>(null)
  const [tudo, setTudo] = useState(false)
  const [cat, setCat] = useState<string>('todas')
  const noArm = p.ativas.filter(x => !x.saiu_em)
  const doComp = (c: string) => noArm.filter(x => (x.compartimento ?? '') === c)
  const comp = COMPARTIMENTOS.find(c => c.id === aberto)
  const tocar = (c: Compartimento) => { setTudo(false); setAberto(a => a === c ? null : c) }

  const interior = (c: typeof COMPARTIMENTOS[number]) => {
    const l = doComp(c.id)
    if (!l.length) return <span className="gr-vazio">{c.dica}</span>
    if (c.tipo === 'cabide') return <><span className="gr-varao" /><div className="gr-cabides">{l.map(x => <button key={x.id} className="gr-cabide" onClick={() => p.verPeca(x)} title={x.nome}><Foto p={x} /></button>)}</div></>
    const n = c.tipo === 'sapateira' ? 2 : 3, por = Math.ceil(l.length / n)
    return <div className={`gr-prats ${c.tipo}`} style={{ '--n': n } as React.CSSProperties}>{Array.from({ length: n }, (_, k) =>
      <div key={k} className="gr-prateleira">{l.slice(k * por, k * por + por).map(x => <button key={x.id} onClick={() => p.verPeca(x)} title={x.nome}><Foto p={x} /></button>)}</div>)}</div>
  }
  const modulo = (id: Compartimento) => { const c = COMPARTIMENTOS.find(x => x.id === id)!, n = doComp(id).length, ab = aberto === id || tudo
    return <div className={`gr-mod${ab ? ' aberto' : ''}${aberto === id ? ' sel' : ''}`}>
      <div className="gr-dentro">{interior(c)}</div>
      <button className="gr-porta e gr-madeira" onClick={() => tocar(id)} aria-label={`${ab ? 'Fechar' : 'Abrir'} ${c.nome}`} />
      <button className="gr-porta d gr-madeira" onClick={() => tocar(id)} aria-label={`${ab ? 'Fechar' : 'Abrir'} ${c.nome}`} />
      {n > 0 && <span className="gr-etq">{c.curto} · {n}</span>}</div> }
  const gaveta = (id: Compartimento) => { const c = COMPARTIMENTOS.find(x => x.id === id)!, l = doComp(id)
    return <div className={`gr-gaveta gr-madeira${aberto === id ? ' aberto' : ''}`} role="button" tabIndex={0} aria-label={`Abrir ${c.nome}`}
      onClick={e => !(e.target as HTMLElement).closest('.gr-bandeja') && tocar(id)} onKeyDown={e => e.key === 'Enter' && tocar(id)}>
      {l.length > 0 && <span className="gr-etq">{l.length}</span>}
      {aberto === id && <div className="gr-bandeja">{l.length ? l.map(x => <button key={x.id} onClick={() => p.verPeca(x)} title={x.nome}><Foto p={x} /></button>) : <span className="gr-vazio">{c.dica}</span>}</div>}</div> }

  const lista = cat === 'todas' ? (comp ? doComp(comp.id) : null) : noArm.filter(x => x.categoria === cat)
  return (
    <div className="gr-guarda">
      <div>
        <div className="gr-movel">
          <div className="gr-tampo gr-madeira" />
          <div className="gr-alto">{modulo('cab1')}{modulo('prat')}{modulo('cab2')}</div>
          <div className="gr-trilho gr-madeira" />
          <div className="gr-baixo">{modulo('sapat')}<div className="gr-gavetas">{gaveta('gav1')}{gaveta('gav2')}{gaveta('gav3')}{gaveta('gav4')}</div>{modulo('perf')}</div>
          <div className="gr-rodape" />
        </div>
        <div className="gr-acoes-mov"><button className="botao secundario" onClick={() => { setTudo(!tudo); setAberto(null) }}>{tudo ? <DoorClosed size={17} /> : <DoorOpen size={17} />}{tudo ? 'Fechar tudo' : 'Abrir tudo'}</button></div>
      </div>
      <div className="gr-lado">
        <LookDoDia {...p} />
        <div className="gr-filtros">{[['todas', 'Tudo'], ...Object.entries(CATEGORIAS)].map(([k, n]) => <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{n}</button>)}</div>
        {lista && <div className="caixa-c">
          <div className="rot-c"><span>{cat === 'todas' ? comp!.nome : CATEGORIAS[cat as keyof typeof CATEGORIAS]}</span><span>{lista.length}</span></div>
          {lista.length ? <div className="gr-grade">{lista.map(x => <CartaoPeca key={x.id} x={x} {...p} />)}</div>
            : <p className="livre">{comp && cat === 'todas' ? `Nada aqui ainda (${comp.dica}).` : 'Nada nesta categoria.'}</p>}</div>}
        {!noArm.length && <p className="livre">O armário está vazio. Toque em <b>+ Peças</b> ou use o Atalho “Peças no Nucleus” no iPhone.</p>}
      </div>
    </div>
  )
}

function CartaoPeca({ x, usados, hoje, verPeca }: { x: PecaLinha } & Ctx) {
  const u = usosPorPeca(usados).get(x.id)
  return <button className="gr-cartao" onClick={() => verPeca(x)}><Foto p={x} /><b>{x.nome}</b><small>{u ? `${u.n}× · há ${diasDesde(u.ultimo, hoje)} d` : 'nunca usada'}</small></button>
}

// ---------- Look do dia, vestido num boneco ----------
// Vagas do boneco em % da caixa (largura 200 × altura 440). Camada fica atrás da peça de cima.
const VAGA_POS: Record<Vaga, React.CSSProperties> = {
  camada: { left: '8%', top: '13%', width: '84%', height: '40%', zIndex: 1 }, cima: { left: '17%', top: '14%', width: '66%', height: '36%', zIndex: 2 },
  baixo: { left: '24%', top: '46%', width: '52%', height: '44%', zIndex: 1 }, pes: { left: '20%', top: '87%', width: '60%', height: '12%', zIndex: 3 },
  acessorio: { left: '78%', top: '44%', width: '22%', height: '14%', zIndex: 4 }, perfume: { left: '0%', top: '44%', width: '18%', height: '14%', zIndex: 4 },
}
const VAGA_DO_TIPO = (t: string): Vaga => ['calca', 'bermuda', 'short'].includes(t) ? 'baixo' : ['tenis', 'sapato', 'chinelo', 'bota'].includes(t) ? 'pes'
  : ['jaqueta', 'moletom'].includes(t) ? 'camada' : ['relogio', 'cinto', 'oculos', 'bone', 'bolsa'].includes(t) ? 'acessorio' : t === 'perfume' ? 'perfume' : 'cima'

export function Boneco({ vagas }: { vagas: { vaga: Vaga; peca: PecaLinha }[] }) {
  return (
    <div className="gr-boneco">
      <svg viewBox="0 0 200 440" aria-hidden="true"><path className="gr-corpo" d="M100 12a26 28 0 1 1 0 56a26 28 0 1 1 0-56zM88 66h24v14H88zM56 82q44-10 88 0l14 6 24 96-16 6-24-74-4 104H60l-4-104-24 74-16-6 24-96zM62 220h76l-4 196h-28l-6-150-6 150H66z" /></svg>
      {vagas.map(v => <span key={v.vaga} className={`gr-vaga ${v.vaga}`} style={VAGA_POS[v.vaga]}><Foto p={v.peca} /></span>)}
    </div>
  )
}

function LookDoDia(p: Ctx) {
  const [oc, setOc] = useState(p.ocasiao)
  const [travadas, setTravadas] = useState<Partial<Record<Vaga, string>>>({})
  const [pulos, setPulos] = useState<Partial<Record<Vaga, number>>>({})
  const usado = p.usados.find(u => u.data === p.hoje)
  const clima = p.clima ?? SEM_CLIMA
  const sug = useMemo(() => sugerir({ pecas: p.ativas, usos: p.usados, clima, ocasiao: oc, hoje: p.hoje, travadas, pulos }),
    [p.ativas, p.usados, clima, oc, p.hoje, travadas, pulos])
  const pqs = p.clima ? porques(sug, { clima, ocasiao: oc, motivoOcasiao: oc === p.ocasiao ? p.motivo : null, usos: p.usados, hoje: p.hoje }) : ['Sem previsão do tempo agora']
  const vagasUsado = usado ? usado.pecas.map(id => p.pecas.find(x => x.id === id)).filter((x): x is PecaLinha => Boolean(x)).map(peca => ({ vaga: VAGA_DO_TIPO(peca.tipo), peca })) : null
  const outra = () => setPulos(x => Object.fromEntries(sug.map(s => [s.vaga, travadas[s.vaga] ? x[s.vaga] ?? 0 : (x[s.vaga] ?? 0) + 1])))
  const [, iniciar] = useTransition()
  const router = useRouter()
  const ClimaIc = clima.chuva >= 50 ? CloudRain : Sun

  return (
    <section className="caixa-c gr-dia">
      <div className="rot-c"><span>{usado ? 'Hoje você foi de' : 'Look de hoje'}</span>{p.clima && <span className="gr-clima"><ClimaIc size={15} />{clima.min}°–{clima.max}°{clima.chuva >= 50 && clima.chuvaHora ? ` · chuva ${clima.chuvaHora}` : ''}</span>}</div>
      <div className="gr-dia-corpo">
        <Boneco vagas={vagasUsado ?? sug} />
        <div className="gr-dia-lista">
          {usado ? <>
            <p className="suave">{[usado.ocasiao, usado.lugar].filter(Boolean).join(' · ') || 'Registrado'}</p>
            <div className="dlg-rodape" style={{ justifyContent: 'flex-start' }}>
              <button className="botao secundario" onClick={() => p.usei({ data: usado.data, look_id: usado.look_id, pecas: usado.pecas, lugar: usado.lugar, ocasiao: usado.ocasiao })}><Pencil size={15} />Editar</button>
              <button className="botao secundario" onClick={() => iniciar(async () => { const r = await apagarUso(usado.id); p.avisar(r.erro ?? 'Registro de hoje apagado'); router.refresh() })}>Desfazer</button></div>
          </> : sug.length ? <>
            <div className="gr-chips">{OCASIOES.map(o => <button key={o} aria-pressed={oc === o} onClick={() => { setOc(o); setPulos({}) }}>{o}</button>)}</div>
            <ul className="gr-vagas">{sug.map(s => <li key={s.vaga} className={travadas[s.vaga] ? 'travada' : ''}>
              <button className="gr-mini" onClick={() => p.verPeca(s.peca)}><Foto p={s.peca} /></button><span>{s.peca.nome}</span>
              <button onClick={() => setTravadas(x => { const y = { ...x }; if (y[s.vaga]) delete y[s.vaga]; else y[s.vaga] = s.peca.id; return y })} aria-label={travadas[s.vaga] ? 'Destravar' : 'Travar'} title={travadas[s.vaga] ? 'Destravar' : 'Travar esta peça'}>
                {travadas[s.vaga] ? <Lock size={15} /> : <LockOpen size={15} />}</button>
              <button disabled={Boolean(travadas[s.vaga]) || s.opcoes < 2} onClick={() => setPulos(x => ({ ...x, [s.vaga]: (x[s.vaga] ?? 0) + 1 }))} aria-label="Trocar só esta" title="Trocar só esta"><RefreshCw size={15} /></button></li>)}</ul>
            <ul className="gr-pq">{pqs.map(t => <li key={t}>{t}</li>)}</ul>
            <div className="dlg-rodape" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              <button className="botao" onClick={() => p.usei({ look_id: null, pecas: sug.map(s => s.peca.id), ocasiao: oc })}><Check size={16} />Vou com esse</button>
              <button className="botao secundario" onClick={outra}><Shuffle size={16} />Outra</button>
              <button className="botao secundario" onClick={() => p.montar({ nome: 'Look de hoje', ocasiao: oc, favorito: false, itens: sug.map((s, k) => posicaoPara(s.peca, k)) })}>Colagem</button></div>
          </> : <p className="suave">Cadastre camisas, calças e calçados para receber a sugestão.</p>}
        </div>
      </div>
    </section>
  )
}

// ---------- Calendário de looks ----------
function Calendario(p: Ctx) {
  const [mes, setMes] = useState(p.hoje.slice(0, 7))
  const [a, m] = mes.split('-').map(Number)
  const nd = new Date(Date.UTC(a, m, 0)).getUTCDate(), off = new Date(Date.UTC(a, m - 1, 1)).getUTCDay()
  const doMes = p.usados.filter(u => u.data.startsWith(mes))
  const mudar = (n: number) => { const d = new Date(Date.UTC(a, m - 1 + n, 1)); setMes(d.toISOString().slice(0, 7)) }
  const tocar = (dia: string, u?: Usado) => {
    if (u) return p.usei({ data: u.data, look_id: u.look_id, pecas: u.pecas, lugar: u.lugar, ocasiao: u.ocasiao })
    if (dia > p.hoje) return p.avisar('Dias que ainda não chegaram: monte o look e registre no dia')
    p.abrir(<EscolherLook {...p} dia={dia} />)
  }
  return <>
    <div className="gr-cal-cab"><button className="btn-icone" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft /></button><b>{MESES[m - 1]} de {a}</b>
      <button className="btn-icone" onClick={() => mudar(1)} aria-label="Próximo mês"><ChevronRight /></button><span className="suave">{doMes.length} {doMes.length === 1 ? 'dia registrado' : 'dias registrados'}</span></div>
    <div className="caixa-c gr-cal">
      <div className="gr-cal-sem">{['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(s => <span key={s}>{s}</span>)}</div>
      <div className="gr-cal-grade">{Array.from({ length: off }, (_, k) => <span key={`v${k}`} />)}
        {Array.from({ length: nd }, (_, k) => { const dia = `${mes}-${String(k + 1).padStart(2, '0')}`, u = doMes.find(x => x.data === dia)
          const ps = (u?.pecas ?? []).map(id => p.pecas.find(x => x.id === id)).filter((x): x is PecaLinha => Boolean(x)).slice(0, 4)
          return <button key={dia} className={`gr-dia-c${dia === p.hoje ? ' hoje' : ''}${u ? ' tem' : ''}`} onClick={() => tocar(dia, u)}>
            <small>{k + 1}</small>{ps.length > 0 && <span className="gr-dia-pecas">{ps.map(x => <Foto key={x.id} p={x} />)}</span>}
            {u?.ocasiao && <em>{u.ocasiao}</em>}</button> })}</div>
    </div>
  </>
}
function EscolherLook(p: Ctx & { dia: string }) {
  return <div className="item-form">
    <div className="dlg-topo"><span className="tipo-rotulo">O que usou em {dm(p.dia)}?</span></div>
    {p.looks.length ? <div className="gr-escolher">{p.looks.map(l => <button key={l.id} onClick={() => p.usei({ data: p.dia, look_id: l.id, pecas: l.itens.map(i => i.p), ocasiao: l.ocasiao })}>
      <Colagem itens={l.itens} pecas={p.pecas} /><small>{l.nome}</small></button>)}</div> : <p className="livre">Nenhum look salvo ainda.</p>}
    <div className="dlg-rodape"><button className="botao secundario" onClick={p.fechar}>Cancelar</button>
      <button className="botao" onClick={() => { p.fechar(); p.montar({ nome: '', ocasiao: null, favorito: false, itens: [] }) }}>Montar outro</button></div>
  </div>
}

// ---------- Números e doar/vender ----------
function Numeros(p: Ctx) {
  const n = numeros(p.ativas, p.usados, p.hoje), dv = doarVender(p.ativas, p.usados, p.hoje)
  const max = Math.max(1, ...n.mais.map(x => x.n))
  const [, iniciar] = useTransition()
  const router = useRouter()
  const rodar = (f: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await f(); p.avisar(r.erro ?? msg); router.refresh() })
  const saiu = p.ativas.filter(x => x.saiu_em)
  const barra = (x: { p: PecaLinha; n: number; dias: number | null }, ult = false) => <button key={x.p.id} className="gr-barra" onClick={() => p.verPeca(x.p)}>
    <Foto p={x.p} /><span><b>{x.p.nome}</b><span className="gr-tubo"><i style={{ width: `${x.n / max * 100}%` }} /></span></span>
    <em>{ult ? (x.dias != null ? `há ${x.dias} d` : 'nunca') : `${x.n}×`}</em></button>
  return (
    <div className="gr-nums">
      <div className="gr-placar">
        <div><b className="titulo">{n.total}</b><span>peças</span></div>
        <div><b className="titulo">{n.total ? Math.round(n.usadas30 / Math.max(1, n.total - n.porCategoria.find(c => c.c === 'perfumes')!.total) * 100) : 0}%</b><span>usadas em 30 dias</span></div>
        <div><b className="titulo">{n.nunca}</b><span>nunca usadas</span></div>
        <div><b className="titulo">{n.paradas90}</b><span>paradas há 90+ dias</span></div></div>
      <section className="caixa-c"><div className="rot-c"><span>Mais usadas</span><span>vezes</span></div>{n.mais.map(x => barra(x))}{!n.mais.length && <p className="suave">Registre o look do dia para ver aqui.</p>}</section>
      <section className="caixa-c"><div className="rot-c"><span>Usa pouco</span><span>última vez</span></div>{n.pouco.map(x => barra(x, true))}</section>
      <section className="caixa-c"><div className="rot-c"><span>Por categoria</span><span>usadas em 30 dias</span></div>
        {n.porCategoria.map(c => <div key={c.c} className="gr-cat"><span>{CATEGORIAS[c.c]}</span><span className="gr-tubo"><i style={{ width: `${c.total ? c.usadas30 / c.total * 100 : 0}%` }} /></span><b>{c.usadas30}/{c.total}</b></div>)}</section>
      <section className="caixa-c gr-doar"><div className="rot-c"><span>Doar ou vender</span><span>{dv.candidatas.length}</span></div>
        <p className="suave gr-dica">Nunca usada 90 dias depois da compra (ou do cadastro), ou parada há 6 meses. “Manter” tira da lista por 6 meses.</p>
        {dv.candidatas.map(x => <div key={x.p.id} className="gr-dv"><button onClick={() => p.verPeca(x.p)}><Foto p={x.p} /></button>
          <span><b>{x.p.nome}</b><small>{x.ultimo ? `última vez ${dm(x.ultimo)} · ${x.n}×` : 'nunca usada'}</small></span>
          <span className="segmentos mini">{(['doar', 'vender', 'manter'] as const).map(d => <button key={d} onClick={() => rodar(() => destinoPeca(x.p.id, d), d === 'manter' ? 'Fica; volta à lista em 6 meses' : `Separada para ${d}`)}>{{ doar: 'Doar', vender: 'Vender', manter: 'Manter' }[d]}</button>)}</span></div>)}
        {!dv.candidatas.length && <p className="suave">Nada parado demais.</p>}
        {dv.separadas.length > 0 && <><div className="rot-c" style={{ marginTop: 14 }}><span>Separadas</span></div>
          {dv.separadas.map(x => <div key={x.id} className="gr-dv"><button onClick={() => p.verPeca(x)}><Foto p={x} /></button>
            <span><b>{x.nome}</b><small>para {x.destino}</small></span>
            <span className="segmentos mini"><button onClick={() => rodar(() => saiuPeca(x.id, true), 'Saiu do armário')}>Já saiu</button><button onClick={() => rodar(() => destinoPeca(x.id, null), 'Voltou para o armário')}>Desfazer</button></span></div>)}</>}
        {saiu.length > 0 && <details className="gr-mais"><summary>Saíram ({saiu.length})</summary>{saiu.map(x => <div key={x.id} className="gr-dv"><Foto p={x} /><span><b>{x.nome}</b><small>{x.destino === 'vender' ? 'vendida' : 'doada'} em {dm(x.saiu_em!)}</small></span>
          <span className="segmentos mini"><button onClick={() => rodar(async () => { const r = await saiuPeca(x.id, false); return r.erro ? r : destinoPeca(x.id, null) }, 'Voltou para o armário')}>Voltar</button></span></div>)}</details>}
      </section>
    </div>
  )
}
