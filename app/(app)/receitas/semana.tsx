'use client'
// Cardápio da semana: um dia por linha, quatro refeições por linha, hoje em amarelo (no iPhone, um dia por vez, com deslize). As receitas do caderno ficam numa faixa acima:
// arraste uma para o dia (no PC) ou toque nela e depois no espaço (iPhone). Cada refeição aceita vários pratos. "Gerar lista de compras" manda o que falta.
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Bike, Check, ChefHat, ChevronLeft, ChevronRight, Plus, Recycle, Search, ListPlus, ShoppingBasket, Trash2, Utensils, X } from 'lucide-react'
import { casar } from '@/lib/receitas'
import { juntarPratos, maisDias, NOME_REFEICAO, normalizar, REFEICOES } from '@/lib/casa'
import { apagarRefeicao, comeuRefeicao, salvarRefeicao, type DadosRefeicao } from './acoes'
import { DialogoLista } from './lista'
import { DialogoFaltantes, corDa, fotoDa, type Ctx, type Receita, type Refeicao } from './tela'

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
        <button className="botao secundario" onClick={() => abrirDlg(<DialogoLista {...p} />)}><ListPlus size={17} />Adicionar pratos</button>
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

type Prato = { receita_id: string | null; texto: string | null }
/** Escolher a comida: busca no caderno e no que você já escreveu; dá para marcar várias de uma vez, ou usar o texto digitado. */
export function DialogoRefeicao({ inicial, data: dataIni, tipo: tipoIni, receitaInicial, escolherDia, receitas, refeicoes, avisar, fechar }: Ctx & { inicial?: Refeicao; data: string; tipo: string; receitaInicial?: string; escolherDia?: boolean }) {
  const [f, setF] = useState<DadosRefeicao>(inicial ?? { data: dataIni, tipo: tipoIni, nome_extra: null, hora_extra: null, espaco: 'receita', receita_id: null, texto: null, comeu: false })
  const [pratos, setPratos] = useState<Prato[]>(inicial ? (inicial.receita_id || inicial.texto ? [{ receita_id: inicial.receita_id, texto: inicial.receita_id ? null : inicial.texto }] : []) : receitaInicial ? [{ receita_id: receitaInicial, texto: null }] : [])
  const [busca, setBusca] = useState('')
  const [ocupado, iniciar] = useTransition()
  const campo = useRef<HTMLInputElement>(null)
  // No PC o cursor já cai na busca; no celular o teclado taparia a lista.
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) campo.current?.focus() }, [])
  const set = <K extends keyof DadosRefeicao>(k: K, v: DadosRefeicao[K]) => setF(x => ({ ...x, [k]: v }))
  const rodar = (a: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await a(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const comReceita = f.espaco === 'receita' || f.espaco === 'sobra', umSo = Boolean(inicial) || f.tipo === 'extra'
  const nomeDe = (x: Prato) => receitas.find(r => r.id === x.receita_id)?.nome ?? x.texto ?? ''
  const mesmo = (a: Prato, b: Prato) => a.receita_id ? a.receita_id === b.receita_id : !b.receita_id && normalizar(a.texto ?? '') === normalizar(b.texto ?? '')
  const marcado = (x: Prato) => pratos.some(y => mesmo(x, y))
  const tocar = (x: Prato) => { setPratos(l => l.some(y => mesmo(x, y)) ? l.filter(y => !mesmo(x, y)) : umSo ? [x] : [...l, x]); setBusca('') }

  const digitado = busca.trim(), palavras = normalizar(digitado).split(/\s+/).filter(Boolean)
  const vezes = useMemo(() => { const m = new Map<string, number>(); for (const r of refeicoes) if (r.receita_id) m.set(r.receita_id, (m.get(r.receita_id) ?? 0) + 1); return m }, [refeicoes])
  const escritos = useMemo(() => [...new Map(refeicoes.filter(r => !r.receita_id && r.texto && r.espaco === f.espaco).map(r => [normalizar(r.texto!), r.texto!])).values()], [refeicoes, f.espaco])
  const bate = (t: string) => { const n = normalizar(t); return palavras.every(w => n.includes(w)) }
  const opcoes: { p: Prato; r?: Receita }[] = [
    ...(comReceita ? receitas.filter(r => !r.rascunho && bate(`${r.nome} ${r.colecao ?? ''}`)).sort((a, b) => (vezes.get(b.id) ?? 0) - (vezes.get(a.id) ?? 0) || Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome)).map(r => ({ p: { receita_id: r.id, texto: null }, r })) : []),
    ...escritos.filter(bate).map(texto => ({ p: { receita_id: null, texto } })),
  ].slice(0, 60)
  const novo = digitado && !opcoes.some(o => normalizar(nomeDe(o.p)) === normalizar(digitado)) ? { receita_id: null, texto: digitado } : null
  const final = digitado ? (umSo ? [{ receita_id: null, texto: digitado }] : [...pratos, { receita_id: null, texto: digitado }]) : pratos

  const salvar = () => iniciar(async () => {
    const l = final.length ? final : [{ receita_id: null, texto: null }]
    for (const [k, x] of l.entries()) {
      const r = await salvarRefeicao({ ...f, ...x, id: inicial?.id }).catch(() => ({ erro: 'Sem conexão: nem tudo foi salvo.' }))
      if (r.erro) { setBusca(''); setPratos(l.slice(k)); return avisar(r.erro) } // o que já entrou sai da lista, para não repetir
    }
    avisar(l.length > 1 ? `${l.length} pratos no cardápio` : 'Cardápio salvo'); fechar()
  })
  const linha = (rot: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rot}</span><span className="val">{filho}</span></label>
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); salvar() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{f.tipo === 'extra' ? 'Refeição extra' : NOMES[f.tipo]} · {dm(f.data)}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      {(escolherDia || f.tipo === 'extra') && <div className="campos">
        {escolherDia && <>{linha('Dia', <input type="date" value={f.data} onChange={e => set('data', e.target.value)} />)}
          {linha('Refeição', <select value={f.tipo} onChange={e => set('tipo', e.target.value)}>{REFEICOES.map(([t, n]) => <option key={t} value={t}>{n}</option>)}<option value="extra">Extra</option></select>)}</>}
        {f.tipo === 'extra' && <>{linha('Nome', <input value={f.nome_extra ?? ''} onChange={e => set('nome_extra', e.target.value)} placeholder="Ex.: lanche da tarde" />)}
          {linha('Hora', <input type="time" value={f.hora_extra ?? ''} onChange={e => set('hora_extra', e.target.value || null)} />)}</>}
      </div>}
      <div className="segmentos casa-seg">{(Object.keys(ESPACOS) as (keyof typeof ESPACOS)[]).map(e => <button type="button" key={e} aria-pressed={f.espaco === e} onClick={() => { set('espaco', e); if (e === 'delivery' || e === 'fora') setPratos(l => l.filter(x => !x.receita_id)) }}>{ESPACOS[e]}</button>)}</div>
      {pratos.length > 0 && <div className="ec-ja" aria-label="Escolhidos">{pratos.map((x, k) => <button type="button" key={k} aria-label={`Tirar ${nomeDe(x)}`} onClick={() => setPratos(l => l.filter((_, n) => n !== k))}>{nomeDe(x)}<X size={16} /></button>)}</div>}
      <label className="ec-busca"><Search size={20} aria-hidden /><input ref={campo} value={busca} maxLength={200} autoComplete="off" enterKeyHint="done" aria-label="Buscar comida" placeholder={comReceita ? 'Buscar ou escrever uma comida' : f.espaco === 'delivery' ? 'Ex.: pizza' : 'Ex.: almoço na mãe'} onChange={e => setBusca(e.target.value)}
        onKeyDown={e => { if (e.key !== 'Enter' || !digitado) return; e.preventDefault(); tocar(opcoes[0]?.p ?? novo!) }} />
        {busca && <button type="button" aria-label="Limpar busca" onClick={() => { setBusca(''); campo.current?.focus() }}><X size={18} /></button>}</label>
      {(opcoes.length > 0 || novo) && <div className="ec-lista">
        {opcoes.map(({ p: x, r }) => <button type="button" key={r?.id ?? x.texto} aria-pressed={marcado(x)} onClick={() => tocar(x)} style={r ? { '--rc': corDa(r) } as React.CSSProperties : undefined}>
          {r?.tem_foto ? <img src={fotoDa(r)} alt="" loading="lazy" /> : <span className="cd-ic">{r ? <ChefHat size={18} /> : <Utensils size={18} />}</span>}
          <span><b>{nomeDe(x)}</b>{r && (r.tempo || r.colecao) && <small>{[r.tempo && `${r.tempo} min`, r.colecao].filter(Boolean).join(' · ')}</small>}</span>{marcado(x) && <Check size={20} strokeWidth={3} />}</button>)}
        {novo && <button type="button" onClick={() => tocar(novo)}><span className="cd-ic"><Plus size={18} /></span><span><b>Usar “{digitado}”</b><small>Sem receita</small></span></button>}
      </div>}
      {inicial && <label className="comeu"><input type="checkbox" checked={f.comeu} onChange={e => set('comeu', e.target.checked)} />Já comi</label>}
      <div className="dlg-rodape">
        {inicial && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarRefeicao(inicial.id), 'Tirado do cardápio')}><Trash2 size={17} />Tirar</button>}
        {inicial && !inicial.comeu && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => comeuRefeicao(inicial.id, true), 'Marcado como comido')}><Check size={17} />Comi</button>}
        <button className="botao" disabled={ocupado || (comReceita && !final.length)}>{ocupado ? 'Salvando…' : final.length > 1 ? `Salvar ${final.length} pratos` : 'Salvar'}</button></div>
    </form>
  )
}
