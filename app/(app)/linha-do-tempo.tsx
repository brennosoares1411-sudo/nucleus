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
          ? <div className={`tempo-item tf${i.tarefa.concluida_em ? ' feita' : ''}${passou ? ' passou' : ''}`} style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}>
              <Caixinha tarefa={i.tarefa} /><div><div className="t">{i.titulo}</div><div className="d">Tarefa</div></div></div>
          : <button className={`tempo-item${passou ? ' passou' : ''}`} style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}>
              <div><div className="t">{i.titulo}</div><div className="d">{hhmm(i.ini)}–{hhmm(i.fim)}{i.evento?.local ? ` · ${i.evento.local}` : ''}</div></div></button>}
      </div>)
    fimAnterior = Math.max(fimAnterior, i.fim ?? i.ini!)
  }
  if (!marcouAgora) linhas.push(<div key="agora" className="tempo-agora"><span>Agora</span><i /></div>)

  const chip = (i: Item) => i.tarefa
    ? <div key={i.chave} className="faixa-topo tf" style={estilo({ '--cor': i.cor })} onClick={() => abrir({ item: i })}><Caixinha tarefa={i.tarefa} /><span>{i.titulo}</span></div>
    : <button key={i.chave} className="faixa-topo" style={estilo({ '--cor': i.cor })} onClick={() => (i.evento || i.href) && abrir({ item: i })}>{i.tipo === 'aniversario' && <Cake size={13} />}{i.ini != null && `${hhmm(i.ini)} `}{i.titulo}</button>

  return (
    <div className="inicio">
      <section>
        <h2 className="titulo">Hoje <small>{comHora.length + semHora.length ? `${comHora.length + semHora.length} coisas` : 'nada marcado'}</small></h2>
        <div className="tempo">{comHora.length ? linhas : <p className="livre">Nada com hora hoje. Crie no &quot;+&quot;: &quot;dentista sexta 15h&quot;.</p>}</div>
      </section>
      <section>
        <h2 className="titulo">Sem hora <small>{semHora.length + atrasadas.length}</small></h2>
        <div className="bloco-tarefas">
          {atrasadas.map(t => (
            <div key={t.id} className="tarefa" style={estilo({ '--cor': 'var(--hoje)' })} onClick={() => abrir({ item: { chave: `t:${t.id}`, tipo: 'tarefa', titulo: t.titulo, data: t.data!, ini: null, fim: null, cor: 'var(--hoje)', tarefa: t } })}>
              <Caixinha tarefa={t} /><div><div className="t-titulo">{t.titulo}</div><div className="t-meta"><span className="venceu">atrasada</span></div></div></div>))}
          {semHora.map(chip)}
          {!semHora.length && !atrasadas.length && <p className="livre">Nenhuma tarefa sem hora para hoje.</p>}
        </div>
        <h2 className="titulo">Amanhã</h2>
        <div className="dia-todo-inicio">{amanha.length ? [...amanha].sort((a, b) => (a.ini ?? -1) - (b.ini ?? -1)).map(chip) : <p className="livre">Nada marcado.</p>}</div>
      </section>
    </div>
  )
}
