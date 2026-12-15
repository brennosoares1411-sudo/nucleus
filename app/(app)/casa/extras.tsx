'use client'
// Casa, ideias escolhidas: gráfico do preço por item (F17) e diagnóstico por foto (IA17).
import { useEffect, useRef, useState, useTransition } from 'react'
import { Camera, Sparkles } from 'lucide-react'
import './visual.css'
import { prepararFoto } from '../guarda-roupa/dialogos'
import { estimarValidade, historicoPreco, problemaPorFoto, type PontoPreco } from './acoes-extra'

const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** F17: quanto o item custou em cada compra (vem do valor unitário da nota fiscal). */
export function HistoricoPreco({ nome }: { nome: string }) {
  const [pontos, setPontos] = useState<PontoPreco[] | null>(null)
  useEffect(() => { let vivo = true; historicoPreco(nome).then(r => vivo && setPontos(r.pontos ?? [])); return () => { vivo = false } }, [nome])
  if (!pontos) return null
  if (pontos.length === 0) return <p className="dica">Sem preço ainda. Quando você der entrada por uma nota fiscal (QR code), o preço de cada compra aparece aqui.</p>
  const un = pontos.at(-1)!.unidade
  const lista = pontos.filter(p => p.unidade === un)
  const vs = lista.map(p => p.valor), min = Math.min(...vs), max = Math.max(...vs), ultimo = vs.at(-1)!, anterior = vs.length > 1 ? vs.at(-2)! : null
  const W = 280, H = 70, x = (i: number) => 8 + (lista.length === 1 ? (W - 16) / 2 : i / (lista.length - 1) * (W - 16)), y = (v: number) => 8 + (max === min ? .5 : (max - v) / (max - min)) * (H - 16)
  return (
    <div className="preco-item">
      <div className="dlg-sub"><b>Preço</b> <small>por {un}</small></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Preço de ${nome} ao longo do tempo`}>
        {lista.length > 1 && <polyline fill="none" stroke="var(--casa)" strokeWidth="3" strokeLinejoin="round" points={lista.map((p, i) => `${x(i)},${y(p.valor)}`).join(' ')} />}
        {lista.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.valor)} r="4" fill="var(--casa)"><title>{dm(p.data)}: {brl(p.valor)}</title></circle>)}
      </svg>
      <p className="dica">Última: <b>{brl(ultimo)}</b>{anterior != null && ultimo !== anterior && <> ({ultimo > anterior ? '+' : '−'}{brl(Math.abs(ultimo - anterior))} desde {dm(lista.at(-2)!.data)})</>}. Mais barato {brl(min)}, mais caro {brl(max)}, {lista.length} {lista.length === 1 ? 'compra' : 'compras'}.</p>
    </div>
  )
}

/** IA15: botão que estima a validade pelo nome (só o nome vai ao Gemini) e devolve a data. */
export function EstimarValidade({ nome, lugar, hoje, aoEstimar }: { nome: string; lugar: string; hoje: string; aoEstimar: (data: string) => void }) {
  const [ocupado, iniciar] = useTransition()
  const [nota, setNota] = useState<string | null>(null)
  const pedir = () => iniciar(async () => {
    const r = await estimarValidade(nome, lugar)
    if (r.erro) return setNota(r.erro)
    const d = new Date(`${hoje}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + r.dias!)
    aoEstimar(d.toISOString().slice(0, 10)); setNota(`≈ ${r.dias} dias${r.nota ? `. ${r.nota}` : ''}`)
  })
  return <><button type="button" className="botao secundario" disabled={ocupado || !nome.trim()} onClick={pedir}><Sparkles size={16} />{ocupado ? 'Pensando…' : 'Estimar com IA'}</button>{nota && <small className="dica">{nota}</small>}</>
}

/** IA17: foto do problema → o que pode ser e o que fazer. Sem guardar a foto. */
export function ProblemaPorFoto() {
  const entrada = useRef<HTMLInputElement>(null)
  const [ocupado, iniciar] = useTransition()
  const [r, setR] = useState<{ erro?: string; resposta?: Awaited<ReturnType<typeof problemaPorFoto>>['resposta'] } | null>(null)
  const escolher = (f?: File) => f && iniciar(async () => { try { setR(await problemaPorFoto(await prepararFoto(f))) } catch { setR({ erro: 'Essa foto não abriu.' }) } })
  return (
    <div className="mu-bloco problema-foto">
      <div className="dlg-sub"><b>Problema da casa por foto</b></div>
      <p className="dica">Mofo, mancha, infiltração: a IA diz o que parece ser e o que fazer. É uma orientação, não um laudo.</p>
      <input ref={entrada} type="file" accept="image/*" capture="environment" hidden onChange={e => { escolher(e.target.files?.[0]); e.target.value = '' }} />
      <button className="botao secundario" disabled={ocupado} onClick={() => entrada.current?.click()}><Camera size={16} />{ocupado ? 'Olhando…' : 'Tirar ou escolher foto'}</button>
      {r?.erro && <p className="dica">{r.erro}</p>}
      {r?.resposta && <div className="saida-ia"><p>{r.resposta.o_que}</p>{r.resposta.passos.length > 0 && <ol>{r.resposta.passos.map((p, i) => <li key={i}>{p}</li>)}</ol>}
        {r.resposta.chamar_profissional && <p><b>Vale chamar um profissional.</b></p>}</div>}
    </div>
  )
}
