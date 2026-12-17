'use client'
// Guia gastronômico (M24): a camada "Comer" de Lugares. O seu guia de capa vermelha: talheres (1 a 3) são seus,
// pratos guardados por lugar, "onde comer agora", ranking por categoria, lista "quero ir" com a origem e o gasto vindo das Finanças.
// Localização só quando você toca em "Perto de mim"; horário do OpenStreetMap só quando você pede.
import { useMemo, useState } from 'react'
import { Clock, ExternalLink, LocateFixed, Pencil, Plus, Trash2, Utensils } from 'lucide-react'
import { OCASIOES, abertoAgora, ehComer, fmtDist, hhmm, lerHorario, ondeComerAgora, ranking, type Prato } from '@/lib/comer'
import { Campo, dm, useRodar } from '../mundo-comum'
import { apagarPrato, salvarGuia, salvarPrato, type DadosGuia, type DadosPrato } from './acoes'
import Mapa, { type Pino } from './mapa'
import type { Categoria } from './categorias'
import type { Lugar, Visita } from './tela'

export type Gasto = { total: number; n: number; medio: number; ultima: string }
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n >= 100 ? 0 : 2 })
const precoS = (n: number | null) => n == null ? '' : n ? '$'.repeat(n) : 'grátis'
const VEREDITO = { sempre: 'Sempre peço', bom: 'Bom', nunca: 'Nunca mais' } as const

/** Agora em São Paulo: dia (0 = segunda) e minutos. */
function agoraSP() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]))
  return { dia: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) }
}
export function Talheres({ n, tam = 14 }: { n: number | null | undefined; tam?: number }) {
  if (!n) return null
  return <span className="gg-talheres" aria-label={`${n} ${n === 1 ? 'talher' : 'talheres'}`}>{Array.from({ length: n }, (_, k) => <Utensils key={k} size={tam} />)}</span>
}
function Status({ l }: { l: Lugar }) {
  const a = abertoAgora(lerHorario(l.horario), agoraSP().dia, agoraSP().min)
  if (!a) return null
  return <span className={`gg-ab${a.aberto ? ' on' : ''}`}>{a.aberto ? `aberto${a.ate != null ? ` até ${hhmm(a.ate)}` : ''}` : a.abre != null ? `abre ${hhmm(a.abre)}` : 'fechado hoje'}</span>
}

// ---------- A aba do guia ----------
export function Guia({ lugares, visitas, pratos, gastos, cats, pronto, abrir }: { lugares: Lugar[]; visitas: Visita[]; pratos: Prato[]; gastos: Record<string, Gasto>; cats: Categoria[]; pronto: boolean; abrir: (id: string) => void }) {
  const icones = useMemo(() => new Map(cats.map(c => [c.nome, c.icone])), [cats])
  const comer = lugares.filter(l => ehComer(l, icones))
  const nVis = useMemo(() => { const m = new Map<string, number>(); for (const v of visitas) m.set(v.lugar_id, (m.get(v.lugar_id) ?? 0) + 1); return m }, [visitas])
  const pratosDe = useMemo(() => { const m = new Map<string, Prato[]>(); for (const p of pratos) m.set(p.lugar_id, [...m.get(p.lugar_id) ?? [], p]); return m }, [pratos])
  const catsPrato = useMemo(() => new Map([...pratosDe].map(([id, ps]) => [id, ps.flatMap(p => [p.nome, p.categoria ?? ''])])), [pratosDe])
  const [perto, setPerto] = useState<{ lat: number; lng: number } | null>(null)
  const [achando, setAchando] = useState(false)
  const [aberto, setAberto] = useState(true)
  const [precoMax, setPrecoMax] = useState<number | null>(null)
  const [ocasiao, setOcasiao] = useState<string | null>(null)
  const [vontade, setVontade] = useState('')
  const [erroLoc, setErroLoc] = useState('')
  const { dia, min } = agoraSP()
  const res = ondeComerAgora(comer, { perto, raio: 3000, aberto, precoMax, ocasiao, vontade: vontade.trim() || null }, dia, min, nVis, catsPrato)
  const rk = ranking(pratos)
  const [cat, setCat] = useState<string | null>(null)
  const top = rk.find(r => r.categoria === cat) ?? rk[0]
  const quero = comer.filter(l => !nVis.get(l.id))
  const gastosL = comer.filter(l => gastos[l.id]).sort((a, b) => gastos[b.id].total - gastos[a.id].total)
  const totalFora = gastosL.reduce((s, l) => s + gastos[l.id].total, 0), vezesFora = gastosL.reduce((s, l) => s + gastos[l.id].n, 0)
  const sugestoes = [...new Set([...comer.map(l => l.cozinha).filter(Boolean) as string[], ...rk.map(r => r.categoria)])].slice(0, 10)
  const nomeL = (id: string) => lugares.find(l => l.id === id)?.nome ?? ''
  const pinos: Pino[] = res.filter(x => x.l.lat != null && x.l.lng != null).slice(0, 40).map(x => ({ id: x.l.id, lat: x.l.lat!, lng: x.l.lng!, nome: x.l.nome, letra: String(x.l.talheres ?? '•'), cor: x.ab?.aberto ? '#d6452b' : '#8a93a6', quero: !nVis.get(x.l.id) }))
  const localizar = () => {
    if (perto) { setPerto(null); return }
    if (!navigator.geolocation) return setErroLoc('Este aparelho não dá a localização.')
    setAchando(true); setErroLoc('')
    navigator.geolocation.getCurrentPosition(p => { setPerto({ lat: p.coords.latitude, lng: p.coords.longitude }); setAchando(false) },
      () => { setErroLoc('Sem permissão de localização. No iPhone: Ajustes › Privacidade › Serviços de Localização.'); setAchando(false) }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 })
  }

  return (
    <div className="gg">
      <header className="gg-capa">
        <small>Guia particular · {comer.length} lugares · {pratos.length} pratos</small>
        <h2 className="titulo">Onde comer</h2>
        {!pronto && <p className="gg-aviso">Para guardar pratos, talheres e horários, rode a migração 0025 no Supabase.</p>}
      </header>

      <section className="gg-sec">
        <div className="gg-rot"><b>Onde comer agora</b><span>{res.length} {res.length === 1 ? 'opção' : 'opções'}</span></div>
        <div className="gg-filtros">
          <button className="lv-chip" aria-pressed={Boolean(perto)} disabled={achando} onClick={localizar}><LocateFixed size={14} />{achando ? 'Achando…' : perto ? 'Perto de mim (3 km)' : 'Perto de mim'}</button>
          <button className="lv-chip" aria-pressed={aberto} onClick={() => setAberto(!aberto)}><Clock size={14} />Aberto agora</button>
          {[1, 2, 3].map(n => <button key={n} className="lv-chip" aria-pressed={precoMax === n} onClick={() => setPrecoMax(precoMax === n ? null : n)}>até {precoS(n)}</button>)}
          {OCASIOES.map(o => <button key={o} className="lv-chip" aria-pressed={ocasiao === o} onClick={() => setOcasiao(ocasiao === o ? null : o)}>{o}</button>)}
        </div>
        <input className="lv-busca" list="gg-vontades" placeholder="Vontade de… (ramen, pizza, pastel)" value={vontade} onChange={e => setVontade(e.target.value)} aria-label="Vontade de comer" />
        <datalist id="gg-vontades">{sugestoes.map(s => <option key={s} value={s} />)}</datalist>
        {erroLoc && <p className="lv-vazio">{erroLoc}</p>}
        {pinos.length > 0 && <div className="gg-mapa"><Mapa pinos={pinos} aoAbrir={abrir} /></div>}
        <div className="gg-lista">
          {res.slice(0, 12).map(({ l, dist }) => { const best = (pratosDe.get(l.id) ?? []).find(p => p.veredito === 'sempre')
            return <button key={l.id} className="gg-it" onClick={() => abrir(l.id)}>
              <span className="gg-it-t"><b>{l.nome}</b><Talheres n={l.talheres} /></span>
              <small>{[l.cozinha ?? l.tipo, precoS(l.preco), l.preco_pessoa ? `~${brl(Number(l.preco_pessoa))}/pessoa` : '', dist != null && fmtDist(dist), nVis.get(l.id) ? `foi ${nVis.get(l.id)}×` : 'quero ir'].filter(Boolean).join(' · ')}</small>
              <span className="gg-it-b"><Status l={l} />{best && <em>peça: {best.nome}</em>}</span>
            </button> })}
          {!res.length && <p className="lv-vazio">{comer.length ? 'Nada com esses filtros. Tire "Aberto agora" ou aumente o preço.' : 'Nenhum lugar de comer ainda. Cadastre restaurantes, bares e cafés em Lugares.'}</p>}
        </div>
        <p className="lv-dica">"Aberto agora" usa o horário anotado na ficha; lugar sem horário aparece também.</p>
      </section>

      <div className="gg-duas">
        <section className="gg-sec">
          <div className="gg-rot"><b>Ranking</b><span>meu top 10 por categoria</span></div>
          {!rk.length ? <p className="lv-vazio">Anote pratos com categoria (hambúrguer, pastel, ramen) na ficha dos lugares e o ranking monta sozinho.</p> : <>
            <div className="gg-filtros">{rk.map(r => <button key={r.categoria} className="lv-chip" aria-pressed={top?.categoria === r.categoria} onClick={() => setCat(r.categoria)}>{r.categoria} {r.pratos.length}</button>)}</div>
            <ol className="gg-rank">{top?.pratos.map((p, k) => <li key={p.id}><button onClick={() => abrir(p.lugar_id)}>
              <span className="gg-pos titulo">{k + 1}</span><span><b>{p.nome}</b><small>{nomeL(p.lugar_id)}{p.preco ? ` · ${brl(Number(p.preco))}` : ''}</small></span>
              <span className="gg-nota">{p.nota ? '★'.repeat(p.nota) : ''}{p.veredito === 'sempre' && <em>sempre</em>}</span></button></li>)}</ol>
          </>}
        </section>

        <section className="gg-sec">
          <div className="gg-rot"><b>Quero ir</b><span>{quero.length}</span></div>
          {!quero.length && <p className="lv-vazio">Nada na fila. Cole o link de um lugar em Lugares para guardar.</p>}
          {quero.slice(0, 15).map(l => <div key={l.id} className="gg-quero">
            <button onClick={() => abrir(l.id)}><b>{l.nome}</b><small>{[l.cozinha ?? l.tipo, l.bairro, l.indicou && `indicou: ${l.indicou}`].filter(Boolean).join(' · ')}</small></button>
            {l.indicacao_link && <a className="lv-chip" href={l.indicacao_link} target="_blank" rel="noreferrer"><ExternalLink size={13} />de onde veio</a>}
          </div>)}
        </section>
      </div>

      <section className="gg-sec">
        <div className="gg-rot"><b>Comer fora</b><span>últimos 12 meses, pelas Finanças</span></div>
        {!gastosL.length ? <p className="lv-vazio">Nenhuma compra do extrato bateu com o nome de um lugar de comer. O nome do lugar precisa aparecer na descrição da compra.</p> : <>
          <div className="lv-stats gg-stats"><div className="lv-st lv-st-forte"><span>Total</span><b>{brl(totalFora)}</b></div><div className="lv-st"><span>Vezes</span><b>{vezesFora}</b></div><div className="lv-st"><span>Ticket médio</span><b>{brl(totalFora / vezesFora)}</b></div></div>
          {gastosL.slice(0, 10).map(l => { const g = gastos[l.id]
            return <button key={l.id} className="gg-gasto" onClick={() => abrir(l.id)}><span><b>{l.nome}</b><small>{g.n}× · última {dm(g.ultima)}</small></span><span className="gg-barra"><i style={{ width: `${g.total / gastos[gastosL[0].id].total * 100}%` }} /></span><b>{brl(g.medio)}<small> média</small></b></button> })}
        </>}
      </section>
    </div>
  )
}

// ---------- Na ficha de um lugar de comer ----------
/** Procura o horário do lugar no OpenStreetMap (Overpass), pelo nome, num raio de 120 m do ponto. Só a pedido. */
async function horarioOSM(l: Lugar) {
  if (l.lat == null || l.lng == null) throw new Error('Marque o lugar no mapa antes.')
  const q = `[out:json][timeout:10];nwr(around:120,${l.lat},${l.lng})["opening_hours"]["name"];out tags 30;`
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) })
  if (!r.ok) throw new Error('O OpenStreetMap não respondeu. Tente daqui a pouco.')
  const j = await r.json() as { elements: { tags: Record<string, string> }[] }
  const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, '')
  const alvo = n(l.nome)
  const achado = j.elements.find(e => n(e.tags.name) === alvo) ?? j.elements.find(e => n(e.tags.name).includes(alvo) || alvo.includes(n(e.tags.name)))
  if (!achado) throw new Error('Não achei esse lugar com horário no OpenStreetMap. Escreva à mão.')
  return achado.tags.opening_hours
}

export function CaixaGuia({ l, pratos, gasto, pronto }: { l: Lugar; pratos: Prato[]; gasto?: Gasto; pronto: boolean }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [g, setG] = useState<DadosGuia>({ talheres: l.talheres ?? null, ocasioes: l.ocasioes ?? [], cozinha: l.cozinha ?? '', horario: l.horario ?? '', preco_pessoa: l.preco_pessoa == null ? null : Number(l.preco_pessoa), indicacao_link: l.indicacao_link ?? '' })
  const [editando, setEditando] = useState(false)
  const [prato, setPrato] = useState<DadosPrato | null>(null)
  const [buscando, setBuscando] = useState(false)
  const salvar = (x: DadosGuia) => rodar(() => salvarGuia(l.id, x), 'Guardado no guia', () => setEditando(false))
  const talher = (n: number) => { const x = { ...g, talheres: g.talheres === n ? null : n }; setG(x); salvar(x) }
  const h = lerHorario(g.horario), ag = agoraSP(), a = abertoAgora(h, ag.dia, ag.min)
  const novo: DadosPrato = { lugar_id: l.id, nome: '', categoria: '', nota: null, veredito: 'bom', preco: null, notas: '' }
  const ordem = { sempre: 0, bom: 1, nunca: 2 }

  return <div className="lv-box gg-caixa">
    <div className="gg-caixa-cab"><h3 className="lv-sec">No meu guia</h3>
      <span className="gg-escolha" role="group" aria-label="Talheres">{[1, 2, 3].map(n => <button key={n} aria-pressed={(g.talheres ?? 0) >= n} disabled={ocupado || !pronto} onClick={() => talher(n)} aria-label={`${n} ${n === 1 ? 'talher' : 'talheres'}`}><Utensils size={18} /></button>)}</span></div>
    {!editando ? <>
      <p className="gg-linha">{[g.cozinha, g.preco_pessoa ? `~${brl(g.preco_pessoa)} por pessoa` : '', g.ocasioes.join(', ')].filter(Boolean).join(' · ') || <span className="lv-suave">Sem cozinha, preço ou ocasião.</span>}</p>
      <p className="gg-linha">{g.horario ? <>{a ? <span className={`gg-ab${a.aberto ? ' on' : ''}`}>{a.aberto ? `aberto${a.ate != null ? ` até ${hhmm(a.ate)}` : ''}` : a.abre != null ? `fechado · abre ${hhmm(a.abre)}` : 'fechado hoje'}</span> : null} <small className="lv-suave">{g.horario}</small></> : <span className="lv-suave">Sem horário.</span>}</p>
      {g.indicacao_link && <a className="lv-chip" href={g.indicacao_link} target="_blank" rel="noreferrer"><ExternalLink size={13} />Indicação</a>}
      {gasto && <p className="gg-linha"><b>{brl(gasto.medio)}</b> por vez em média · {gasto.n}× nas Finanças · {brl(gasto.total)} em 12 meses</p>}
      <button className="lv-chip" disabled={!pronto} onClick={() => setEditando(true)}><Pencil size={13} />Editar guia</button>
    </> : <form onSubmit={e => { e.preventDefault(); if (g.horario && !h) return avisar('Não entendi o horário. Ex.: Mo-Fr 11:00-15:00; Sa 12:00-16:00'); salvar(g) }}>
      <div className="mu-grade2">
        <Campo nome="Cozinha"><input value={g.cozinha} placeholder="Japonesa, boteco, pizza" onChange={e => setG({ ...g, cozinha: e.target.value })} /></Campo>
        <Campo nome="Preço por pessoa (R$)"><input type="number" min={0} step="1" inputMode="decimal" value={g.preco_pessoa ?? ''} onChange={e => setG({ ...g, preco_pessoa: e.target.value === '' ? null : Number(e.target.value) })} /></Campo>
      </div>
      <Campo nome="Ocasião"><span className="mu-chips">{OCASIOES.map(o => { const on = g.ocasioes.includes(o)
        return <button type="button" key={o} className="mu-chip" aria-pressed={on} onClick={() => setG({ ...g, ocasioes: on ? g.ocasioes.filter(x => x !== o) : [...g.ocasioes, o] })}>{o}</button> })}</span></Campo>
      <Campo nome="Horário (formato do OpenStreetMap)"><input value={g.horario} placeholder="Mo-Fr 11:00-15:00,18:00-23:00; Sa,Su 12:00-16:00" onChange={e => setG({ ...g, horario: e.target.value })} /></Campo>
      <button type="button" className="lv-chip" disabled={buscando || l.lat == null} title={l.lat == null ? 'Marque o lugar no mapa antes' : ''} onClick={async () => {
        setBuscando(true); try { const x = await horarioOSM(l); setG(v => ({ ...v, horario: x })); avisar('Horário achado no OpenStreetMap. Confira e guarde.') } catch (e) { avisar((e as Error).message) } setBuscando(false)
      }}><Clock size={13} />{buscando ? 'Procurando…' : 'Buscar horário no OpenStreetMap'}</button>
      <Campo nome="Link da indicação (vídeo, post)"><input type="url" value={g.indicacao_link} placeholder="https://" onChange={e => setG({ ...g, indicacao_link: e.target.value })} /></Campo>
      <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button><button type="button" className="botao secundario" onClick={() => setEditando(false)}>Cancelar</button></div>
    </form>}

    <div className="gg-caixa-cab" style={{ marginTop: 14 }}><h3 className="lv-sec">Pratos</h3>
      <button className="lv-chip" disabled={!pronto} onClick={() => setPrato(prato ? null : novo)}><Plus size={13} />Prato</button></div>
    {prato && <form className="gg-prato-f" onSubmit={e => { e.preventDefault(); rodar(() => salvarPrato(prato), prato.id ? 'Prato salvo' : 'Prato anotado', () => setPrato(null)) }}>
      <div className="mu-grade2">
        <Campo nome="Prato"><input autoFocus required value={prato.nome} placeholder="Tonkotsu, pastel de carne" onChange={e => setPrato({ ...prato, nome: e.target.value })} /></Campo>
        <Campo nome="Categoria (para o ranking)"><input value={prato.categoria} placeholder="Ramen, pastel, hambúrguer" onChange={e => setPrato({ ...prato, categoria: e.target.value })} /></Campo>
      </div>
      <Campo nome="Veredito"><span className="mu-chips">{(Object.keys(VEREDITO) as (keyof typeof VEREDITO)[]).map(v => <button type="button" key={v} className={`mu-chip gg-v-${v}`} aria-pressed={prato.veredito === v} onClick={() => setPrato({ ...prato, veredito: v })}>{VEREDITO[v]}</button>)}</span></Campo>
      <div className="mu-grade2">
        <Campo nome="Nota"><span className="mu-chips">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className="mu-chip" aria-pressed={prato.nota === n} onClick={() => setPrato({ ...prato, nota: prato.nota === n ? null : n })}>{n}★</button>)}</span></Campo>
        <Campo nome="Preço (R$)"><input type="number" min={0} step="0.5" inputMode="decimal" value={prato.preco ?? ''} onChange={e => setPrato({ ...prato, preco: e.target.value === '' ? null : Number(e.target.value) })} /></Campo>
      </div>
      <Campo nome="Nota pessoal"><input value={prato.notas} placeholder="Pedir sem cebola" onChange={e => setPrato({ ...prato, notas: e.target.value })} /></Campo>
      <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar prato</button><button type="button" className="botao secundario" onClick={() => setPrato(null)}>Cancelar</button></div>
    </form>}
    {!pratos.length && !prato && <p className="lv-vazio">O melhor pastel, o ramen de sempre, o que nunca mais pedir: anote aqui.</p>}
    <div className="gg-pratos">{[...pratos].sort((a, b) => ordem[a.veredito] - ordem[b.veredito] || (b.nota ?? 0) - (a.nota ?? 0)).map(p => <div key={p.id} className={`gg-prato gg-v-${p.veredito}`}>
      <span><b>{p.nome}</b><small>{[VEREDITO[p.veredito], p.categoria, p.nota && '★'.repeat(p.nota), p.preco && brl(Number(p.preco)), p.notas].filter(Boolean).join(' · ')}</small></span>
      <button className="mu-chip" aria-label="Editar prato" onClick={() => setPrato({ id: p.id, lugar_id: l.id, nome: p.nome, categoria: p.categoria ?? '', nota: p.nota, veredito: p.veredito, preco: p.preco == null ? null : Number(p.preco), notas: p.notas ?? '' })}><Pencil size={13} /></button>
      <button className="mu-chip" aria-label="Apagar prato" disabled={ocupado} onClick={() => confirm(`Apagar ${p.nome}?`) && rodar(() => apagarPrato(p.id))}><Trash2 size={13} /></button>
    </div>)}</div>
  </div>
}
