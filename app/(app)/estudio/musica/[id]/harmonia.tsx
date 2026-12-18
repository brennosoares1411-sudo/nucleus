'use client'
// Estúdio · cifra e harmonia: teclado, paleta de acordes, a parte Harmonia (campo, progressão, tocador) e "Colar cifra".
import { useEffect, useRef, useState } from 'react'
import { ClipboardPaste, Pause, Play, X } from 'lucide-react'
import { Dialogo } from '../../../mundo-comum'
import { acordesDe, linhasDe } from '@/lib/chordpro'
import { converterCifra } from '@/lib/cifra-site'
import { letraDoBloco } from '@/lib/estudio'
import { campo, depoisDe, encadear, grauDe, lerTom, NOME_FUNCAO, NOTA_PT, transpor, type Funcao, type Voicing } from '@/lib/teoria'
import type { Bloco } from '../../dados'
import { corDoTipo } from './estrutura'
import { parar, preparar, tocarAcorde, tocarLaco, type Opcoes } from './motor'

export const corDaFuncao = (f: Funcao | null | undefined) => f === 'casa' ? '#22c55e' : f === 'passagem' ? '#3b82f6' : f === 'tensao' ? '#f97316' : 'var(--suave)'

/** Acorde como aparece: transposto e, se pedido, em graus. */
export function mostrarAcorde(a: string, tr: number, graus: boolean, tom: string | null, bemol?: boolean) {
  const t = tr ? transpor(a, tr, bemol) : a
  if (!graus) return t
  return grauDe(t, tom)?.grau ?? t
}

// ---------- teclado ----------
const BRANCAS = [0, 2, 4, 5, 7, 9, 11]
/** Teclado de Dó2 a Si5: mão direita em magenta, baixo em azul. O mesmo desenho servirá à Sala de teclado. */
export function Teclado({ v, de = 36, ate = 83 }: { v: Voicing | null; de?: number; ate?: number }) {
  const brancas: number[] = [], pretas: number[] = []
  for (let n = de; n <= ate; n++) (BRANCAS.includes(n % 12) ? brancas : pretas).push(n)
  const L = 20, H = 84, x = (n: number) => brancas.filter(b => b < n).length * L
  const cor = (n: number) => v?.mao.includes(n) ? 'var(--estudio)' : v?.baixo === n ? '#3b82f6' : null
  return (
    <svg className="teclado" viewBox={`0 0 ${brancas.length * L} ${H}`} role="img" aria-label={v ? `Mão direita: ${v.mao.map(n => NOTA_PT[n % 12]).join(', ')}. Baixo: ${NOTA_PT[v.baixo % 12]}.` : 'Teclado'}>
      {brancas.map(n => <rect key={n} x={x(n) + 0.5} y={0.5} width={L - 1} height={H - 1} rx={3} fill={cor(n) ?? 'var(--tecla-b)'} stroke="var(--linha)" />)}
      {brancas.filter(n => n % 12 === 0).map(n => <text key={'t' + n} x={x(n) + L / 2} y={H - 6} textAnchor="middle" fontSize="8" fill="var(--suave)">C{Math.floor(n / 12) - 1}</text>)}
      {pretas.map(n => <rect key={n} x={x(n) - L * 0.3} y={0} width={L * 0.6} height={H * 0.6} rx={2} fill={cor(n) ?? 'var(--tecla-p)'} />)}
    </svg>
  )
}

// ---------- paleta: pôr, trocar ou tirar o acorde de uma sílaba ----------
export function Paleta({ tom, usados, atual, silaba, escolher, fechar }: { tom: string | null; usados: string[]; atual: string; silaba: string; escolher: (a: string) => void; fechar: () => void }) {
  const [txt, setTxt] = useState('')
  const c = campo(tom)
  const fora = [...new Set(usados)].filter(a => !c.some(g => g.acorde === a)).slice(0, 12)
  return (
    <div className="paleta" onMouseDown={e => { if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault() }}>
      <div className="paleta-cab"><span className="est-rot">Acorde em “{silaba.trim() || 'fim da linha'}”</span>
        <button className="btn-mes" onClick={fechar} aria-label="Fechar a paleta"><X size={14} /></button></div>
      {c.length > 0 ? <div className="paleta-chips">{c.map(g => (
        <button key={g.grau} className="acorde-chip" style={{ '--fc': corDaFuncao(g.funcao) } as React.CSSProperties} onClick={() => escolher(g.acorde)}><b>{g.acorde}</b><small>{g.grau}</small></button>
      ))}</div> : <p className="est-dica" style={{ margin: 0 }}>Defina o tom da música (Editar) para ver os acordes do tom primeiro.</p>}
      {fora.length > 0 && <div className="paleta-chips">{fora.map(a => <button key={a} className="acorde-chip" onClick={() => escolher(a)}><b>{a}</b><small>na música</small></button>)}</div>}
      <form className="est-linha" onSubmit={e => { e.preventDefault(); if (txt.trim()) escolher(txt.trim()) }}>
        <input className="mu-in" value={txt} onChange={e => setTxt(e.target.value)} placeholder="Outro: Am7, G/B, F7M…" maxLength={16} autoCapitalize="characters" aria-label="Acorde" />
        <button className="botao secundario" disabled={!txt.trim()}>Pôr</button>
        {atual && <button type="button" className="btn-mes texto" onClick={() => escolher('')}>Tirar {atual}</button>}
      </form>
    </div>
  )
}

// ---------- colar cifra ----------
export function ColarCifra({ fechar, aplicar, temLetra }: { fechar: () => void; aplicar: (t: string, modo: 'fim' | 'trocar') => void; temLetra: boolean }) {
  const [txt, setTxt] = useState('')
  const conv = txt.trim() ? converterCifra(txt) : ''
  return (
    <Dialogo titulo="Colar cifra" fechar={fechar}>
      <p className="est-dica">Cole a cifra de um site, com os acordes na linha de cima da letra. Ela vira o formato da letra aqui: cada acorde sobre a sua sílaba, e “[Refrão]” vira um bloco.</p>
      <textarea className="colar-txt" rows={8} value={txt} onChange={e => setTxt(e.target.value)} placeholder={'Am            F\nA cidade apaga a luz devagar'} aria-label="Cifra colada" />
      {conv && <><span className="est-rot">Vai ficar assim</span><pre className="colar-prev">{conv}</pre></>}
      <div className="est-bts">
        <button className="botao" disabled={!conv} onClick={() => { aplicar(conv, 'fim'); fechar() }}>{temLetra ? 'Pôr no fim da letra' : 'Usar como letra'}</button>
        {temLetra && <button className="botao secundario" disabled={!conv} onClick={() => { if (confirm('Trocar a letra toda pela cifra colada? A de agora fica nas Versões.')) { aplicar(conv, 'trocar'); fechar() } }}>Trocar a letra toda</button>}
      </div>
    </Dialogo>
  )
}

// ---------- a parte Harmonia ----------
type Seq = { acorde: string; mostrado: string; v: Voicing | null }
const progressaoDe = (letra: string) => {
  const as: string[] = []
  for (const l of linhasDe(letra)) for (const a of acordesDe(l)) if (a !== as[as.length - 1]) as.push(a)
  return as
}

export function Harmonia({ blocos, tom, tr, graus, bpm, batidasPadrao, bemol }: { blocos: Bloco[]; tom: string | null; tr: number; graus: boolean; bpm: number | null; batidasPadrao: number; bemol?: boolean }) {
  const comAcordes = blocos.filter(b => !b.repete_de && progressaoDe(letraDoBloco(b, blocos)).length)
  const [blocoId, setBlocoId] = useState<string | null>(comAcordes[0]?.id ?? null)
  const bloco = comAcordes.find(b => b.id === blocoId) ?? comAcordes[0] ?? null
  const acordes = bloco ? progressaoDe(letraDoBloco(bloco, blocos)).map(a => tr ? transpor(a, tr, bemol) : a) : []
  const vs = encadear(acordes)
  const seq: Seq[] = acordes.map((a, i) => ({ acorde: a, mostrado: graus ? grauDe(a, tom)?.grau ?? a : a, v: vs[i] }))
  const [sel, setSel] = useState<{ acorde: string; v: Voicing | null } | null>(null)
  const [tocando, setTocando] = useState(false)
  const [agora, setAgora] = useState<number | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [op, setOp] = useState<Opcoes>({ piano: 'bloco', pad: true, baixo: true, batida: false, metronomo: false })
  const opRef = useRef(op)
  useEffect(() => { opRef.current = op }, [op])
  useEffect(() => () => { void parar() }, [])
  const mostrado = sel ?? (agora != null && seq[agora] ? seq[agora] : seq[0] ?? null)
  const c = campo(tom)
  const fn = (a: string) => grauDe(a, tom)?.funcao ?? null

  const tocar = async (a: { acorde: string; v: Voicing | null }) => {
    setSel(a)
    if (!a.v) return
    setCarregando(true)
    try { await tocarAcorde(a.v) } catch { /* sem som: o desenho basta */ } finally { setCarregando(false) }
  }
  const laco = async () => {
    if (tocando) { await parar(); setTocando(false); setAgora(null); return }
    if (!bloco || !seq.length) return
    setCarregando(true)
    try {
      await preparar()
      const total = bloco.compassos * bloco.batidas
      const cada = Math.max(1, Math.round(total / seq.length))
      const passos = seq.map((s, i) => ({ v: s.v, batidas: i === seq.length - 1 ? Math.max(1, total - cada * (seq.length - 1)) : cada }))
      setSel(null)
      await tocarLaco(passos, bloco.bpm ?? bpm ?? 90, bloco.batidas || batidasPadrao, opRef, i => setAgora(i))
      setTocando(true)
    } finally { setCarregando(false) }
  }

  return (
    <div className="harmonia">
      {tom ? <section>
        <h3 className="h-tit">Campo de {tom}</h3>
        <div className="campo">{c.map(g => (
          <button key={g.grau} className="acorde-chip grande" style={{ '--fc': corDaFuncao(g.funcao) } as React.CSSProperties} onClick={() => tocar({ acorde: g.acorde, v: encadear([g.acorde])[0] })}>
            <b>{graus ? g.grau : g.acorde}</b><small>{graus ? g.acorde : g.grau}</small></button>
        ))}</div>
        <p className="legenda">{(['casa', 'passagem', 'tensao', 'fora'] as Funcao[]).map(f => <span key={f}><i style={{ background: corDaFuncao(f) }} />{NOME_FUNCAO[f]}</span>)}</p>
      </section> : <p className="est-dica">Sem tom definido. Escolha o tom em Editar para ver o campo harmônico e as funções.</p>}

      {!comAcordes.length ? <p className="est-dica">Nenhum bloco tem acordes ainda. Em “Ler com cifra”, toque numa sílaba para pôr um acorde, ou use “Colar cifra”.</p> : <section>
        <h3 className="h-tit">Progressão</h3>
        <div className="blocos-h">{comAcordes.map(b => (
          <button key={b.id} className={`mu-chip${bloco?.id === b.id ? ' on' : ''}`} style={{ '--bc': corDoTipo(b.tipo) } as React.CSSProperties} onClick={() => { setBlocoId(b.id); setSel(null); if (tocando) { void parar(); setTocando(false); setAgora(null) } }}><i />{b.nome}</button>
        ))}</div>
        <div className="progressao">{seq.map((s, i) => (
          <button key={i} className={`acorde-chip grande${agora === i ? ' tocando' : ''}${mostrado?.acorde === s.acorde && !tocando ? ' sel' : ''}`} style={{ '--fc': corDaFuncao(fn(s.acorde)) } as React.CSSProperties} onClick={() => tocar(s)}>
            <b>{s.mostrado}</b><small>{graus ? s.acorde : grauDe(s.acorde, tom)?.grau ?? ''}</small></button>
        ))}</div>

        <div className="tocador">
          <button className="botao" onClick={laco} disabled={carregando && !tocando}>{tocando ? <><Pause size={16} /> Parar</> : <><Play size={16} /> {carregando ? 'Carregando…' : `Tocar ${bloco?.nome ?? ''} em laço`}</>}</button>
          <span className="est-cont">{bloco?.bpm ?? bpm ?? 90} BPM · {bloco?.compassos} compassos</span>
          <div className="camadas" role="group" aria-label="Piano">
            {(['bloco', 'arpejo', 'nao'] as const).map(x => <button key={x} aria-pressed={op.piano === x} onClick={() => setOp({ ...op, piano: x })}>{x === 'bloco' ? 'Piano' : x === 'arpejo' ? 'Arpejo' : 'Sem piano'}</button>)}
          </div>
          {([['pad', 'Pad'], ['baixo', 'Baixo'], ['batida', 'Batida'], ['metronomo', 'Metrônomo']] as const).map(([k, n]) => (
            <button key={k} className="camada-sil" aria-pressed={op[k]} onClick={() => setOp({ ...op, [k]: !op[k] })}>{n}</button>
          ))}
        </div>
      </section>}

      {mostrado && <section className="no-teclado">
        <h3 className="h-tit">{mostrado.acorde}{tom && grauDe(mostrado.acorde, tom) ? <small> · {grauDe(mostrado.acorde, tom)!.grau} · {NOME_FUNCAO[grauDe(mostrado.acorde, tom)!.funcao]}</small> : null}</h3>
        <Teclado v={mostrado.v} />
        {mostrado.v && <p className="est-dica" style={{ margin: 0 }}>Mão direita: {mostrado.v.mao.map(n => NOTA_PT[n % 12]).join(' · ')} — baixo: {NOTA_PT[mostrado.v.baixo % 12]}</p>}
        {lerTom(tom) && depoisDe(mostrado.acorde, tom).length > 0 && <div className="depois">
          <span className="est-rot">Depois de {mostrado.acorde} costuma vir</span>
          <div className="paleta-chips">{depoisDe(mostrado.acorde, tom).map(g => (
            <button key={g.grau} className="acorde-chip" style={{ '--fc': corDaFuncao(g.funcao) } as React.CSSProperties} onClick={() => tocar({ acorde: g.acorde, v: encadear([mostrado.acorde, g.acorde])[1] })}><b>{graus ? g.grau : g.acorde}</b><small>{graus ? g.acorde : g.grau}</small></button>
          ))}</div>
        </div>}
      </section>}
      {carregando && !tocando && <span className="est-dica">Carregando o piano (só da primeira vez)…</span>}
    </div>
  )
}

export const IconeColar = ClipboardPaste
