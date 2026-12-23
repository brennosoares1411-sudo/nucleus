'use client'
// Cardápio da semana: um dia por linha, quatro refeições por linha, hoje em amarelo (no iPhone, um dia por vez, com deslize). As receitas do caderno ficam numa faixa acima:
// arraste uma para o dia (no PC) ou toque nela e depois no espaço (iPhone). Cada refeição aceita vários pratos. "Gerar lista de compras" manda o que falta.
import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Bike, Check, ChefHat, ChevronLeft, ChevronRight, Plus, Recycle, ShoppingBasket, Trash2, Utensils, X } from 'lucide-react'
import { casar } from '@/lib/receitas'
import { juntarPratos, maisDias, NOME_REFEICAO, REFEICOES } from '@/lib/casa'
import { apagarRefeicao, comeuRefeicao, salvarRefeicao, type DadosRefeicao } from './acoes'
import { DialogoFaltantes, corDa, fotoDa, type Ctx, type Refeicao } from './tela'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const ESPACOS = { receita: 'Receita', sobra: 'Sobra', delivery: 'Delivery', fora: 'Comer fora' } as const
const NOMES = NOME_REFEICAO
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

export function Semana(p: Ctx) {
  const { inicio, hoje, refeicoes, receitas, horarios, abrirDlg, avisar, fechar } = p
  const dias = Array.from({ length: 7 }, (_, k) => maisDias(inicio, k))
  const daSemana = refeicoes.filter(r => r.data >= inicio && r.data <= dias[6])
  const nome = (r: Refeicao) => receitas.find(x => x.id === r.receita_id)?.nome ?? r.texto ?? ESPACOS[r.espaco as keyof typeof ESPACOS]
  const [, iniciar] = useTransition()
  const [pegada, setPegada] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const pôr = (data: string, tipo: string, receita_id: string) => {
    setPegada(null); setSobre(null)
    iniciar(async () => {
      const r = await salvarRefeicao({ data, tipo, nome_extra: null, hora_extra: null, espaco: 'receita', receita_id, texto: null, comeu: false })
      avisar(r.erro ?? `${receitas.find(x => x.id === receita_id)?.nome}: ${NOMES[tipo]?.toLowerCase()} de ${DIAS[(new Date(`${data}T12:00:00Z`).getUTCDay() + 6) % 7]}`)
    })
  }
  const abrir = (data: string, tipo: string, inicial?: Refeicao) => pegada && tipo !== 'extra' ? pôr(data, tipo, pegada) : abrirDlg(<DialogoRefeicao {...p} data={data} tipo={tipo} inicial={inicial} />)
  const alvo = (d: string, tipo: string) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setSobre(`${d}|${tipo}`) },
    onDragLeave: () => setSobre(s => s === `${d}|${tipo}` ? null : s),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData('text/receita'); if (id) pôr(d, tipo, id) },
  })
  const doCaderno = receitas.filter(r => !r.rascunho).sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome))

  const [diaSel, setDiaSel] = useState(dias.includes(hoje) ? hoje : dias[0])
  const toque = useRef(0)
  const receitaDe = (r: Refeicao) => receitas.find(x => x.id === r.receita_id)
  const prato = (r: Refeicao) => {
    const rc = receitaDe(r), Icone = r.espaco === 'sobra' ? Recycle : r.espaco === 'delivery' ? Bike : r.espaco === 'fora' ? Utensils : ChefHat
    const detalhe = [r.tipo === 'extra' && [r.nome_extra, r.hora_extra].filter(Boolean).join(', '), r.espaco !== 'receita' ? ESPACOS[r.espaco as keyof typeof ESPACOS] : rc?.tempo ? `${rc.tempo} min` : ''].filter(Boolean).join(' · ')
    return (
      <button key={r.id} className={`cd-prato ${r.espaco}${r.comeu ? ' comeu' : ''}`} style={rc && r.espaco === 'receita' ? { '--rc': corDa(rc) } as React.CSSProperties : undefined} onClick={() => abrir(r.data, r.tipo, r)}>
        {rc?.tem_foto ? <img src={fotoDa(rc)} alt="" loading="lazy" /> : <span className="cd-ic"><Icone size={18} /></span>}
        <span className="cd-txt"><b>{nome(r)}</b>{detalhe && <small>{detalhe}</small>}</span>
        {r.comeu && <Check className="cd-ok" size={18} strokeWidth={3} aria-label="Já comi" />}
      </button>)
  }
  const linhaDia = (d: string, k: number) => {
    const doDia = daSemana.filter(x => x.data === d), extras = doDia.filter(x => x.tipo === 'extra' || x.tipo === 'ceia')
    return (
      <section key={d} aria-label={`${DIAS[k]}, ${dm(d)}`} className={`cd-dia${d === hoje ? ' hoje' : ''}${d < hoje ? ' passou' : ''}${d === diaSel ? ' sel' : ''}`}>
        <header><h2 className="titulo">{DIAS[k]}</h2><p>{d === hoje ? `Hoje, ${dm(d)}` : dm(d)}</p><button className="cd-extra" onClick={() => abrir(d, 'extra')}><Plus size={15} />Extra</button></header>
        {REFEICOES.map(([tipo, n]) => { const l = doDia.filter(x => x.tipo === tipo)
          return <div key={tipo} className={`cd-slot${sobre === `${d}|${tipo}` ? ' sobre' : ''}${pegada ? ' alvo' : ''}`} {...alvo(d, tipo)}><h3 className="titulo">{n}<small>{horarios[tipo]}</small></h3>
            {l.map(prato)}<button className={`cd-vazio${l.length ? ' mais' : ''}`} aria-label={`Acrescentar em ${n.toLowerCase()} de ${DIAS[k]}`} onClick={() => abrir(d, tipo)}><Plus size={18} /></button></div> })}
        {extras.length > 0 && <div className="cd-extras">{extras.map(prato)}</div>}
      </section>)
  }
  const planejadas = juntarPratos(daSemana.filter(r => REFEICOES.some(([t]) => t === r.tipo))).length

  // Faltantes: ingredientes das receitas planejadas daqui em diante (sem as sobras, que já estão prontas).
  const faltantes = () => {
    const tem = p.estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')
    const nomes = daSemana.filter(r => r.data >= hoje && !r.comeu && r.espaco === 'receita' && r.receita_id)
      .flatMap(r => receitas.find(x => x.id === r.receita_id)?.ingredientes ?? []).filter(i => !casar(i.nome, tem)).map(i => i.nome)
    const unicos = [...new Map(nomes.map(n => [n.toLowerCase(), n])).values()]
    if (!unicos.length) return avisar('Tem tudo no estoque para as receitas da semana')
    abrirDlg(<DialogoFaltantes nomes={unicos} avisar={avisar} fechar={fechar} />)
  }
  return (
    <>
      <div className="cd-topo">
        <div><h2 className="titulo">{dm(dias[0])} a {dm(dias[6])}</h2><p>{planejadas ? `${planejadas} de ${7 * REFEICOES.length} refeições planejadas` : 'Nada planejado ainda'}</p></div>
        <nav aria-label="Semanas">
          <Link className="btn-mes" href={`/receitas?aba=semana&s=${maisDias(inicio, -7)}`} aria-label="Semana anterior"><ChevronLeft size={20} /></Link>
          {!dias.includes(hoje) && <Link className="btn-mes texto" href="/receitas?aba=semana">Esta semana</Link>}
          <Link className="btn-mes" href={`/receitas?aba=semana&s=${maisDias(inicio, 7)}`} aria-label="Próxima semana"><ChevronRight size={20} /></Link>
        </nav>
        <button className="botao" onClick={faltantes}><ShoppingBasket size={17} />Gerar lista de compras</button>
      </div>
      <div className="cd-seletor" role="tablist">{dias.map((d, k) => (
        <button key={d} role="tab" aria-selected={d === diaSel} className={d === hoje ? 'hoje' : ''} onClick={() => setDiaSel(d)}>
          <small>{DIAS[k]}</small><b>{d.slice(8, 10)}</b><i>{Array.from({ length: Math.min(4, juntarPratos(daSemana.filter(x => x.data === d)).length) }, (_, n) => <span key={n} />)}</i></button>))}</div>
      {doCaderno.length > 0 && <div className="cd-caderno" aria-label="Receitas do caderno">
        {doCaderno.map(r => <button key={r.id} draggable className={`cd-rc${pegada === r.id ? ' on' : ''}`} style={{ '--rc': corDa(r) } as React.CSSProperties}
          onDragStart={e => { e.dataTransfer.setData('text/receita', r.id); e.dataTransfer.effectAllowed = 'copy' }} onDragEnd={() => setSobre(null)}
          onClick={() => setPegada(pegada === r.id ? null : r.id)} title="Arraste para um dia, ou toque e depois toque no espaço">
          {r.tem_foto ? <img src={fotoDa(r)} alt="" loading="lazy" draggable={false} /> : <span className="cd-ic"><ChefHat size={16} /></span>}<b>{r.nome}</b></button>)}
      </div>}
      {pegada && <p className="cd-pegada">Toque no espaço onde vai <b>{receitas.find(x => x.id === pegada)?.nome}</b> <button onClick={() => setPegada(null)}>cancelar</button></p>}
      <div className="cd-semana" onTouchStart={e => { toque.current = e.touches[0].clientX }} onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - toque.current; const k = dias.indexOf(diaSel)
        if (Math.abs(dx) > 60) setDiaSel(dias[Math.max(0, Math.min(6, k + (dx < 0 ? 1 : -1)))]) }}>
        <div className="cd-cab" aria-hidden><span />{REFEICOES.map(([t, n]) => <b key={t} className="titulo">{n}<small>{horarios[t]}</small></b>)}</div>
        {dias.map(linhaDia)}</div>
    </>
  )
}

export function DialogoRefeicao({ inicial, data: dataIni, tipo: tipoIni, receitaInicial, escolherDia, receitas, avisar, fechar }: Ctx & { inicial?: Refeicao; data: string; tipo: string; receitaInicial?: string; escolherDia?: boolean }) {
  const [f, setF] = useState<DadosRefeicao>(inicial ?? { data: dataIni, tipo: tipoIni, nome_extra: null, hora_extra: null, espaco: 'receita', receita_id: receitaInicial ?? null, texto: null, comeu: false })
  const [postos, setPostos] = useState<string[]>([]) // já salvos nesta refeição sem fechar o diálogo
  const [ocupado, iniciar] = useTransition()
  const set = <K extends keyof DadosRefeicao>(k: K, v: DadosRefeicao[K]) => setF(x => ({ ...x, [k]: v }))
  const rodar = (a: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await a(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const vazio = !f.receita_id && !f.texto?.trim()
  const maisUm = () => iniciar(async () => {
    const r = await salvarRefeicao(f); if (r.erro) return avisar(r.erro)
    setPostos(l => [...l, receitas.find(x => x.id === f.receita_id)?.nome ?? f.texto!.trim()]); setF(x => ({ ...x, receita_id: null, texto: null }))
  })
  const comReceita = f.espaco === 'receita' || f.espaco === 'sobra'
  const linha = (rot: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rot}</span><span className="val">{filho}</span></label>
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); if (postos.length && vazio) return fechar(); rodar(() => salvarRefeicao({ ...f, id: inicial?.id }), 'Cardápio salvo') }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{f.tipo === 'extra' ? 'Refeição extra' : NOMES[f.tipo]} · {dm(f.data)}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      {postos.length > 0 && <p className="cd-postos" role="status"><Check size={16} />{postos.join(', ')}</p>}
      <div className="segmentos casa-seg">{(Object.keys(ESPACOS) as (keyof typeof ESPACOS)[]).map(e => <button type="button" key={e} aria-pressed={f.espaco === e} onClick={() => set('espaco', e)}>{ESPACOS[e]}</button>)}</div>
      <div className="campos">
        {escolherDia && <>{linha('Dia', <input type="date" value={f.data} onChange={e => set('data', e.target.value)} />)}
          {linha('Refeição', <select value={f.tipo} onChange={e => set('tipo', e.target.value)}>{REFEICOES.map(([t, n]) => <option key={t} value={t}>{n}</option>)}<option value="extra">Extra</option></select>)}</>}
        {f.tipo === 'extra' && <>{linha('Nome', <input value={f.nome_extra ?? ''} onChange={e => set('nome_extra', e.target.value)} placeholder="Ex.: lanche da tarde" />)}
          {linha('Hora', <input type="time" value={f.hora_extra ?? ''} onChange={e => set('hora_extra', e.target.value || null)} />)}</>}
        {comReceita && linha('Receita', <select value={f.receita_id ?? ''} onChange={e => set('receita_id', e.target.value || null)}>
          <option value="">—</option>{receitas.filter(r => !r.rascunho).map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>)}
        {linha(comReceita ? 'Ou escreva' : 'O quê', <input value={f.texto ?? ''} onChange={e => set('texto', e.target.value)} placeholder={f.espaco === 'delivery' ? 'Ex.: pizza' : f.espaco === 'fora' ? 'Ex.: almoço na mãe' : 'Ex.: ovo mexido'} />)}
      </div>
      {inicial && <label className="comeu"><input type="checkbox" checked={f.comeu} onChange={e => set('comeu', e.target.checked)} />Já comi</label>}
      <div className="dlg-rodape">
        {inicial && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarRefeicao(inicial.id), 'Tirado do cardápio')}><Trash2 size={17} />Tirar</button>}
        {inicial && !inicial.comeu && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => comeuRefeicao(inicial.id, true), 'Marcado como comido')}><Check size={17} />Comi</button>}
        {!inicial && f.tipo !== 'extra' && <button type="button" className="botao secundario" disabled={ocupado || vazio} onClick={maisUm}><Plus size={17} />Salvar e pôr mais um</button>}
        <button className="botao" disabled={ocupado}>{postos.length && vazio ? 'Pronto' : 'Salvar'}</button></div>
    </form>
  )
}
