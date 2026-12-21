'use client'
// Guia gastronômico (M24) dentro de Lugares: na ficha, talheres (1 a 3), pratos, horário e gasto; no menu, o ranking e o gasto do ano.
// Os filtros de "onde comer agora" estão em "Aonde vamos?" (tela.tsx). Horário do OpenStreetMap só quando você pede.
import { useMemo, useState } from 'react'
import { Clock, ExternalLink, Pencil, Plus, Trash2, Utensils } from 'lucide-react'
import { OCASIOES, abertoAgora, ehComer, hhmm, lerHorario, ranking, type Prato } from '@/lib/comer'
import { Campo, dm, useRodar } from '../mundo-comum'
import { apagarPrato, salvarGuia, salvarPrato, type DadosGuia, type DadosPrato } from './acoes'
import type { Categoria } from './categorias'
import type { Lugar } from './tela'

export type Gasto = { total: number; n: number; medio: number; ultima: string }
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n >= 100 ? 0 : 2 })
const VEREDITO = { sempre: 'Sempre peço', bom: 'Bom', nunca: 'Nunca mais' } as const

/** Agora em São Paulo: dia (0 = segunda) e minutos. */
export function agoraSP() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]))
  return { dia: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) }
}
export function Talheres({ n, tam = 14 }: { n: number | null | undefined; tam?: number }) {
  if (!n) return null
  return <span className="gg-talheres" aria-label={`${n} ${n === 1 ? 'talher' : 'talheres'}`}>{Array.from({ length: n }, (_, k) => <Utensils key={k} size={tam} />)}</span>
}

// ---------- Ranking de pratos e gasto (menu "Mais") ----------
export function Ranking({ lugares, pratos, gastos, cats, pronto, abrir }: { lugares: Lugar[]; pratos: Prato[]; gastos: Record<string, Gasto>; cats: Categoria[]; pronto: boolean; abrir: (id: string) => void }) {
  const icones = useMemo(() => new Map(cats.map(c => [c.nome, c.icone])), [cats])
  const comer = lugares.filter(l => ehComer(l, icones))
  const rk = ranking(pratos)
  const [cat, setCat] = useState<string | null>(null)
  const top = rk.find(r => r.categoria === cat) ?? rk[0]
  const gastosL = comer.filter(l => gastos[l.id]).sort((a, b) => gastos[b.id].total - gastos[a.id].total)
  const totalFora = gastosL.reduce((s, l) => s + gastos[l.id].total, 0), vezesFora = gastosL.reduce((s, l) => s + gastos[l.id].n, 0)
  const nomeL = (id: string) => lugares.find(l => l.id === id)?.nome ?? ''

  return (
    <div className="gg">
      {!pronto && <p className="mn-nada">Para guardar pratos, talheres e horários, rode a migração 0025 no Supabase.</p>}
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
        <div className="gg-rot"><b>Comer fora</b><span>últimos 12 meses, pelas Finanças</span></div>
        {!gastosL.length ? <p className="lv-vazio">Nenhuma compra do extrato bateu com o nome de um lugar de comer. O nome do lugar precisa aparecer na descrição da compra.</p> : <>
          <div className="lv-stats gg-stats"><div className="lv-st lv-st-forte"><span>Total</span><b>{brl(totalFora)}</b></div><div className="lv-st"><span>Vezes</span><b>{vezesFora}</b></div><div className="lv-st"><span>Ticket médio</span><b>{brl(totalFora / vezesFora)}</b></div></div>
          {gastosL.slice(0, 10).map(l => { const g = gastos[l.id]
            return <button key={l.id} className="gg-gasto" onClick={() => abrir(l.id)}><span><b>{l.nome}</b><small>{g.n}× · última {dm(g.ultima)}</small></span><span className="gg-barra"><i style={{ width: `${g.total / gastos[gastosL[0].id].total * 100}%` }} /></span><b>{brl(g.medio)}<small> média</small></b></button> })}
        </>}
      </section>
      </div>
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

  return <div className="gg-caixa">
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
