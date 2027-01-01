'use client'
// Hoje: o look de um lado e a grade de peças do outro. Arrastar troca cada parte; tocar numa parte mostra as opções dela na grade.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bookmark, Box, ChevronLeft, ChevronRight, Pencil, Plus, Shuffle, X } from 'lucide-react'
import { OCASIOES, porques, sugerir, vagaDoTipo, type Clima, type Vaga } from '@/lib/guarda-roupa'
import { fotoUrl, type PecaLinha } from '@/lib/guarda-roupa-dados'
import { IDS, Motor, type Geometria, type RodaId } from './motor'
import { Foto } from './dialogos'
import { Figura } from './figura'
import { posicaoPara } from './looks'
import { apagarUso, registrarUso } from './acoes'
import type { Ctx } from './tela'

type Extra = 'camada' | 'acessorio' | 'perfume'
type Sel = Record<Vaga, string | null>
const VAGAS: Vaga[] = ['cima', 'baixo', 'pes', 'camada', 'acessorio', 'perfume']
const EXTRAS: Extra[] = ['camada', 'acessorio', 'perfume']
const ehExtra = (v: Vaga): v is Extra => (EXTRAS as Vaga[]).includes(v)
const NOME: Record<Vaga, string> = { cima: 'Partes de cima', baixo: 'Calças e bermudas', pes: 'Calçados', camada: 'Jaquetas e moletons', acessorio: 'Acessórios', perfume: 'Perfumes' }
const CURTO: Record<Extra, string> = { camada: 'Jaqueta', acessorio: 'Acessório', perfume: 'Perfume' }
const SEM_CLIMA: Clima = { min: 18, max: 26, chuva: 0, chuvaHora: null, codigo: 2 }

/** Estado do look; mora na tela para sobreviver à troca de abas. */
export function useRodas(p: Ctx) {
  const por = useMemo(() => Object.fromEntries(VAGAS.map(v => [v, p.ativas.filter(x => vagaDoTipo(x.tipo) === v)])) as Record<Vaga, PecaLinha[]>, [p.pecas]) // eslint-disable-line react-hooks/exhaustive-deps
  const usado = p.usados.find(u => u.data === p.hoje) ?? null
  const doUso = (ids: string[]) => { const s = Object.fromEntries(VAGAS.map(v => [v, null])) as Sel; for (const id of ids) { const x = p.pecas.find(y => y.id === id); if (x) s[vagaDoTipo(x.tipo)] ??= id } return s }
  // Cima, baixo e calçado sempre param em alguma peça; os extras podem ficar vazios.
  const completa = (s: Sel) => Object.fromEntries(VAGAS.map(v => [v, por[v].some(x => x.id === s[v]) ? s[v] : ehExtra(v) ? null : por[v][0]?.id ?? null])) as Sel
  const sugestao = () => {
    const s = sugerir({ pecas: p.ativas, usos: p.usados, clima: p.clima ?? SEM_CLIMA, ocasiao: p.ocasiao, hoje: p.hoje })
    return { sel: completa({ ...doUso([]), ...Object.fromEntries(s.map(x => [x.vaga, x.peca.id])) } as Sel),
      porque: p.clima ? porques(s, { clima: p.clima, ocasiao: p.ocasiao, motivoOcasiao: p.motivo, usos: p.usados, hoje: p.hoje }).slice(0, 2).join(', ') : 'Sugestão de hoje' }
  }
  const [bruta, setSel] = useState<Sel>(() => usado ? doUso(usado.pecas) : sugestao().sel)
  const [foco, setFoco] = useState<Vaga>('cima')
  return { por, usado, sel: completa(bruta), setSel, sugestao, doUso, foco, setFoco }
}

export function Hoje({ ctx: p, r, som }: { ctx: Ctx; r: ReturnType<typeof useRodas>; som: boolean }) {
  const { por, sel, setSel, usado, foco, setFoco } = r
  const router = useRouter()
  const palco = useRef<HTMLDivElement>(null), trilho = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), motor = useRef<Motor | null>(null), grade = useRef<HTMLDivElement>(null)
  const [girando, setGirando] = useState(false)
  const [tres, setTres] = useState(false)
  const [folha, setFolha] = useState(false) // no iPhone, a grade sobe como folha
  const [geo, setGeo] = useState<Geometria | null>(null)
  const [sobre, setSobre] = useState<RodaId | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const peca = (id: string | null) => id ? p.pecas.find(x => x.id === id) ?? null : null
  const cima = peca(sel.cima), baixo = peca(sel.baixo)
  const em3d = tres && Boolean(cima && baixo)

  // O motor guarda estes avisos uma vez; a ref entrega sempre a versão desta renderização.
  const vivo = useRef({ mudou: (_: RodaId, __: string) => {}, tocou: (_: RodaId, __: string) => {}, adicionar: () => {} })
  useEffect(() => { vivo.current = {
    mudou: (v, id) => { setSel({ ...sel, [v]: id }); setFoco(v) },
    tocou: (v, id) => { const estreito = matchMedia('(max-width: 900px)').matches; const x = peca(id); if (foco === v && (!estreito || folha) && x) p.verPeca(x); else focar(v) }, adicionar: p.adicionar } })
  useEffect(() => {
    const m = new Motor(palco.current!, trilho.current!, svg.current!, { mudou: (v, id) => vivo.current.mudou(v, id), tocou: (v, id) => vivo.current.tocou(v, id), vazia: () => vivo.current.adicionar(),
      parou: () => setGirando(false), mediu: setGeo, passou: setSobre })
    motor.current = m
    return () => { m.destruir(); motor.current = null }
  }, [])
  useEffect(() => { if (motor.current) motor.current.som = som }, [som])
  useEffect(() => { for (const v of IDS) motor.current?.pecas(v, por[v].map(x => ({ id: x.id, src: fotoUrl(x), nome: x.nome })), sel[v]) }) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { grade.current?.scrollTo(0, 0) }, [foco])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ehExtra(foco)) { e.preventDefault(); motor.current?.virar(foco as RodaId, e.key === 'ArrowRight' ? 1 : -1) }
    }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  }, [foco])

  const focar = (v: Vaga) => { setFoco(v); setFolha(true) }
  const levar = (s: Partial<Sel>) => { if (girando) return; motor.current?.destravarSom(); setSel({ ...sel, ...s }) }
  const sortear = () => {
    const m = motor.current; if (!m || girando) return
    const novo = { ...sel }; let mexeu = false
    for (const v of IDS) { const op = por[v].filter(x => x.id !== sel[v]); if (op.length) { novo[v] = op[Math.floor(Math.random() * op.length)].id; mexeu = true } }
    if (!mexeu) return p.avisar('Cadastre mais peças para sortear')
    setTres(false); setGirando(true); setSel(novo)
    m.girar(Object.fromEntries(IDS.filter(v => novo[v] !== sel[v]).map(v => [v, novo[v]!])))
  }
  const ids = VAGAS.map(v => sel[v]).filter((x): x is string => Boolean(x))
  const usando = Boolean(usado && usado.pecas.length === ids.length && ids.every(x => usado.pecas.includes(x)))
  const sug = r.sugestao(), naSugestao = VAGAS.every(v => sel[v] === sug.sel[v])
  const rodar = async (f: () => Promise<{ erro?: string }>, msg?: string) => {
    setOcupado(true); const x = await f().catch(() => ({ erro: 'Sem conexão.' })); setOcupado(false)
    if (x.erro) return p.avisar(x.erro); if (msg) p.avisar(msg); router.refresh()
  }
  const registrar = (o: { ocasiao?: string; lugar?: string } = {}, msg?: string) =>
    rodar(() => registrarUso({ data: p.hoje, look_id: null, pecas: ids, ocasiao: o.ocasiao ?? usado?.ocasiao ?? p.ocasiao, lugar: o.lugar ?? usado?.lugar ?? null }), msg)
  const y = geo && { cima: geo.cy - .42 * geo.p, baixo: geo.cy + .45 * geo.p, pes: geo.yP - .17 * geo.p }

  return (
    <div className={`gw-hoje${folha ? ' gw-aberta' : ''}`}>
      <div className={`gw-look${em3d ? ' tres' : ''}`}>
        <div className="gw-palco" ref={palco} aria-label="Look: arraste cada parte para trocar, toque para ver as opções">
          <svg ref={svg} className="gw-dentes" aria-hidden="true"><g data-roda="cima" /><g data-roda="baixo" /><g data-roda="pes" /></svg>
          <div ref={trilho} className="gw-trilho" />
        </div>
        {em3d && <Figura cima={cima!} baixo={baixo!} pes={peca(sel.pes)} />}
        {!em3d && !girando && geo && y && !ehExtra(foco) && por[foco].length > 1 && ([-1, 1] as const).map(d =>
          <button key={d} className="gw-ic gw-seta" style={{ left: geo.cx + d * .5 * geo.p, top: y[foco as RodaId] }} onClick={() => motor.current?.virar(foco as RodaId, d)} aria-label={d < 0 ? 'Peça anterior' : 'Próxima peça'}>
            {d < 0 ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button>)}
        {sobre && !em3d && !girando && <span className="gw-nome">{peca(sel[sobre])?.nome}</span>}
        <div className="gw-extras">{EXTRAS.map(v => { const x = peca(sel[v])
          return <button key={v} aria-pressed={foco === v} onClick={() => focar(v)} title={x?.nome ?? CURTO[v]} aria-label={`${CURTO[v]}: ${x?.nome ?? 'nada'}`}><span>{x ? <Foto p={x} /> : <Plus size={20} />}</span><small>{CURTO[v]}</small></button> })}</div>
      </div>
      <div className="gw-barra">
        {usando ? <div className="gw-onde">
          <select value={usado!.ocasiao ?? ''} disabled={ocupado} onChange={e => registrar({ ocasiao: e.target.value })} aria-label="Ocasião">{!usado!.ocasiao && <option value="">Ocasião</option>}{OCASIOES.map(o => <option key={o}>{o}</option>)}</select>
          <input key={usado!.id} defaultValue={usado!.lugar ?? ''} placeholder="Lugar, se quiser" aria-label="Lugar" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            onBlur={e => e.target.value !== (usado!.lugar ?? '') && registrar({ lugar: e.target.value })} /></div>
          : <p>{!ids.length ? 'Adicione suas peças para montar o primeiro look.' : naSugestao ? sug.porque : <button className="gw-lnk" disabled={girando} onClick={() => levar(sug.sel)}>Voltar à sugestão de hoje</button>}</p>}
        <div className="gw-atos">
          <button className="gw-ic" onClick={sortear} disabled={girando} aria-label="Sortear um look" title="Sortear"><Shuffle size={20} /></button>
          <button className="gw-ic" aria-pressed={em3d} onClick={() => setTres(!em3d)} disabled={girando || !cima || !baixo} aria-label="Ver em 3D" title="Ver em 3D"><Box size={20} /></button>
          <button className="gw-ic" onClick={() => p.montar({ nome: '', ocasiao: p.ocasiao, favorito: false, itens: ids.map((id, k) => posicaoPara(peca(id)!, k)) })} disabled={girando || !ids.length} aria-label="Salvar look" title="Salvar look"><Bookmark size={20} /></button>
          <button className={`gw-pri${usando ? ' feito' : ''}`} disabled={girando || ocupado || !cima || !baixo} title={usando ? 'Tocar de novo tira de hoje' : undefined}
            onClick={() => usando ? rodar(() => apagarUso(usado!.id), 'Tirado de hoje') : registrar({}, 'Registrado para hoje')}>{usando ? 'Usando hoje' : 'Usar hoje'}</button>
        </div>
      </div>
      <aside className="gw-lado">
        <div className="gw-cab"><h2>{NOME[foco]}</h2><button className="gw-lnk" onClick={p.adicionar}>Adicionar</button><button className="gw-ic gw-fecha" onClick={() => setFolha(false)} aria-label="Fechar"><X size={20} /></button></div>
        <div className="gw-grade" ref={grade}>
          {ehExtra(foco) && por[foco].length > 0 && <div className={`gw-ca${sel[foco] ? '' : ' on'}`}><button onClick={() => levar({ [foco]: null })}><span><X size={22} /></span><small>Nada</small></button></div>}
          {por[foco].map(x => <div key={x.id} className={`gw-ca${sel[foco] === x.id ? ' on' : ''}`}>
            <button onClick={() => levar({ [foco]: x.id })} aria-pressed={sel[foco] === x.id}><span><Foto p={x} /></span><small>{x.nome}</small></button>
            <button className="gw-ic" onClick={() => p.verPeca(x)} aria-label={`Ficha de ${x.nome}`}><Pencil size={16} /></button></div>)}
          {!por[foco].length && <p className="gw-vazio">Nada aqui ainda. Mande as fotos pelo iPhone com o Atalho “Peças no Nucleus” ou toque em Adicionar. O fundo sai sozinho.</p>}
        </div>
      </aside>
    </div>
  )
}
