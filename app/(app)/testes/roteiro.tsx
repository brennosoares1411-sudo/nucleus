'use client'
// Um teste por vez: texto, links, botões e nota. O progresso vai para o banco e vale em qualquer aparelho.
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight, ClipboardCopy, SkipForward, X } from 'lucide-react'
import { pedacos, TELAS_DA_FASE, type Fase } from '@/lib/testes'
import { marcar } from './acoes'

type Estado = 'passou' | 'falhou' | 'pulei'
type Linha = { fase: number; item: number; estado: Estado; nota: string | null }
const chave = (f: number, n: number) => `${f}:${n}`

function Texto({ s }: { s: string }) {
  return <>{pedacos(s).map((p, i) => p.t === 'neg' ? <b key={i}>{p.v}</b> : p.t === 'cod' ? <code key={i}>{p.v}</code>
    : p.t === 'link' ? <a key={i} href={p.href} target="_blank" rel="noreferrer">{p.v}</a> : <span key={i}>{p.v}</span>)}</>
}

export function Roteiro({ fases, inicial }: { fases: Fase[]; inicial: Linha[] }) {
  const [reg, setReg] = useState(() => new Map(inicial.map(l => [chave(l.fase, l.item), { estado: l.estado, nota: l.nota ?? '' }])))
  const primeiraAberta = (f: Fase, m = reg) => Math.max(0, f.passos.findIndex(p => !m.has(chave(p.fase, p.n))))
  const [fi, setFi] = useState(() => Math.max(0, fases.findIndex(f => f.passos.some(p => !reg.has(chave(p.fase, p.n))))))
  const [pi, setPi] = useState(() => primeiraAberta(fases[fi]))
  const [nota, setNota] = useState(() => reg.get(chave(fases[fi].fase, fases[fi].passos[pi]?.n))?.nota ?? '')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [, comeca] = useTransition()
  const fase = fases[fi], passo = fase.passos[pi], atual = passo && reg.get(chave(passo.fase, passo.n))

  const ir = (f: number, p: number) => { setFi(f); setPi(p); setNota(reg.get(chave(fases[f].fase, fases[f].passos[p]?.n))?.nota ?? ''); setErro('') }
  const proximo = () => pi + 1 < fase.passos.length ? ir(fi, pi + 1) : fi + 1 < fases.length && ir(fi + 1, 0)
  const anterior = () => pi > 0 ? ir(fi, pi - 1) : fi > 0 && ir(fi - 1, fases[fi - 1].passos.length - 1)

  function salvar(estado: Estado | null, avancar: boolean) {
    const k = chave(passo.fase, passo.n), antes = reg
    const m = new Map(reg); estado ? m.set(k, { estado, nota }) : m.delete(k); setReg(m)
    comeca(async () => { const r = await marcar(passo.fase, passo.n, estado, nota); if (r.erro) { setReg(antes); setErro(r.erro) } })
    if (avancar) proximo()
  }

  const contagem = (f: Fase) => f.passos.filter(p => reg.has(chave(p.fase, p.n))).length
  const falhas = useMemo(() => fases.flatMap(f => f.passos.filter(p => reg.get(chave(p.fase, p.n))?.estado === 'falhou').map(p => ({ p, nota: reg.get(chave(p.fase, p.n))!.nota }))), [fases, reg])
  const total = fases.reduce((s, f) => s + f.passos.length, 0), feitos = fases.reduce((s, f) => s + contagem(f), 0)
  const resumo = (t: string) => t.replace(/\*\*|`/g, '').slice(0, 140)

  async function copiar() {
    const txt = falhas.length ? falhas.map(({ p, nota }) => `${p.fase === 0 ? 'Preparação' : `Fase ${p.fase}`}, item ${p.n}: ${resumo(p.texto)}${nota ? `\n   O que vi: ${nota}` : ''}`).join('\n\n') : 'Nenhum teste falhou.'
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { setErro('Não consegui copiar; selecione o texto abaixo.') }
  }

  return (
    <div className="ts">
      <div className="ts-topo"><div className="ts-barra" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={feitos}><i style={{ width: `${total ? feitos / total * 100 : 0}%` }} /></div><span>{feitos} de {total} · {falhas.length} com problema</span></div>
      <div className="ts-fases" role="tablist">{fases.map((f, i) => <button key={f.fase} role="tab" aria-selected={i === fi} onClick={() => ir(i, primeiraAberta(f))}>{f.fase === 0 ? 'Preparação' : `Fase ${f.fase}`}<small>{contagem(f)}/{f.passos.length}</small></button>)}</div>

      <section className="ts-cartao">
        <p className="ts-rotulo">{fase.titulo}{passo?.grupo ? ` · ${passo.grupo}` : ''}</p>
        {fase.intro.map(t => <p key={t} className="ts-intro"><Texto s={t} /></p>)}
        {passo ? <>
          <h2 className="titulo">{fase.fase === 0 ? 'Item' : 'Teste'} {pi + 1} <small>de {fase.passos.length}</small></h2>
          <p className="ts-texto"><Texto s={passo.texto} /></p>
          <div className="ts-links">{(TELAS_DA_FASE[fase.fase] ?? []).map(([n, h]) => <Link key={h} href={h} target="_blank">Abrir {n}</Link>)}</div>
          <label className="ts-nota">O que você viu (opcional; vira a lista da Fase 9 se falhar)
            <textarea value={nota} onChange={e => setNota(e.target.value)} onBlur={() => atual && atual.nota !== nota && salvar(atual.estado, false)} rows={3} placeholder="Ex.: o botão não respondeu no iPhone" /></label>
          {erro && <p className="ts-erro" role="alert">{erro}</p>}
          <div className="ts-botoes">
            <button className="passou" aria-pressed={atual?.estado === 'passou'} onClick={() => salvar('passou', true)}><Check size={18} /> Passou</button>
            <button className="falhou" aria-pressed={atual?.estado === 'falhou'} onClick={() => salvar('falhou', true)}><X size={18} /> Falhou</button>
            <button className="pulei" aria-pressed={atual?.estado === 'pulei'} onClick={() => salvar('pulei', true)}><SkipForward size={18} /> Pular</button>
          </div>
          <div className="ts-nav"><button onClick={anterior} disabled={fi === 0 && pi === 0}><ChevronLeft size={16} /> Anterior</button>{atual && <button onClick={() => salvar(null, false)}>Desmarcar</button>}<button onClick={proximo} disabled={fi === fases.length - 1 && pi === fase.passos.length - 1}>Próximo <ChevronRight size={16} /></button></div>
        </> : <p className="livre">Esta fase não tem testes a marcar.</p>}
      </section>

      <div className="ts-pontos" aria-label="Passos desta fase">{fase.passos.map((p, i) => <button key={p.n} className={reg.get(chave(p.fase, p.n))?.estado ?? ''} aria-current={i === pi} title={`${p.n}. ${resumo(p.texto)}`} onClick={() => ir(fi, i)}>{p.n}</button>)}</div>

      <section className="ts-falhas">
        <h3>Problemas <small>{falhas.length}</small></h3>
        {falhas.length ? <><ul>{falhas.map(({ p, nota }) => <li key={chave(p.fase, p.n)}><b>{p.fase === 0 ? 'Preparação' : `Fase ${p.fase}`} · {p.n}</b> {resumo(p.texto)}{nota && <em>{nota}</em>}</li>)}</ul>
          <button className="btn-hoje" onClick={copiar}><ClipboardCopy size={16} /> {copiado ? 'Copiado!' : 'Copiar lista para a Fase 9'}</button></>
          : <p className="livre">Nada marcado como falhou ainda.</p>}
      </section>
    </div>
  )
}
