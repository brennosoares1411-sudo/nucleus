'use client'
// As rodas: cima, baixo, calçado e extras. Ao abrir, param na sugestão de hoje; Girar é acaso puro entre as limpas.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bookmark, Box, Check, Droplets, Lock, LockOpen, Pencil, Plus, Volume2, VolumeX, X } from 'lucide-react'
import { OCASIOES, codigos, leitura, porques, sugerir, usosPorPeca, vagaDoTipo, type Clima, type Vaga } from '@/lib/guarda-roupa'
import { fotoUrl, type PecaLinha, type Usado } from '@/lib/guarda-roupa-dados'
import { Motor, type ItemRoda, type RodaId } from './motor'
import { Foto } from './dialogos'
import { posicaoPara } from './looks'
import { Vestido } from './vestido'
import { registrarUso } from './acoes'
import type { Ctx } from './tela'

type Extra = 'camada' | 'acessorio' | 'perfume'
type Sel = Record<Vaga, string | null>
type Painel = 'diario' | 'mapa' | 'pecas'
const VAGAS: Vaga[] = ['cima', 'baixo', 'pes', 'camada', 'acessorio', 'perfume']
const EXTRAS: Extra[] = ['camada', 'acessorio', 'perfume']
const NOME: Record<Vaga, string> = { cima: 'Cima', baixo: 'Baixo', pes: 'Calçado', camada: 'Jaqueta', acessorio: 'Acessório', perfume: 'Perfume' }
const SEM_CLIMA: Clima = { min: 18, max: 26, chuva: 0, chuvaHora: null, codigo: 2 }
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const tonDe = (x?: PecaLinha | null) => x?.cor ?? '#8b8b88'
const diaMenos = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10)
const diaCurto = (d: string) => `${SEMANA[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}`

/** Estado das rodas; mora na tela para sobreviver à troca de abas. */
export function useRodas(p: Ctx) {
  const por = useMemo(() => Object.fromEntries(VAGAS.map(v => [v, p.ativas.filter(x => vagaDoTipo(x.tipo) === v)])) as Record<Vaga, PecaLinha[]>, [p.pecas]) // eslint-disable-line react-hooks/exhaustive-deps
  const usado = p.usados.find(u => u.data === p.hoje) ?? null
  const doUso = (ids: string[]) => { const s = Object.fromEntries(VAGAS.map(v => [v, null])) as Sel; for (const id of ids) { const x = p.pecas.find(y => y.id === id); if (x) s[vagaDoTipo(x.tipo)] ??= id } return s }
  const sugestao = () => {
    const s = sugerir({ pecas: p.ativas.map(x => ({ ...x, suja: p.sujas.has(x.id) })), usos: p.usados, clima: p.clima ?? SEM_CLIMA, ocasiao: p.ocasiao, hoje: p.hoje })
    return { sel: { ...doUso([]), ...Object.fromEntries(s.map(x => [x.vaga, x.peca.id])) } as Sel, pqs: p.clima ? porques(s, { clima: p.clima, ocasiao: p.ocasiao, motivoOcasiao: p.motivo, usos: p.usados, hoje: p.hoje }) : [] }
  }
  const [bruta, setSel] = useState<Sel>(() => usado ? doUso(usado.pecas) : sugestao().sel)
  // Cima, baixo e calçado sempre param em alguma peça; os extras podem ficar vazios.
  const sel = Object.fromEntries(VAGAS.map(v => { const tem = por[v].some(x => x.id === bruta[v]); return [v, tem ? bruta[v] : EXTRAS.includes(v as Extra) ? null : por[v][0]?.id ?? null] })) as Sel
  const [presas, setPresas] = useState<Partial<Record<Vaga, boolean>>>({})
  const [extra, setExtra] = useState<Extra>('camada')
  return { por, usado, sel, setSel, presas, setPresas, extra, setExtra, sugestao, doUso }
}
type Estado = ReturnType<typeof useRodas>

export function Rodas({ ctx: p, r }: { ctx: Ctx; r: Estado }) {
  const { por, sel, setSel, presas, setPresas, extra, setExtra, usado } = r
  const router = useRouter()
  const palco = useRef<HTMLDivElement>(null), trilho = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), motor = useRef<Motor | null>(null)
  const [girando, setGirando] = useState(false)
  const [som, setSom] = useState(true)
  const [painel, setPainel] = useState<Painel>('mapa')   // no PC, a coluna da direita alterna mapa e peças
  const [folha, setFolha] = useState<Painel | null>(null) // no iPhone, o painel sobe como folha
  const [vestido, setVestido] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const cods = useMemo(() => codigos(p.pecas.filter(x => !x.rascunho)), [p.pecas])
  const peca = (id: string | null) => id ? p.pecas.find(x => x.id === id) ?? null : null
  const cima = peca(sel.cima), baixo = peca(sel.baixo)
  const roda = (v: Vaga): RodaId => v === 'cima' || v === 'baixo' || v === 'pes' ? v : 'extra'
  const vaga = (x: RodaId): Vaga => x === 'extra' ? extra : x

  // O motor guarda estes avisos uma vez; a ref entrega sempre a versão desta renderização.
  const vivo = useRef({ mudou: (_: RodaId, __: string) => {}, tocou: (_: string) => {}, adicionar: () => {}, girar: () => {} })
  useEffect(() => { vivo.current = {
    mudou: (x, id) => setSel({ ...sel, [vaga(x)]: id || null }), tocou: id => { const x = peca(id); if (x) p.verPeca(x) }, adicionar: p.adicionar, girar } })
  useEffect(() => {
    const m = new Motor(palco.current!, trilho.current!, svg.current!, { mudou: (x, id) => vivo.current.mudou(x, id), tocou: (_, id) => vivo.current.tocou(id), vazia: () => vivo.current.adicionar(), parou: () => setGirando(false) })
    motor.current = m
    const s = localStorage.getItem('gw-som') !== 'nao'; m.som = s; setSom(s)
    const tecla = (e: KeyboardEvent) => { if (e.key === ' ' && !document.querySelector('dialog[open]') && !(e.target as HTMLElement).closest?.('button, a, input, textarea, select, [contenteditable]')) { e.preventDefault(); vivo.current.girar() } }
    addEventListener('keydown', tecla)
    return () => { removeEventListener('keydown', tecla); m.destruir(); motor.current = null }
  }, [])
  const item = (x: PecaLinha): ItemRoda => ({ id: x.id, src: fotoUrl(x), codigo: cods.get(x.id) ?? '' })
  useEffect(() => {
    const m = motor.current; if (!m) return
    for (const v of ['cima', 'baixo', 'pes'] as const) m.pecas(v, por[v].map(item), sel[v])
    m.pecas('extra', [{ id: '', src: '', codigo: `Sem ${NOME[extra].toLowerCase()}` }, ...por[extra].map(item)], sel[extra] ?? '')
    m.marcar(p.sujas, { cima: presas.cima, baixo: presas.baixo, pes: presas.pes, extra: presas[extra] })
  }) // eslint-disable-line react-hooks/exhaustive-deps

  function girar() {
    const m = motor.current; if (!m || girando) return
    if (!por.cima.length || !por.baixo.length) return p.avisar('Cadastre pelo menos uma peça de cima e uma de baixo')
    const novo = { ...sel }, notas: string[] = []; let mexeu = false
    for (const v of VAGAS) {
      if (presas[v] || !por[v].length) continue
      const limpas = por[v].filter(x => !p.sujas.has(x.id)).map(x => x.id as string | null)
      if (EXTRAS.includes(v as Extra)) { const op = [...limpas, ...limpas.map(() => null)]; if (op.length) { novo[v] = op[Math.floor(Math.random() * op.length)]; mexeu = true } continue } // extra: metade das vezes sem
      const op = limpas.filter(x => x !== sel[v]); if (!op.length) { if (!limpas.length) notas.push(`${NOME[v]}: tudo sujo`); continue }
      novo[v] = op[Math.floor(Math.random() * op.length)]; mexeu = true
    }
    if (notas.length) p.avisar(notas.join(' · '))
    if (!mexeu) { if (!notas.length) p.avisar('Tudo preso ou sem outra peça limpa. Solte uma roda para girar.'); return }
    setGirando(true); setSel(novo)
    m.girar(Object.fromEntries((['cima', 'baixo', 'pes', extra] as Vaga[]).filter(v => novo[v] !== sel[v]).map(v => [roda(v), novo[v] ?? ''])))
  }
  const levar = (s: Partial<Sel>) => { if (girando) return; setSel({ ...sel, ...s }); setFolha(null) }
  const ids = VAGAS.map(v => sel[v]).filter((x): x is string => Boolean(x))
  const mesmo = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x))
  const usandoEste = Boolean(usado && mesmo(usado.pecas, ids))
  const sug = r.sugestao(), naSugestao = VAGAS.every(v => sel[v] === (sug.sel[v] ?? (EXTRAS.includes(v as Extra) ? null : por[v][0]?.id ?? null)))
  const registrar = async (o: { ocasiao?: string; lugar?: string } = {}) => {
    const res = await registrarUso({ data: p.hoje, look_id: null, pecas: ids, ocasiao: o.ocasiao ?? usado?.ocasiao ?? p.ocasiao, lugar: o.lugar ?? usado?.lugar ?? null }).catch(() => ({ erro: 'Sem conexão.' }))
    if (res.erro) { p.avisar(res.erro); return false }
    router.refresh(); return true
  }
  const usarHoje = async () => { if (usandoEste) return setVestido(true); setOcupado(true); if (await registrar()) setVestido(true); setOcupado(false) }
  const salvarLook = () => p.montar({ nome: '', ocasiao: p.ocasiao, favorito: false, itens: ids.map((id, k) => posicaoPara(peca(id)!, k)) })
  const limpas = (v: Vaga) => por[v].filter(x => !p.sujas.has(x.id)).length
  const nSujas = p.ativas.filter(x => p.sujas.has(x.id)).length
  const trocaSom = () => { const s = !som; setSom(s); localStorage.setItem('gw-som', s ? 'sim' : 'nao'); if (motor.current) { motor.current.som = s; if (s) motor.current.destravarSom() } }

  const paineis: Record<Painel, React.ReactNode> = {
    diario: <Diario p={p} r={r} cods={cods} limpas={limpas('cima') * limpas('baixo')} nSujas={nSujas} levar={levar} />,
    mapa: <Mapa p={p} r={r} cods={cods} girando={girando} levar={levar} />,
    pecas: <Pecas p={p} r={r} cods={cods} levar={levar} />,
  }
  return (
    <div className="gw-mesa" data-folha={folha ?? undefined}>
      <aside className="gw-col gw-esq">{paineis.diario}</aside>
      <section className="gw-meio">
        <div className="gw-palco" ref={palco} aria-label="Rodas de roupa: arraste para trocar, toque na peça do meio para abrir a ficha">
          <svg ref={svg} className="gw-dentes" aria-hidden="true"><g data-roda="cima" /><g data-roda="baixo" /><g data-roda="pes" /><g data-roda="extra" /></svg>
          <div ref={trilho} className="gw-trilho" />
          <i className="gw-pt e" /><i className="gw-pt d" />
          <div className="gw-mini"><b>{limpas('cima') * limpas('baixo')}</b><span>limpos</span></div>
          <div className="gw-extras" role="group" aria-label="Roda do lado">{EXTRAS.map(v => <button key={v} aria-pressed={extra === v} disabled={girando} onClick={() => setExtra(v)}>{NOME[v]}{sel[v] && <i />}</button>)}</div>
          <button className="gw-som" onClick={trocaSom} aria-label={som ? 'Desligar o som' : 'Ligar o som'}>{som ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
        </div>
        <div className="gw-placa">
          <button className="gw-girar" onClick={girar} disabled={girando}>Girar<small>barra de espaço</small></button>
          <div className="gw-cods" aria-live="polite">
            <b>{girando ? '··· ' : cima ? cods.get(cima.id) : '—'}<i>×</i>{girando ? ' ···' : baixo ? cods.get(baixo.id) : '—'}</b>
            <span>{girando ? 'Girando…' : usandoEste ? 'Você está usando este' : naSugestao && sug.pqs.length ? `Sugestão de hoje · ${sug.pqs.slice(0, 2).join(' · ')}` : leitura(cima?.cor ?? null, baixo?.cor ?? null)}
              {!girando && !naSugestao && ids.length > 0 && <button className="gw-lnk" onClick={() => levar(sug.sel)}>Sugestão de hoje</button>}</span>
          </div>
          <div className="gw-atos">
            <button onClick={salvarLook} disabled={girando || !ids.length} aria-label="Salvar look" title="Salvar look"><Bookmark size={16} /></button>
            <button onClick={() => setVestido(true)} disabled={girando || !cima || !baixo}><Box size={16} />3D</button>
            <button className={usandoEste ? '' : 'pri'} onClick={usarHoje} disabled={girando || ocupado || !cima || !baixo}><Check size={16} />{usandoEste ? 'Usando hoje' : 'Usar hoje'}</button>
          </div>
          <div className="gw-vagas">{(['cima', 'baixo', 'pes', extra] as Vaga[]).map(v => { const x = peca(sel[v]), suja = Boolean(x && p.sujas.has(x.id))
            return <div key={v} className={presas[v] ? 'presa' : ''}><span><small>{NOME[v]}</small>{girando && !presas[v] ? '…' : x?.nome ?? 'Nada'}</span>
              <button aria-pressed={Boolean(presas[v])} disabled={girando || !por[v].length} onClick={() => setPresas({ ...presas, [v]: !presas[v] })} aria-label={`${presas[v] ? 'Soltar' : 'Segurar'} ${NOME[v]}`} title={presas[v] ? 'Soltar' : 'Segurar'}>{presas[v] ? <Lock size={14} /> : <LockOpen size={14} />}</button>
              <button className="suja" aria-pressed={suja} disabled={girando || !x} onClick={() => p.sujar([x!.id], !suja)} aria-label={`${NOME[v]}: ${suja ? 'marcar como limpa' : 'marcar como suja'}`} title={suja ? 'Suja' : 'Marcar como suja'}><Droplets size={14} /></button></div> })}</div>
        </div>
        <nav className="gw-nav" aria-label="Painéis">{([['diario', 'Diário'], ['mapa', 'Mapa'], ['pecas', 'Peças']] as const).map(([k, n]) => <button key={k} onClick={() => setFolha(k)}>{n}</button>)}</nav>
      </section>
      <aside className="gw-col gw-dir">
        <div className="gw-abas" role="tablist">{([['mapa', 'Mapa de cores'], ['pecas', `Peças · ${p.ativas.length}`]] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={painel === k} onClick={() => setPainel(k)}>{n}</button>)}</div>
        {paineis[painel]}
      </aside>
      {folha && <><div className="gw-fundo" onClick={() => setFolha(null)} /><div className="gw-folha" role="dialog" aria-label={folha}>
        <button className="gw-x" onClick={() => setFolha(null)} aria-label="Fechar"><X size={18} /></button>{paineis[folha]}</div></>}
      {vestido && cima && baixo && <Vestido p={p} cima={cima} baixo={baixo} pes={peca(sel.pes)} extras={EXTRAS.map(v => peca(sel[v])).filter((x): x is PecaLinha => Boolean(x))} cods={cods}
        usado={usandoEste ? usado : null} registrar={registrar} salvarLook={salvarLook} fechar={() => setVestido(false)} />}
    </div>
  )
}

type PropsPainel = { p: Ctx; r: Estado; cods: Map<string, string>; levar: (s: Partial<Sel>) => void }
const Ficha2 = ({ a, b }: { a?: PecaLinha | null; b?: PecaLinha | null }) => <i className="gw-chip" style={{ '--a': tonDe(a), '--b': tonDe(b) } as React.CSSProperties} />

/** Quantos looks limpos restam, o de hoje e os últimos sete dias. */
function Diario({ p, r, cods, limpas, nSujas, levar }: PropsPainel & { limpas: number; nSujas: number }) {
  const par = (u: Usado) => { const s = r.doUso(u.pecas), a = p.pecas.find(x => x.id === s.cima), b = p.pecas.find(x => x.id === s.baixo); return { s, a, b, txt: `${cods.get(s.cima ?? '') ?? '—'} × ${cods.get(s.baixo ?? '') ?? '—'}` } }
  const total = r.por.cima.length * r.por.baixo.length
  const hoje = r.usado && par(r.usado)
  return <div className="gw-diario">
    <div className="gw-num"><span>Looks limpos</span><b>{limpas}</b><i>/{total}</i></div>
    <p>{nSujas > 0 ? <><em>{nSujas} {nSujas === 1 ? 'peça suja' : 'peças sujas'}</em> · <button className="gw-lnk" onClick={() => p.sujar(p.ativas.filter(x => p.sujas.has(x.id)).map(x => x.id), false)}>Roupa lavada</button></> : 'Tudo limpo'}</p>
    <h2>Hoje</h2>
    {hoje ? <button className="gw-dia" onClick={() => levar(hoje.s)}><Ficha2 a={hoje.a} b={hoje.b} /><b>{hoje.txt}</b><small>{r.usado!.lugar ?? r.usado!.ocasiao}</small></button> : <p className="gw-txt">Nada registrado. Gire e toque em Usar hoje.</p>}
    <h2>Últimos sete dias</h2>
    <ol>{Array.from({ length: 7 }, (_, k) => { const d = diaMenos(p.hoje, k + 1), u = p.usados.find(x => x.data === d), x = u && par(u)
      return <li key={d}><button className="gw-dia" disabled={!x} onClick={() => x && levar(x.s)}><span>{diaCurto(d)}</span>{x ? <><Ficha2 a={x.a} b={x.b} /><b>{x.txt}</b></> : '—'}</button></li> })}</ol>
    <h2>Como para</h2>
    <p className="gw-txt"><b>Girar</b> para cada roda numa peça limpa, por acaso. <b>Segure</b> uma roda para manter a peça e girar só o resto. Peça suja fica de fora até <b>Roupa lavada</b>.</p>
  </div>
}

/** Cada parte de cima contra cada parte de baixo, só pelas cores. */
function Mapa({ p, r, cods, girando, levar }: PropsPainel & { girando: boolean }) {
  const [oc, setOc] = useState<string | null>(null)
  const muitas = r.por.cima.length > 12 || r.por.baixo.length > 9
  const serve = (x: PecaLinha) => !oc || !muitas || !x.ocasioes.length || x.ocasioes.includes(oc)
  const cs = r.por.cima.filter(serve), bs = r.por.baixo.filter(serve)
  const vezes = useMemo(() => { const m = new Map<string, number>(); for (const u of p.usados) for (const a of u.pecas) for (const b of u.pecas) if (a !== b) m.set(`${a}|${b}`, (m.get(`${a}|${b}`) ?? 0) + 1); return m }, [p.usados])
  if (!r.por.cima.length || !r.por.baixo.length) return <p className="gw-txt">Com uma peça de cima e uma de baixo, o mapa começa a aparecer.</p>
  const usadas = cs.reduce((n, a) => n + bs.filter(b => vezes.has(`${a.id}|${b.id}`)).length, 0)
  return <div className="gw-mapa">
    {muitas && <div className="gw-ocs">{[null, ...OCASIOES].map(o => <button key={o ?? 'todas'} aria-pressed={oc === o} onClick={() => setOc(o)}>{o ?? 'Todas'}</button>)}</div>}
    <p><b>{usadas}</b> de {cs.length * bs.length} looks usados</p>
    <div className="gw-rola"><div className={`gw-grade${bs.length > 7 ? ' densa' : ''}`} style={{ gridTemplateColumns: `48px repeat(${bs.length}, minmax(${bs.length > 7 ? 16 : 22}px, 1fr))` }}>
      <span />{bs.map(b => <span key={b.id} className={`cab${b.id === r.sel.baixo ? ' on' : ''}`} title={b.nome}><b>{cods.get(b.id)}</b><i style={{ background: tonDe(b) }} /></span>)}
      {cs.map(a => <LinhaMapa key={a.id} a={a} />)}
    </div></div>
    <p className="gw-txt">Linhas são as peças de cima; colunas, as de baixo. Toque num quadro para levar o par às rodas.<br /><i className="k1" />já usado <i className="k2" />hoje <i className="k3" />nas rodas</p>
  </div>
  function LinhaMapa({ a }: { a: PecaLinha }) {
    return <><span className={`lin${a.id === r.sel.cima ? ' on' : ''}`} title={a.nome}>{cods.get(a.id)}</span>{bs.map(b => { const n = vezes.get(`${a.id}|${b.id}`) ?? 0, hoje = r.usado?.pecas.includes(a.id) && r.usado.pecas.includes(b.id), suja = p.sujas.has(a.id) || p.sujas.has(b.id)
      const t = `${a.nome} com ${b.nome}${n ? ` · usado ${n}×` : ''}${suja ? ' · suja' : ''}`
      return <button key={b.id} title={t} aria-label={t} onClick={() => levar({ cima: a.id, baixo: b.id })} style={{ '--a': tonDe(a), '--b': tonDe(b) } as React.CSSProperties}
        className={`q${n ? ' usado' : ''}${hoje ? ' hoje' : ''}${!girando && a.id === r.sel.cima && b.id === r.sel.baixo ? ' aqui' : ''}${suja ? ' suja' : ''}`} /> })}</>
  }
}

/** O armário em lista, por roda. */
function Pecas({ p, r, cods, levar }: PropsPainel) {
  const usos = useMemo(() => usosPorPeca(p.usados), [p.usados])
  return <div className="gw-pecas">
    <button className="gw-mais" onClick={p.adicionar}><Plus size={15} />Adicionar peças</button>
    {VAGAS.filter(v => r.por[v].length).map(v => <section key={v}><h2>{NOME[v]} · {r.por[v].length}</h2>
      <ul>{r.por[v].map(x => { const suja = p.sujas.has(x.id)
        return <li key={x.id} className={`${suja ? 'suja' : ''}${r.sel[v] === x.id ? ' on' : ''}`}>
          <button className="pr" onClick={() => { if (EXTRAS.includes(v as Extra)) r.setExtra(v as Extra); levar({ [v]: x.id }) }}><Foto p={x} /><b>{cods.get(x.id)}</b><small>×{usos.get(x.id)?.n ?? 0}</small><span>{x.nome}</span></button>
          <button className="ic" aria-pressed={suja} onClick={() => p.sujar([x.id], !suja)} aria-label={`${x.nome}: ${suja ? 'marcar como limpa' : 'marcar como suja'}`}><Droplets size={14} /></button>
          <button className="ic" onClick={() => p.verPeca(x)} aria-label={`Abrir ${x.nome}`}><Pencil size={14} /></button></li> })}</ul></section>)}
    {!p.ativas.length && <p className="gw-txt">Mande as fotos pelo iPhone com o Atalho “Peças no Nucleus” ou toque em Adicionar peças. O fundo sai aqui mesmo, no navegador.</p>}
  </div>
}
