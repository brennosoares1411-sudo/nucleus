'use client'
// Início: a linha do tempo de hoje (eventos e tarefas com hora), o que não tem hora e o que vem amanhã.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Cake } from 'lucide-react'
import type { Item, Tarefa } from '@/lib/agenda'
import { hojeSP } from '@/lib/linguagem'
import { Caixinha, hhmm, useItens } from './itens'

const estilo = (o: Record<string, string>) => o as React.CSSProperties
const hCurta = (m: number) => m % 60 ? hhmm(m) : `${m / 60}h`

export function LinhaDoTempo({ hoje, amanha, atrasadas }: { hoje: Item[]; amanha: Item[]; atrasadas: Tarefa[] }) {
  const { abrir: abrirItem } = useItens()
  const router = useRouter()
  // Refeições e casa abrem a página do módulo; eventos e tarefas, o diálogo.
  const abrir = ({ item }: { item: Item }) => item.href ? router.push(item.href) : abrirItem({ item })
  const [agora, setAgora] = useState<number | null>(null)
  useEffect(() => { const f = () => setAgora(hojeSP().minuto); f(); const t = setInterval(f, 60_000); return () => clearInterval(t) }, [])

  const comHora = hoje.filter(i => i.ini != null).sort((a, b) => a.ini! - b.ini!)
  const semHora = hoje.filter(i => i.ini == null && !i.tarefa?.concluida_em)
  const proximo = agora == null ? undefined : comHora.find(i => i.ini! > agora)
  const falta = (i: Item) => { const m = i.ini! - agora!; return m < 60 ? `em ${m} min` : `em ${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` }
  const feitos = agora == null ? 0 : comHora.filter(i => (i.fim ?? i.ini!) <= agora).length
  const linhas: React.ReactNode[] = []
  let marcouAgora = agora == null, fimAnterior = 7 * 60
  for (const i of comHora) {
    if (!marcouAgora && i.ini! > agora!) { linhas.push(<div key="agora" className="tempo-agora"><span>Agora</span><i /></div>); marcouAgora = true }
    if (i.ini! - fimAnterior >= 120 && (agora == null || i.ini! > agora)) linhas.push(<div key={`livre${i.chave}`} className="tempo-linha"><span /><div className="livre">Livre das {hCurta(fimAnterior)} às {hCurta(i.ini!)}</div></div>)
    const passou = agora != null && (i.fim ?? i.ini!) <= agora
    linhas.push(
      <div key={i.chave} className="tempo-linha">
        <span className="hm titulo">{hhmm(i.ini)}</span>
        {i.tarefa
          ? <div className={`tempo-item tf${i.tarefa.concluida_em ? ' feita' : ''}${passou ? ' passou' : ''}${i === proximo ? ' prox' : ''}`} style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}>
              <Caixinha tarefa={i.tarefa} /><div><div className="t">{i.titulo}</div><div className="d">Tarefa</div></div>{i === proximo && <em>{falta(i)}</em>}</div>
          : <button className={`tempo-item${passou ? ' passou' : ''}${i === proximo ? ' prox' : ''}`} style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}>
              <div><div className="t">{i.titulo}</div><div className="d">{hhmm(i.ini)}–{hhmm(i.fim)}{i.evento?.local ? ` · ${i.evento.local}` : ''}</div></div>{i === proximo && <em>{falta(i)}</em>}</button>}
      </div>)
    fimAnterior = Math.max(fimAnterior, i.fim ?? i.ini!)
  }
  if (!marcouAgora) linhas.push(<div key="agora" className="tempo-agora"><span>Agora</span><i /></div>)

  const chip = (i: Item) => i.tarefa
    ? <div key={i.chave} className="faixa-topo tf" style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}><Caixinha tarefa={i.tarefa} /><span>{i.titulo}</span></div>
    : <button key={i.chave} className="faixa-topo" style={estilo({ '--cor': i.cor })} onClick={() => (i.evento || i.href) && abrir({ item: i })}>{i.tipo === 'aniversario' && <Cake size={13} />}{i.ini != null && `${hhmm(i.ini)} `}{i.titulo}</button>

  return (
    <section className="dia-c">
      <header>
        <h2 className="titulo">Hoje</h2>
        <p>{comHora.length + semHora.length ? `${comHora.length + semHora.length} coisas` : 'nada marcado'}{agora != null && comHora.length > 0 && <><br />{feitos} já passaram · {comHora.length - feitos} por vir</>}</p>
      </header>
      <div className="tempo">{comHora.length ? linhas : <p className="livre">Nada com hora hoje. Crie no &quot;+&quot;: &quot;dentista sexta 15h&quot;.</p>}</div>
      <div className="dia-extra">
        {(semHora.length > 0 || atrasadas.length > 0) && <small>Sem hora</small>}
        {atrasadas.map(t => (
          <div key={t.id} className="tarefa" style={estilo({ '--cor': 'var(--hoje)' })} onClick={() => abrir({ item: { chave: `t:${t.id}`, tipo: 'tarefa', titulo: t.titulo, data: t.data!, ini: null, fim: null, cor: 'var(--hoje)', tarefa: t } })}>
            <Caixinha tarefa={t} /><div><div className="t-titulo">{t.titulo}</div><div className="t-meta"><span className="venceu">atrasada</span></div></div></div>))}
        {semHora.map(chip)}
        <small>Amanhã</small>
        {amanha.length ? [...amanha].sort((a, b) => (a.ini ?? -1) - (b.ini ?? -1)).map(chip) : <p className="livre">Nada marcado.</p>}
      </div>
    </section>
  )
}
