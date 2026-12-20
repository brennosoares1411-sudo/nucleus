'use client'
// Guarda-roupa: etiqueta com preço e custo por uso (E36) e combinações novas pela IA (IA42).
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Backpack, Footprints, Glasses, HardHat, Shirt, Sparkles, SprayCan, Tag, Watch, type LucideIcon } from 'lucide-react'
import { OCASIOES, usosPorPeca } from '@/lib/guarda-roupa'
import { fotoUrl, type PecaLinha, type Usado } from '@/lib/guarda-roupa-dados'
import { Foto } from './dialogos'
import { posicaoPara, type Rascunho } from './looks'
import { combinacoesNovas, salvarPreco, type Combinacao } from './extras-acoes'

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Etiqueta pendurada na peça: preço pago e quanto cada uso já custou. */
export function Etiqueta({ peca, usos, avisar }: { peca: PecaLinha; usos: number; avisar: (t: string) => void }) {
  const router = useRouter()
  const [v, setV] = useState(peca.preco != null ? String(peca.preco).replace('.', ',') : '')
  const [, iniciar] = useTransition()
  const guardar = () => iniciar(async () => {
    const n = v.trim() ? Number(v.replace(/\./g, '').replace(',', '.')) : null
    if (n != null && !Number.isFinite(n)) return avisar('Preço inválido')
    const r = await salvarPreco(peca.id, n)
    avisar(r.erro ?? 'Preço guardado'); router.refresh()
  })
  const preco = peca.preco ?? null
  return (
    <div className="gr-etiqueta">
      <span className="furo" aria-hidden />
      <label><Tag size={14} /> Preço pago (R$)
        <input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== (preco != null ? String(preco).replace('.', ',') : '') && guardar()} placeholder="0,00" /></label>
      <b>{preco != null ? (usos ? `${brl(preco / usos)} por uso` : 'ainda sem uso') : 'sem preço'}</b>
      {preco != null && usos > 0 && <small>{usos}× · total {brl(preco)}</small>}
    </div>
  )
}

/** Peças com preço, da mais cara por uso para a mais barata. */
export function CustoPorUso({ pecas, usados, verPeca }: { pecas: PecaLinha[]; usados: Usado[]; verPeca: (p: PecaLinha) => void }) {
  const u = usosPorPeca(usados)
  const l = pecas.filter(p => (p.preco ?? 0) > 0 && !p.saiu_em).map(p => ({ p, n: u.get(p.id)?.n ?? 0 }))
    .map(x => ({ ...x, c: x.n ? x.p.preco! / x.n : Infinity })).sort((a, b) => b.c - a.c).slice(0, 8)
  if (!l.length) return null
  return (
    <section className="caixa-c"><div className="rot-c"><span>Custo por uso</span><span>mais cara primeiro</span></div>
      {l.map(x => <button key={x.p.id} className="gr-barra" onClick={() => verPeca(x.p)}><Foto p={x.p} />
        <span><b>{x.p.nome}</b><small>{brl(x.p.preco!)} · {x.n}×</small></span><em>{x.n ? brl(x.c) : 'sem uso'}</em></button>)}
    </section>
  )
}

/** Foto da peça; sem foto (ou se não carregar), um quadrado na cor da peça com o ícone do tipo. */
const ICONE_TIPO: [RegExp, LucideIcon][] = [[/tenis|sapato|chinelo|bota/, Footprints], [/relogio/, Watch], [/oculos/, Glasses], [/bolsa/, Backpack], [/perfume/, SprayCan], [/bone/, HardHat]]
function PecaQuadro({ p }: { p: PecaLinha }) {
  const [erro, setErro] = useState(!p.foto)
  const I = ICONE_TIPO.find(([re]) => re.test(p.tipo ?? ''))?.[1] ?? Shirt
  return <span className="gr-quadro" title={p.nome}>
    {!erro ? <img src={fotoUrl(p)} alt={p.nome} loading="lazy" onError={() => setErro(true)} />
      : <span className="gr-quadro-cor" style={{ background: p.cor ?? 'var(--fundo)' }}><I size={28} /></span>}
    <small>{p.nome}</small></span>
}

export function CombinacoesIA({ pecas, abrir }: { pecas: PecaLinha[]; abrir: (r: Rascunho) => void }) {
  const [oc, setOc] = useState<string>('Casual')
  const [itens, setItens] = useState<Combinacao[]>([])
  const [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false)
  const ir = async () => {
    setOcupado(true); setMsg('')
    const r = await combinacoesNovas(oc).catch(() => ({ erro: 'Sem conexão.', itens: undefined }))
    setOcupado(false)
    if (r.itens) setItens(r.itens); else setMsg(r.erro ?? '')
  }
  const montar = (c: Combinacao) => abrir({ nome: c.nome, ocasiao: oc, favorito: false, itens: c.ids.map((id, i) => posicaoPara(pecas.find(p => p.id === id)!, i)) })
  return (
    <section className="caixa-c gr-ia">
      <div className="rot-c"><span>Combinações novas</span></div>
      <div className="gr-seg" role="group" aria-label="Ocasião">{OCASIOES.map(o => <button key={o} aria-pressed={oc === o} onClick={() => setOc(o)}>{o}</button>)}</div>
      <button className="botao" onClick={ir} disabled={ocupado} style={{ marginTop: 10 }}><Sparkles size={15} />{ocupado ? 'Pensando…' : 'Sugerir combinações'}</button>
      {msg && <p className="dica" role="alert">{msg}</p>}
      {itens.map(c => (
        <div key={c.nome + c.ids.join()} className="gr-comb">
          <div className="gr-comb-fotos">{c.ids.map(id => { const p = pecas.find(x => x.id === id); return p ? <PecaQuadro key={id} p={p} /> : null })}</div>
          <div className="gr-comb-txt"><b>{c.nome}</b><small>{c.motivo}</small></div>
          <button className="botao secundario" onClick={() => montar(c)}>Montar</button>
        </div>))}
    </section>
  )
}
