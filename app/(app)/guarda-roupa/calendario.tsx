'use client'
// Calendário de looks: o mês com o que foi usado em cada dia. Tocar num dia vazio escolhe um look salvo.
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PecaLinha, Usado } from '@/lib/guarda-roupa-dados'
import { Foto } from './dialogos'
import { Colagem } from './looks'
import type { Ctx } from './tela'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

export function Calendario(p: Ctx) {
  const [mes, setMes] = useState(p.hoje.slice(0, 7))
  const [a, m] = mes.split('-').map(Number)
  const nd = new Date(Date.UTC(a, m, 0)).getUTCDate(), off = new Date(Date.UTC(a, m - 1, 1)).getUTCDay()
  const doMes = p.usados.filter(u => u.data.startsWith(mes))
  const mudar = (n: number) => { const d = new Date(Date.UTC(a, m - 1 + n, 1)); setMes(d.toISOString().slice(0, 7)) }
  const tocar = (dia: string, u?: Usado) => {
    if (u) return p.usei({ id: u.id, data: u.data, look_id: u.look_id, pecas: u.pecas, lugar: u.lugar, ocasiao: u.ocasiao })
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

