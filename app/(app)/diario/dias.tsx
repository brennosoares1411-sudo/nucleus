'use client'
// Diário · Dias (variante A, "Linha do dia"): uma página por dia, do dia aberto para trás, com rolagem sem fim.
// No alto o resumo que os outros módulos já sabem (frase, linha do dia, fichas, fotos); embaixo o texto.
// Nada do que você escreve sai do aparelho para a IA: a frase do resumo é montada aqui, sem Gemini.
import { Fragment, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { HUMORES, ordemDaHora, pedacos, somarDia, type Dia, type Registro } from '@/lib/diario'
import { apagar, guardarFoto, linha, linhas, salvar } from '@/lib/loja'
import { useItens } from '../itens'
import { BotaoFoto, Foto } from './comum'
import { useNovoRegistro } from './dialogos'
import { Audios, GravarAudio } from './audio'
import { ICONES, useDoDia, type DoDia, type Fato } from './fatos'

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const EMOJIS = ['😣', '🙁', '😐', '🙂', '😄']
export const diaDaSemana = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()
export const doDia = (d: string) => linhas<Registro>('registros').filter(r => r.data === d).sort((a, b) => ordemDaHora(a.hora).localeCompare(ordemDaHora(b.hora)))
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v >= 1000 ? 0 : 2 })

export function Dias({ inicio, hoje, oculto, irPara }: { inicio: string; hoje: string; oculto: boolean; irPara: (q: string) => void }) {
  const [n, setN] = useState(4)
  const fim = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = fim.current
    if (!el) return
    const o = new IntersectionObserver(es => { if (es[0].isIntersecting) setN(x => Math.min(x + 4, 400)) }, { rootMargin: '900px 0px' })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const dias = Array.from({ length: n }, (_, i) => somarDia(inicio, -i))
  return (
    <div className="dr-dias">
      {inicio !== hoje && <button className="dr-volta" onClick={() => irPara('')}>Voltar para hoje</button>}
      {dias.map((d, i) => <PaginaDia key={d} dia={d} hoje={hoje} aberto={i === 0} oculto={oculto} />)}
      <div ref={fim} className="dr-sep">rolar volta mais dias</div>
    </div>
  )
}

function PaginaDia({ dia, hoje, aberto, oculto }: { dia: string; hoje: string; aberto: boolean; oculto: boolean }) {
  const regs = doDia(dia)
  const humor = linha<Dia>('dias', dia)?.humor ?? null
  const info = useDoDia(dia)
  const [abrir, setAbrir] = useState(false)
  const vazio = !aberto && !abrir && !regs.length && humor == null && info && !info.fatos.length && !info.gasto
  const passado = dia !== hoje
  const cab = (
    <div className="dr-cab">
      <span className="dr-num">{Number(dia.slice(8))}</span>
      <span className="dr-sem">{SEMANA[diaDaSemana(dia)]}<small>{dia === hoje ? 'hoje' : dia === somarDia(hoje, -1) ? 'ontem' : `${MESES[Number(dia.slice(5, 7)) - 1]}${dia.slice(0, 4) !== hoje.slice(0, 4) ? ` de ${dia.slice(0, 4)}` : ''}`}</small></span>
      <div className="dr-humor" role="radiogroup" aria-label="Humor do dia">
        {EMOJIS.map((e, k) => <button key={e} type="button" role="radio" aria-checked={humor === k + 1} aria-label={HUMORES[k][0]} title={HUMORES[k][0]}
          style={{ '--c': HUMORES[k][1] } as React.CSSProperties} onClick={() => salvar('dias', dia, { humor: humor === k + 1 ? null : k + 1 })}>{e}</button>)}
      </div>
    </div>
  )
  if (vazio) return (
    <article className="dr-dia dr-vazio" id={`d-${dia}`}>{cab}
      <button className="dr-escrever" onClick={() => setAbrir(true)}>Nada registrado · <b>Escrever</b></button>
    </article>
  )
  const fotos = regs.flatMap(r => r.fotos)
  return (
    <article className={`dr-dia${passado ? ' dr-antes' : ''}`} id={`d-${dia}`}>
      {cab}
      {!oculto && <Resumo dia={dia} info={info} fotos={fotos} />}
      {oculto && fotos.length > 0 && <div className="dr-fotos">{fotos.map((f, i) => <Foto key={f} caminho={f} giro={i % 2 ? 1.5 : -1.5} />)}</div>}
      <Papel dia={dia} hoje={hoje} regs={regs} info={oculto ? undefined : info} aberto={aberto || abrir} />
    </article>
  )
}

// ---------- Resumo automático ----------
function Resumo({ dia, info, fotos }: { dia: string; info: DoDia | undefined; fotos: string[] }) {
  if (!info) return <div className="dr-resumo"><p className="dr-suave">{navigator.onLine ? 'Juntando o dia…' : 'O resumo aparece quando houver internet.'}</p>
    {fotos.length > 0 && <div className="dr-fotos">{fotos.map((f, i) => <Foto key={f} caminho={f} giro={i % 2 ? 1.5 : -1.5} />)}</div>}</div>
  const comHora = info.fatos.filter(f => f.hora)
  const fichas = fichasDe(info)
  const frase = fraseDe(info.fatos)
  if (!frase && !comHora.length && !fichas.length && !fotos.length) return null
  return (
    <div className="dr-resumo">
      {frase && <p className="dr-frase">{frase}</p>}
      {comHora.length > 0 && <LinhaDoDia fatos={comHora} />}
      {fichas.length > 0 && <div className="dr-fichas">{fichas.map(([f, rot, val], i) => {
        const [Icone, area] = ICONES[f]
        return <span key={i} className="dr-ficha" style={{ '--c': `var(--${area})` } as React.CSSProperties}><Icone size={14} />{rot} <b>{val}</b></span>
      })}{info.gasto > 0 && <Link className="dr-ficha" href={`/financas?aba=transacoes&m=${dia.slice(0, 7)}`} style={{ '--c': 'var(--dinheiro)' } as React.CSSProperties}>
        {(() => { const I = ICONES.gasto[0]; return <I size={14} /> })()}Gastei <b>{reais(info.gasto)}</b>{info.compras.length > 0 && <small>{info.compras.join(', ')}</small>}</Link>}</div>}
      {fotos.length > 0 && <div className="dr-fotos">{fotos.map((f, i) => <Foto key={f} caminho={f} giro={i % 2 ? 1.5 : -1.5} />)}</div>}
    </div>
  )
}

/** Uma frase do dia montada com o que os módulos sabem (sem IA). */
function fraseDe(fatos: Fato[]) {
  const de = (t: Fato['tipo']) => fatos.filter(f => f.tipo === t)
  const pessoas = [...new Set([...de('pessoa').map(f => f.titulo), ...de('lugar').flatMap(f => f.quem ?? [])])]
  const partes: React.ReactNode[] = []
  const em = (x: string[]) => x.map((v, i) => <Fragment key={v}>{i ? (i === x.length - 1 ? ' e ' : ', ') : ''}<em>{v}</em></Fragment>)
  const tr = de('treino')[0]
  if (tr) partes.push(<>{/^treino/i.test(tr.titulo) ? '' : 'treino '}<em>{tr.titulo}</em></>)
  const ev = de('evento')
  if (ev.length && !tr) partes.push(ev.length === 1 ? <><em>{ev[0].titulo}</em></> : <>{ev.length} compromissos</>)
  if (pessoas.length) partes.push(<>com {em(pessoas.slice(0, 3))}</>)
  const lu = de('lugar').map(f => f.titulo)
  if (lu.length) partes.push(<>em {em(lu.slice(0, 2))}</>)
  const mu = de('musica')[0], fi = de('filme')[0], li = de('livro')[0]
  if (mu) partes.push(<><em>{mu.titulo}</em> nos fones</>)
  if (fi) partes.push(<><em>{fi.titulo}</em> na tela</>)
  if (li) partes.push(<>fim de <em>{li.titulo}</em></>)
  if (!partes.length) return null
  return <>Dia de {partes.map((p, i) => <Fragment key={i}>{i ? (i === partes.length - 1 ? ' e ' : ', ') : ''}{p}</Fragment>)}.</>
}

type Ficha = [Fato['tipo'], string, string]
function fichasDe(info: DoDia): Ficha[] {
  const de = (t: Fato['tipo']) => info.fatos.filter(f => f.tipo === t)
  const r: Ficha[] = []
  for (const t of de('treino')) r.push(['treino', t.titulo, t.detalhe])
  const ref = de('refeicao')
  if (ref.length) r.push(['refeicao', 'Comi', ref.map(f => f.titulo).join(', ')])
  for (const l of de('look')) r.push(['look', 'Look', l.titulo])
  for (const l of de('lugar')) r.push(['lugar', 'Em', l.titulo + (l.quem?.length ? ` · com ${l.quem.join(', ')}` : '')])
  const so = de('pessoa').filter(p => !de('lugar').some(l => l.quem?.includes(p.titulo)))
  if (so.length) r.push(['pessoa', 'Com', so.map(p => p.titulo).join(', ')])
  for (const e of de('evento').filter(e => !e.hora)) r.push(['evento', 'Dia de', e.titulo])
  const tf = de('tarefa').length, casa = de('casa').length
  if (tf) r.push(['tarefa', 'Fiz', `${tf} ${tf > 1 ? 'tarefas' : 'tarefa'}`])
  if (casa) r.push(['casa', 'Casa', `${casa} ${casa > 1 ? 'feitas' : 'feita'}`])
  for (const t of ['filme', 'musica', 'livro'] as const) for (const f of de(t)) r.push([t, f.detalhe.split(' · ')[0], f.titulo])
  return r
}

/** Linha das horas do dia, com os fatos que têm hora. Fatos perto um do outro descem de linha. */
function LinhaDoDia({ fatos }: { fatos: Fato[] }) {
  const h = (x: string) => { const v = Number(x.slice(0, 2)) + Number(x.slice(3)) / 60; return v < 4 ? v + 24 : v }
  const hs = fatos.map(f => h(f.hora))
  const ini = Math.min(7, Math.floor(Math.min(...hs))), fim = Math.max(23, Math.ceil(Math.max(...hs)) + 1)
  const pos = (v: number) => (v - ini) / (fim - ini) * 100
  const ultimo: number[] = []
  const itens = fatos.map((f, i) => {
    const p = pos(hs[i])
    let linhaN = ultimo.findIndex(u => p - u >= 12)
    if (linhaN < 0) linhaN = ultimo.length < 3 ? ultimo.length : 0
    ultimo[linhaN] = p
    return { f, p, linhaN }
  })
  const marcas = Array.from({ length: Math.floor((fim - ini) / 3) + 1 }, (_, k) => ini + k * 3).filter(x => x <= fim)
  return (
    <div className="dr-linha-rolo">
      <div className="dr-linha" style={{ height: 44 + (Math.max(...itens.map(x => x.linhaN)) + 1) * 50 }}>
        {marcas.map(m => <span key={m} className="dr-h" style={{ left: `${pos(m)}%` }}>{m % 24}h</span>)}
        {itens.map(({ f, p, linhaN }, i) => {
          const [Icone, area] = ICONES[f.tipo]
          return <div key={i} className="dr-ev" style={{ left: `${p}%`, top: 22 + linhaN * 50, '--c': `var(--${area})` } as React.CSSProperties} title={`${f.hora} · ${f.titulo} · ${f.detalhe}`}>
            <span className="dr-ev-b"><Icone size={15} /></span><span className="dr-ev-t">{f.titulo}</span></div>
        })}
      </div>
    </div>
  )
}

// ---------- Texto do dia ----------
function pergunta(dia: string, hoje: string, info?: DoDia) {
  const f = info?.fatos ?? []
  const p = f.find(x => x.tipo === 'pessoa') ?? f.find(x => x.tipo === 'lugar' && x.quem?.length)
  if (p) return `Como foi com ${p.tipo === 'pessoa' ? p.titulo : p.quem![0]}?`
  if (f.some(x => x.tipo === 'treino')) return 'Como foi o treino?'
  const ev = f.find(x => x.tipo === 'evento')
  if (ev) return `Como foi “${ev.titulo}”?`
  return dia === hoje ? 'Como foi o seu dia?' : 'O que você lembra deste dia?'
}

function Papel({ dia, hoje, regs, info, aberto }: { dia: string; hoje: string; regs: Registro[]; info?: DoDia; aberto: boolean }) {
  const { avisar } = useItens()
  const novo = useNovoRegistro(avisar, `rascunho-diario-${dia}`)
  const [escrever, setEscrever] = useState(aberto)
  const [editando, setEditando] = useState<string | null>(null)
  const mostrar = escrever || !!novo.texto || novo.fotos.length > 0
  return (
    <div className="dr-papel">
      {regs.map(r => editando === r.id ? <EditarRegistro key={r.id} r={r} fechar={() => setEditando(null)} />
        : <div key={r.id} className="dr-reg">
          <time>{r.hora}</time>
          <div>{r.texto.trim() ? <p className="dr-texto"><Texto t={r.texto} /></p> : !r.fotos.length && <p className="dr-suave">(vazio)</p>}
            <Audios caminhos={r.audios ?? []} tirar={c => confirm('Tirar este áudio?') && salvar('registros', r.id, { audios: (r.audios ?? []).filter(x => x !== c) })} /></div>
          <button className="dr-ic" onClick={() => setEditando(r.id)} aria-label={`Editar o registro das ${r.hora}`}><Pencil size={15} /></button>
        </div>)}
      {mostrar ? <div className="dr-novo">
        {!regs.length && <p className="dr-perg">{pergunta(dia, hoje, info)}</p>}
        <textarea className="auto" value={novo.texto} onChange={e => novo.setTexto(e.target.value)} autoFocus={escrever && !aberto}
          placeholder={regs.length ? 'Mais alguma coisa?' : dia === hoje ? 'Escreva sobre o seu dia… (dá para ditar pelo microfone do teclado)' : 'Escreva sobre este dia…'} aria-label="Novo registro" />
        <Audios caminhos={novo.audios} tirar={c => novo.setAudios(x => x.filter(y => y !== c))} />
        {novo.fotos.length > 0 && <div className="dr-fotos">{novo.fotos.map(f => <Foto key={f} caminho={f} tirar={() => novo.setFotos(x => x.filter(y => y !== f))} />)}</div>}
        <div className="dr-ferr">
          <GravarAudio aoGravar={c => novo.setAudios(x => [...x, c])} avisar={avisar} />
          <BotaoFoto aoEscolher={novo.anexar} />
          <button className="dr-guardar" onClick={() => novo.guardar(dia)} disabled={novo.ocupado || (!novo.texto.trim() && !novo.fotos.length && !novo.audios.length)}>
            <Check size={15} />{novo.ocupado ? 'Preparando foto…' : 'Guardar'}</button>
        </div>
      </div> : <div className="dr-ferr"><button className="pill" onClick={() => setEscrever(true)}><Plus size={15} />{regs.length ? 'Escrever mais' : 'Escrever neste dia'}</button>
        <BotaoFoto aoEscolher={a => { setEscrever(true); void novo.anexar(a) }} /></div>}
    </div>
  )
}

/** Texto com as marcas do editor (**negrito**, *itálico*, ==marca==, links e citações). */
export function Texto({ t }: { t: string }) {
  return <>{pedacos(t).map((p, i) => {
    let n: React.ReactNode = p.x
    if (p.b) n = <b>{n}</b>
    if (p.i) n = <i>{n}</i>
    if (p.s) n = <s>{n}</s>
    if (p.m) n = <mark>{n}</mark>
    if (p.href) n = <Link href={p.href}>{n}</Link>
    if (p.url) n = <a href={p.url} target="_blank" rel="noreferrer">{n}</a>
    return <Fragment key={i}>{n}</Fragment>
  })}</>
}

function EditarRegistro({ r, fechar }: { r: Registro; fechar: () => void }) {
  const { avisar } = useItens()
  const mudar = (dados: Partial<Registro>) => salvar('registros', r.id, dados)
  const anexar = async (arquivos: File[]) => {
    for (const a of arquivos) {
      try { const c = await guardarFoto(a); mudar({ fotos: [...(linha<Registro>('registros', r.id)?.fotos ?? []), c] }) } catch { avisar('Uma foto não abriu.') }
    }
  }
  return (
    <div className="dr-reg editando">
      <input type="time" value={r.hora} onChange={e => e.target.value && mudar({ hora: e.target.value })} aria-label="Hora do registro" />
      <div>
        <textarea className="auto" autoFocus value={r.texto} onChange={e => mudar({ texto: e.target.value })} aria-label={`Registro das ${r.hora}`} />
        {r.fotos.length > 0 && <div className="dr-fotos">{r.fotos.map((f, i) => <Foto key={f} caminho={f} giro={i % 2 ? 1.5 : -1.5} tirar={() => confirm('Tirar esta foto?') && mudar({ fotos: r.fotos.filter(x => x !== f) })} />)}</div>}
        <Audios caminhos={r.audios ?? []} tirar={c => confirm('Tirar este áudio?') && mudar({ audios: (r.audios ?? []).filter(x => x !== c) })} />
        <div className="dr-ferr">
          <BotaoFoto aoEscolher={anexar} /><GravarAudio avisar={avisar} aoGravar={c => mudar({ audios: [...(linha<Registro>('registros', r.id)?.audios ?? []), c] })} />
          <label className="pill">Dia<input type="date" value={r.data} onChange={e => e.target.value && mudar({ data: e.target.value })} aria-label="Mudar o dia do registro" /></label>
          <button className="pill" onClick={() => { if (confirm('Apagar este registro?')) { apagar('registros', r.id); fechar() } }}><Trash2 size={15} />Apagar</button>
          <button className="dr-guardar" onClick={fechar}><Check size={15} />Pronto</button>
        </div>
      </div>
    </div>
  )
}
