'use client'
// Teclado · exercícios: ler notas, campo harmônico, inversões, escalas, afinador e a extensão da voz. O placar é só da vez;
// a extensão fica guardada no aparelho para sugerir o tom que combina com a sua voz.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Mic, Volume2 } from 'lucide-react'
import { NOTA_PT, campo } from '@/lib/teoria'
import { CORES_MUSICA } from '@/lib/cor-musica'
import { abcNota } from '@/lib/teclado-abc'
import { NOME_INV, confereEscala, confereInversao, confereLeitura, notaLeitura, perguntaCampo, perguntaEscala, perguntaInversao, respostaInversao } from '@/lib/teclado-exercicios'
import { faixaDe, faixaValida, mediana, midiDe, rms, yin, type Faixa } from '@/lib/teclado-mic'
import { cor, Escolha } from '../../base-musica'
import { Teclas, type Acesa } from '../[id]/teclas'
import * as som from '../[id]/som'
import { Partitura } from '../partitura'
import { guardarVoz, lerVoz, useMic } from '../mic'

const nomeNota = (n: number) => NOTA_PT[((n % 12) + 12) % 12] + ' ' + (Math.floor(n / 12) - 1)
const acesasDe = (ns: number[], mao: 'd' | 'e' = 'd') => new Map<number, Acesa>(ns.map(n => [n, { mao }]))
const LISTA = [['Notas', 'Ache no teclado a nota da pauta'], ['Campo harmônico', 'Os acordes que combinam com um tom'], ['Inversões', 'O mesmo acorde em outra posição'], ['Escalas', 'Suba com o dedo certo'], ['Afinador', 'Veja se a nota está no lugar'], ['Extensão da voz', 'Descubra sua nota mais grave e mais aguda']] as const

export function TelaExercicios() {
  const [ex, setEx] = useState<number | null>(null)
  if (ex == null) return (
    <main className="nm" data-faixa="teclado"><div className="nm-pg">
      <header className="nm-cab"><Link className="nm-ic" href="/teclado" aria-label="Voltar"><ChevronLeft size={26} /></Link><h1 className="titulo">Exercícios</h1></header>
      <div className="tq-grade">{LISTA.map(([n, d], i) => <button key={n} onClick={() => setEx(i)}><b>{n}</b><span className="nm-sv">{d}</span></button>)}</div></div></main>)
  const E = [Leitura, Campo, Inversoes, Escalas, Afinador, Voz][ex]
  return (
    <main className="nm" data-faixa="teclado"><div className="nm-cheia nm-cor" style={cor(CORES_MUSICA[(ex + 3) % 10])}>
      <header className="nm-cab"><button className="nm-ic" onClick={() => setEx(null)} aria-label="Voltar"><ChevronLeft size={26} /></button><h1 className="titulo">{LISTA[ex][0]}</h1></header><E /></div></main>)
}

function usePlacar() {
  const [p, setP] = useState({ certas: 0, total: 0, seq: 0 })
  return [p, (ok: boolean) => setP(v => ({ certas: v.certas + (ok ? 1 : 0), total: v.total + 1, seq: ok ? v.seq + 1 : 0 }))] as const
}
function Placar({ p, msg }: { p: { certas: number; total: number; seq: number }; msg: string }) {
  return <p className="nm-sv" aria-live="polite" style={{ minHeight: 24 }}>{msg} {p.total > 0 && <span className="nm-num">{p.certas} de {p.total}{p.seq >= 3 && `, ${p.seq} seguidas`}</span>}</p>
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
    <><div className="tq-ex">
      <Escolha rotulo="Clave" valor={clave} mudar={c => { setClave(c); nova(c) }} opcoes={[['sol', 'Clave de sol'], ['fa', 'Clave de fá']]} />
      <Partitura abc={abcNota(alvo, clave)} largura={130} />
      <p className="vv">Que nota é esta? Toque nela.</p>
      <Placar p={p} msg={msg} />
      </div>
      <Teclas lo={lo} hi={hi} acesas={acesas} nomes={false} aoTocar={tocar} />
    </>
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
    <><div className="tq-ex">
      <h2 className="vv">{q.texto}</h2>
      <div className="nm-ops">{q.opcoes.map(o => <button key={o} className={'nm-bt' + (errada === o ? ' tq-errada' : errada && o === q.certo ? ' tq-certa' : '')} onClick={() => responder(o)}>{o}</button>)}</div>
      <Placar p={p} msg={msg} />
      {errada && <p>{campo(q.tom).map(g => `${g.grau} ${g.acorde}`).join('   ')}</p>}
      <p className="nm-sv nm-pq">Maior: I ii iii IV V vi vii°. Menor: i ii° III iv V VI VII.</p>
    </div></>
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
    <><div className="tq-ex">
      <h2 className="giga">{q.acorde}</h2><p className="vv">{NOME_INV[q.inv]}</p>
      <p className="nm-sv">Toque as três notas, uma de cada vez ou juntas. A mais grave decide a inversão.</p>
      <div className="nm-ops"><button className="nm-bt" onClick={() => void som.acorde(respostaInversao(q))} aria-label="Ouvir"><Volume2 size={16} /></button>
        <button className="nm-bt" onClick={() => { tocadas.current = []; setAcesas(new Map()) }}>Limpar</button></div>
      <Placar p={p} msg={msg} />
      </div>
      <Teclas lo={48} hi={84} acesas={acesas} nomes={false} aoTocar={tocar} />
    </>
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
    <><div className="tq-ex">
      <h2 className="vv">{q.nome}</h2>
      <p className="nm-sv">Toque subindo, da tônica até a oitava ({r.feitas} de {q.notas.length}). Dedos da direita: 1 2 3, passa o polegar, 1 2 3 4 5.</p>
      <div className="nm-ops"><button className="nm-bt" onClick={() => setVer(!ver)}>{ver ? 'Esconder' : 'Mostrar'} a escala</button>
        <button className="nm-bt" onClick={() => q.notas.forEach((n, i) => setTimeout(() => void som.nota(n), i * 350))} aria-label="Ouvir a escala"><Volume2 size={16} /></button></div>
      <Placar p={p} msg={msg} />
      </div>
      <Teclas lo={48} hi={84} acesas={acesas} nomes={ver} aoTocar={tocar} />
    </>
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
    <><div className="tq-ex">
      <button className="nm-bt cheio" style={{ alignSelf: 'flex-start' }} onClick={() => setLigar(!ligar)}><Mic size={16} />{ligar ? 'Desligar' : 'Ligar o microfone'}</button>
      <div className="giga">{leitura ? NOTA_PT[((leitura.n % 12) + 12) % 12] : '?'}</div>
      <div className="tq-afina" aria-hidden>{leitura && <i style={{ left: `${50 + c}%` }} />}</div><p className="vv" role="status">{leitura ? Math.abs(c) <= 10 ? 'No lugar certo' : c < 0 ? 'Um pouco abaixo' : 'Um pouco acima' : ligar ? 'Cante ou toque uma nota' : 'Ligue o microfone'}</p>
      <p className="nm-sv">Uma nota por vez. O som não sai do aparelho.</p>
      {mic.erro && <p role="alert">{mic.erro}</p>}
    </div></>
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
    <><div className="tq-ex">
      
      {faixa ? <><p className="vv">Sua voz vai de {nomeNota(faixa.min)} a {nomeNota(faixa.max)}</p><p>Nas músicas com melodia, em “Ver”, eu sugiro o tom que combina com ela. Fica guardado só neste aparelho.</p></> : <p className="vv">Cante do mais grave ao mais agudo, sem forçar</p>}
      {gravando ? <p className="vv" role="status">{resta} s. {ao ? `${nomeNota(ao.lo)} a ${nomeNota(ao.hi)}` : 'Comece pela nota mais grave'}</p>
        : <button className="nm-bt cheio" style={{ alignSelf: 'flex-start' }} onClick={comecar}><Mic size={16} />{faixa ? 'Medir de novo' : 'Medir (20 segundos)'}</button>}
      {mic.erro && <p role="alert">{mic.erro}</p>}
      {!gravando && notas.current.length > 0 && !faixaDe(notas.current) && <p role="alert">Poucas notas firmes. Cante mais perto do aparelho, num lugar quieto.</p>}
      </div>
      <Teclas lo={36} hi={84} acesas={acesasDe(destaque, 'e')} nomes={false} aoTocar={n => void som.nota(n)} />
    </>
  )
}
