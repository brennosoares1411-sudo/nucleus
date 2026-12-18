'use client'
// Sala de teclado · T6 e T7: exercícios rápidos (ler notas, campo harmônico, inversões, escalas), o afinador e a
// extensão da voz. Placar só da sessão; a extensão fica guardada no aparelho para o "tom fácil" das músicas.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Mic, RotateCcw, Volume2 } from 'lucide-react'
import { NOTA_PT, campo } from '@/lib/teoria'
import { abcNota } from '@/lib/teclado-abc'
import { NOME_INV, confereEscala, confereInversao, confereLeitura, notaLeitura, perguntaCampo, perguntaEscala, perguntaInversao, respostaInversao } from '@/lib/teclado-exercicios'
import { faixaDe, faixaValida, mediana, midiDe, rms, yin, type Faixa } from '@/lib/teclado-mic'
import { Teclas, type Acesa } from '../[id]/teclas'
import * as som from '../[id]/som'
import { Partitura } from '../partitura'
import { guardarVoz, lerVoz, useMic } from '../mic'
import '../teclado.css'

const ABAS = ['Notas', 'Campo', 'Inversões', 'Escalas', 'Afinador', 'Voz'] as const
type Aba = typeof ABAS[number]
const nomeNota = (n: number) => NOTA_PT[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1)
const acesasDe = (ns: number[], mao: 'd' | 'e' = 'd') => new Map<number, Acesa>(ns.map(n => [n, { mao }]))

function usePlacar() {
  const [p, setP] = useState({ certas: 0, total: 0, seq: 0 })
  return [p, (ok: boolean) => setP(v => ({ certas: v.certas + (ok ? 1 : 0), total: v.total + 1, seq: ok ? v.seq + 1 : 0 }))] as const
}
function Placar({ p, msg }: { p: { certas: number; total: number; seq: number }; msg: string }) {
  return <p className="tk-placar" aria-live="polite"><b>{p.certas} de {p.total}</b>{p.seq >= 3 && <span> · {p.seq} seguidas</span>}{msg && <span className="tk-ex-msg"> · {msg}</span>}</p>
}

export function TelaExercicios() {
  const [aba, setAba] = useState<Aba>('Notas')
  return (
    <div className="tk tk-ex">
      <header className="tk-topo">
        <Link className="tk-voltar" href="/teclado" aria-label="Voltar ao caderno"><ArrowLeft size={18} /></Link>
        <h1 className="titulo">Exercícios</h1>
      </header>
      <div className="tk-seg tk-ex-abas" role="tablist">{ABAS.map(a => <button key={a} role="tab" aria-selected={aba === a} className={aba === a ? 'on' : ''} onClick={() => setAba(a)}>{a}</button>)}</div>
      {aba === 'Notas' && <Leitura />}
      {aba === 'Campo' && <Campo />}
      {aba === 'Inversões' && <Inversoes />}
      {aba === 'Escalas' && <Escalas />}
      {aba === 'Afinador' && <Afinador />}
      {aba === 'Voz' && <Voz />}
    </div>
  )
}

function Leitura() {
  const [clave, setClave] = useState<'sol' | 'fa'>('sol')
  const [alvo, setAlvo] = useState(() => notaLeitura('sol', Math.random))
  const [p, marcar] = usePlacar()
  const [msg, setMsg] = useState('')
  const [acesas, setAcesas] = useState(new Map<number, Acesa>())
  const nova = (c = clave) => { setAlvo(a => notaLeitura(c, Math.random, a)); setAcesas(new Map()) }
  const tocar = (n: number) => {
    void som.nota(n)
    const ok = confereLeitura(alvo, n)
    marcar(ok); setMsg(ok ? `Isso: ${nomeNota(alvo)}.` : `Era ${nomeNota(alvo)}.`)
    if (ok) setTimeout(() => nova(), 500); else setAcesas(acesasDe([alvo], 'e'))
  }
  const [lo, hi] = clave === 'sol' ? [60, 84] : [36, 60]
  return (
    <section className="tk-ex-caixa">
      <div className="tk-seg">{(['sol', 'fa'] as const).map(c => <button key={c} className={clave === c ? 'on' : ''} onClick={() => { setClave(c); nova(c) }}>Clave de {c === 'sol' ? 'sol' : 'fá'}</button>)}</div>
      <Partitura abc={abcNota(alvo, clave)} classe="tk-ex-nota" escala={1.6} />
      <p className="tk-dica">Toque a nota no teclado (a oitava não importa).</p>
      <Placar p={p} msg={msg} />
      <Teclas lo={lo} hi={hi} acesas={acesas} nomes={false} aoTocar={tocar} />
    </section>
  )
}

function Campo() {
  const [q, setQ] = useState(() => perguntaCampo(Math.random))
  const [p, marcar] = usePlacar()
  const [msg, setMsg] = useState('')
  const [errada, setErrada] = useState<string | null>(null)
  const responder = (o: string) => {
    const ok = o === q.certo
    marcar(ok); setMsg(ok ? 'Isso.' : `Era ${q.certo}.`)
    if (ok) { setErrada(null); setQ(perguntaCampo(Math.random)) } else setErrada(o)
  }
  return (
    <section className="tk-ex-caixa">
      <h2 className="tk-ex-perg">{q.texto}</h2>
      <div className="tk-ex-opcoes">{q.opcoes.map(o => <button key={o} className={'tk-chip' + (errada === o ? ' errada' : errada && o === q.certo ? ' on' : '')} onClick={() => responder(o)}>{o}</button>)}</div>
      <Placar p={p} msg={msg} />
      <div className="tk-ex-campo">{campo(q.tom).map(g => <span key={g.grau}><small>{g.grau}</small>{errada ? g.acorde : '·'}</span>)}</div>
      <p className="tk-dica">Maior: I ii iii IV V vi vii°. Menor: i ii° III iv V VI VII. O V é a tensão que volta para casa.</p>
    </section>
  )
}

function Inversoes() {
  const [q, setQ] = useState(() => perguntaInversao(Math.random))
  const [p, marcar] = usePlacar()
  const [msg, setMsg] = useState('')
  const [acesas, setAcesas] = useState(new Map<number, Acesa>())
  const tocadas = useRef<number[]>([])
  const tocar = (n: number) => {
    void som.nota(n)
    tocadas.current.push(n)
    setAcesas(acesasDe(tocadas.current))
    const r = confereInversao(q, tocadas.current)
    if (r == null) return
    marcar(r); setMsg(r ? 'Isso.' : 'Não era essa. A resposta está acesa.')
    tocadas.current = []
    if (r) setTimeout(() => { setQ(x => perguntaInversao(Math.random, x.acorde)); setAcesas(new Map()) }, 600)
    else setAcesas(acesasDe(respostaInversao(q), 'e'))
  }
  return (
    <section className="tk-ex-caixa">
      <h2 className="tk-ex-perg">{q.acorde}, {NOME_INV[q.inv]}</h2>
      <p className="tk-dica">Toque as três notas, uma de cada vez ou juntas. A mais grave decide a inversão.</p>
      <div className="tk-lin"><button className="tk-ic" onClick={() => void som.acorde(respostaInversao(q))} aria-label="Ouvir"><Volume2 size={16} /></button>
        <button className="tk-chip" onClick={() => { tocadas.current = []; setAcesas(new Map()) }}><RotateCcw size={13} /> Limpar</button></div>
      <Placar p={p} msg={msg} />
      <Teclas lo={48} hi={84} acesas={acesas} nomes={false} aoTocar={tocar} />
    </section>
  )
}

function Escalas() {
  const [q, setQ] = useState(() => perguntaEscala(Math.random))
  const [p, marcar] = usePlacar()
  const [msg, setMsg] = useState('')
  const [tocadas, setTocadas] = useState<number[]>([])
  const [ver, setVer] = useState(false)
  const r = confereEscala(q, tocadas)
  const tocar = (n: number) => {
    void som.nota(n)
    const novas = [...tocadas, n], c = confereEscala(q, novas)
    if (c.erro) { marcar(false); setMsg(`A ${c.feitas + 1}ª nota era ${NOTA_PT[q.notas[c.feitas] % 12]}. Recomece.`); setTocadas([]); return }
    setTocadas(novas)
    if (c.pronta) { marcar(true); setMsg('Escala inteira.'); setTimeout(() => { setQ(x => perguntaEscala(Math.random, x.nome)); setTocadas([]); setVer(false) }, 700) }
  }
  const acesas = acesasDe(ver ? q.notas : q.notas.slice(0, r.feitas), ver ? 'e' : 'd')
  return (
    <section className="tk-ex-caixa">
      <h2 className="tk-ex-perg">{q.nome}</h2>
      <p className="tk-dica">Toque subindo, da tônica até a oitava ({r.feitas} de {q.notas.length}). Dedos da direita: 1 2 3, passa o polegar, 1 2 3 4 5.</p>
      <div className="tk-lin"><button className="tk-chip" onClick={() => setVer(!ver)}>{ver ? 'Esconder' : 'Mostrar'} a escala</button>
        <button className="tk-ic" onClick={() => q.notas.forEach((n, i) => setTimeout(() => void som.nota(n), i * 350))} aria-label="Ouvir a escala"><Volume2 size={16} /></button></div>
      <Placar p={p} msg={msg} />
      <Teclas lo={48} hi={84} acesas={acesas} nomes={ver} aoTocar={tocar} />
    </section>
  )
}

function Afinador() {
  const [ligar, setLigar] = useState(false)
  const [leitura, setLeitura] = useState<{ n: number; cents: number; f: number } | null>(null)
  const hist = useRef<number[]>([])
  const mic = useMic(ligar, (b, taxa) => {
    const r = rms(b) > 0.008 ? yin(b, taxa) : null
    if (!r || r.clareza < 0.85) return
    hist.current = [...hist.current.slice(-4), r.freq]
    const f = mediana(hist.current)!, m = midiDe(f)
    setLeitura({ ...m, f })
  })
  useEffect(() => { if (!ligar) { setLeitura(null); hist.current = [] } }, [ligar])
  const c = leitura?.cents ?? 0
  return (
    <section className="tk-ex-caixa tk-afinador">
      <button className="botao" onClick={() => setLigar(!ligar)}><Mic size={16} />{ligar ? 'Desligar' : 'Ligar o microfone'}</button>
      <div className="tk-af-nota"><b>{leitura ? nomeNota(leitura.n) : '—'}</b><small>{leitura ? `${Math.round(leitura.f)} Hz · ${c > 0 ? '+' : ''}${c} cents` : ligar ? 'cante ou toque uma nota' : ''}</small></div>
      <div className="tk-af-barra" aria-hidden><i style={{ left: `${50 + c}%` }} className={Math.abs(c) <= 10 ? 'ok' : ''} /></div>
      <p className="tk-dica">Uma nota por vez. Verde = afinado (até 10 cents). Serve para a voz e para conferir o teclado.</p>
      {mic.erro && <p className="tk-erro">{mic.erro}</p>}
    </section>
  )
}

function Voz() {
  const [faixa, setFaixa] = useState<Faixa | null>(null)
  const [gravando, setGravando] = useState(false)
  const [resta, setResta] = useState(0)
  const [ao, setAo] = useState<{ lo: number; hi: number } | null>(null)
  const notas = useRef<number[]>([]), ult = useRef<number[]>([])
  useEffect(() => setFaixa(faixaValida(lerVoz())), [])
  const mic = useMic(gravando, (b, taxa) => {
    const r = rms(b) > 0.01 ? yin(b, taxa) : null
    if (!r || r.clareza < 0.9) { ult.current = []; return }
    const n = midiDe(r.freq).n
    ult.current = [...ult.current.slice(-2), n]
    if (ult.current.length === 3 && ult.current.every(x => x === n)) {
      notas.current.push(n)
      setAo(v => ({ lo: Math.min(v?.lo ?? n, n), hi: Math.max(v?.hi ?? n, n) }))
    }
  })
  useEffect(() => {
    if (!gravando) return
    const t0 = Date.now()
    const id = setInterval(() => {
      const r = 20 - Math.floor((Date.now() - t0) / 1000)
      setResta(r)
      if (r <= 0) {
        setGravando(false)
        const f = faixaDe(notas.current)
        if (f) { setFaixa(f); guardarVoz(f) }
      }
    }, 250)
    return () => clearInterval(id)
  }, [gravando])
  const comecar = () => { notas.current = []; ult.current = []; setAo(null); setGravando(true) }
  const destaque = useMemo(() => faixa ? Array.from({ length: faixa.max - faixa.min + 1 }, (_, i) => faixa.min + i) : [], [faixa])
  return (
    <section className="tk-ex-caixa">
      <h2 className="tk-ex-perg">Sua extensão</h2>
      {faixa ? <p><b>{nomeNota(faixa.min)} a {nomeNota(faixa.max)}</b> · {faixa.max - faixa.min} semitons confortáveis. Nas músicas, “Tom e versão” sugere o tom fácil para cantar.</p>
        : <p className="tk-dica">Ainda não medida.</p>}
      {gravando ? <p className="tk-placar"><b>{resta}s</b> · cante devagar do mais grave ao mais agudo, sem forçar{ao && <span> · {nomeNota(ao.lo)} a {nomeNota(ao.hi)}</span>}</p>
        : <button className="botao" onClick={comecar}><Mic size={16} />{faixa ? 'Medir de novo' : 'Medir (20 segundos)'}</button>}
      {mic.erro && <p className="tk-erro">{mic.erro}</p>}
      {!gravando && notas.current.length > 0 && !faixaDe(notas.current) && <p className="tk-erro">Poucas notas firmes. Cante mais perto do aparelho, num lugar quieto.</p>}
      <Teclas lo={36} hi={84} acesas={acesasDe(destaque, 'e')} nomes={false} aoTocar={n => void som.nota(n)} />
      <p className="tk-dica">Fica guardada só neste aparelho.</p>
    </section>
  )
}
