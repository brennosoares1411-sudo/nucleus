'use client'
// Diário · Linha do tempo: "Neste dia" no alto, a faixa dos meses pintada pelo humor e um capítulo por mês
// (texto montado aqui com os números do mês, melhores fotos, calendário por humor e destaques). Rolar volta meses.
import { useEffect, useRef, useState } from 'react'
import { Book, Clapperboard, Dumbbell, Images, MapPin, Music, Smile, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { HUMORES, semMarcas, type Dia, type Registro } from '@/lib/diario'
import { linhas, useFoto } from '@/lib/loja'
import { Foto } from './comum'
import { useDoMes, type DoMes } from './fatos'
import { diaDaSemana, MESES } from './dias'

const MES = (m: string) => MESES[Number(m.slice(5, 7)) - 1]
const somarMes = (m: string, n: number) => { const d = new Date(`${m}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7) }
const diasNoMes = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate()
const lista = (x: string[]) => x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} e ${x[x.length - 1]}`

export function LinhaDoTempo({ hoje, irPara }: { hoje: string; irPara: (q: string) => void }) {
  const regs = linhas<Registro>('registros'), dias = linhas<Dia>('dias')
  const humor = new Map(dias.filter(d => d.humor).map(d => [d.id, d.humor!]))
  const mesHoje = hoje.slice(0, 7)
  const primeiro = [...regs.map(r => r.data), ...humor.keys()].sort()[0]?.slice(0, 7) ?? mesHoje
  const [n, setN] = useState(3)
  const fim = useRef<HTMLDivElement>(null)
  const meses = Array.from({ length: n }, (_, i) => somarMes(mesHoje, -i)).filter(m => m >= primeiro)
  const acabou = meses[meses.length - 1] === primeiro || !meses.length
  useEffect(() => {
    const el = fim.current
    if (!el) return
    const o = new IntersectionObserver(es => { if (es[0].isIntersecting) setN(x => x + 3) }, { rootMargin: '700px 0px' })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const [ano, setAno] = useState(hoje.slice(0, 4))
  const [ativo, setAtivo] = useState(mesHoje)
  const irMes = (m: string) => {
    const i = (Number(mesHoje.slice(0, 4)) - Number(m.slice(0, 4))) * 12 + Number(mesHoje.slice(5)) - Number(m.slice(5))
    setAtivo(m)
    if (i >= n) setN(i + 1)
    setTimeout(() => document.getElementById(`cap-${m}`)?.scrollIntoView({ behavior: 'smooth' }), 60)
  }
  const faixa = (m: string) => {
    const t = diasNoMes(m)
    return `linear-gradient(90deg, ${Array.from({ length: t }, (_, d) => {
      const dia = `${m}-${String(d + 1).padStart(2, '0')}`, h = humor.get(dia)
      const c = dia > hoje ? 'transparent' : h ? HUMORES[h - 1][1] : 'var(--linha)'
      return `${c} ${d / t * 100}% ${(d + 1) / t * 100}%`
    }).join(', ')})`
  }
  return (
    <div className="dr-tempo">
      <NesteDia hoje={hoje} regs={regs} abrir={d => irPara(`?d=${d}`)} />
      <nav className="dr-meses" aria-label="Meses">
        <button className="dr-ano" onClick={() => setAno(String(+ano - 1))} disabled={ano <= primeiro.slice(0, 4)} aria-label="Ano anterior">‹</button>
        <b className="dr-ano-n">{ano}</b>
        {MESES.map((nome, i) => {
          const m = `${ano}-${String(i + 1).padStart(2, '0')}`
          return <button key={m} disabled={m > mesHoje || m < primeiro} aria-current={ativo === m || undefined} onClick={() => irMes(m)}>
            <i style={{ background: m > mesHoje ? 'none' : faixa(m) }} />{nome.slice(0, 3)}</button>
        })}
        <button className="dr-ano" onClick={() => setAno(String(+ano + 1))} disabled={ano >= hoje.slice(0, 4)} aria-label="Próximo ano">›</button>
      </nav>
      {meses.map(m => <Capitulo key={m} mes={m} hoje={hoje} regs={regs.filter(r => r.data.startsWith(m))} humor={humor} irPara={irPara} />)}
      <div ref={fim} className="dr-fim">{acabou ? 'Aqui começa o seu diário.' : 'rolar volta mais meses'}</div>
    </div>
  )
}

function NesteDia({ hoje, regs, abrir }: { hoje: string; regs: Registro[]; abrir: (d: string) => void }) {
  const achado = Array.from({ length: 30 }, (_, i) => i + 1).map(n => {
    const d = `${Number(hoje.slice(0, 4)) - n}-${hoje.slice(5) === '02-29' ? '02-28' : hoje.slice(5)}`
    const rs = regs.filter(r => r.data === d && (r.texto.trim() || r.fotos.length))
    return rs.length ? { n, d, rs } : null
  }).find(Boolean)
  const foto = achado?.rs.flatMap(r => r.fotos)[0]
  const url = useFoto(foto ?? '')
  if (!achado) return null
  const texto = semMarcas(achado.rs.map(r => r.texto).join(' ')).trim()
  return (
    <button className="dr-neste" onClick={() => abrir(achado.d)}>
      <span className="dr-neste-f">{foto && url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt="" /> : <Sparkles size={20} />}</span>
      <span><small>Neste dia, há {achado.n === 1 ? 'um ano' : `${achado.n} anos`}</small><p>{texto ? `“${texto.slice(0, 140)}${texto.length > 140 ? '…' : ''}”` : 'Só fotos neste dia.'}</p></span>
    </button>
  )
}

function Capitulo({ mes, hoje, regs, humor, irPara }: { mes: string; hoje: string; regs: Registro[]; humor: Map<string, number>; irPara: (q: string) => void }) {
  const info = useDoMes(mes)
  const total = diasNoMes(mes), aberto = mes === hoje.slice(0, 7)
  const passados = aberto ? Number(hoje.slice(8)) : total
  const escritos = new Set([...regs.map(r => r.data), ...[...humor.keys()].filter(d => d.startsWith(mes))]).size
  const doMes = [...humor].filter(([d]) => d.startsWith(mes)).map(([, h]) => h)
  // Melhores fotos: dias de humor mais alto primeiro, depois os com mais fotos.
  const fotos = regs.flatMap(r => r.fotos.map(f => ({ f, data: r.data, peso: (humor.get(r.data) ?? 3) * 10 + r.fotos.length })))
    .sort((a, b) => b.peso - a.peso).filter((x, i, a) => a.findIndex(y => y.data === x.data) === i || a.length <= 3).slice(0, 3)
  return (
    <article className={`dr-cap${aberto ? ' aberto' : ''}`} id={`cap-${mes}`}>
      <div className="dr-cap-cab">
        <h2>{MES(mes)}</h2><span className="dr-cap-ano">{mes.slice(0, 4)}</span>
        <span className="dr-cap-est">{aberto ? `em andamento · ${escritos} de ${passados} ${passados > 1 ? 'dias escritos' : 'dia escrito'}` : `${escritos} de ${total} dias escritos`}</span>
      </div>
      <div className="dr-cap-corpo">
        <div>
          <p className="dr-cap-texto">{textoDoMes(mes, aberto, escritos, doMes, regs, info)}</p>
          {fotos.length > 0 && <div className={`dr-ftos n${fotos.length}`}>{fotos.map(x => (
            <button key={x.f} onClick={() => irPara(`?d=${x.data}`)} aria-label={`Abrir ${x.data}`}><Foto caminho={x.f} legenda={`${Number(x.data.slice(8))}/${x.data.slice(5, 7)}`} /></button>))}</div>}
        </div>
        <div>
          <Calendario mes={mes} hoje={hoje} humor={humor} regs={regs} abrir={d => irPara(`?d=${d}`)} />
          <Destaques info={info} doMes={doMes} />
          <div className="dr-cap-rod"><button className="pill" onClick={() => irPara('?aba=rolo')}><Images size={15} />Todas as fotos</button>
            {mes.endsWith('-12') && <button className="pill" onClick={() => irPara('?aba=retro')}><Sparkles size={15} />O ano de {mes.slice(0, 4)}</button>}</div>
        </div>
      </div>
    </article>
  )
}

/** Texto do capítulo, montado aqui com números e títulos (nada do que foi escrito, nada de IA). */
function textoDoMes(mes: string, aberto: boolean, escritos: number, doMes: number[], regs: Registro[], info?: DoMes) {
  const nome = MES(mes), Nome = nome[0].toUpperCase() + nome.slice(1)
  const f: string[] = []
  if (!escritos && !info) return `${Nome} ainda não tem páginas.`
  const bons = doMes.filter(h => h >= 4).length, ruins = doMes.filter(h => h <= 2).length
  const clima = doMes.length < 3 ? '' : bons >= doMes.length * .6 ? ', quase todos bons' : ruins >= doMes.length * .4 ? ', com vários dias difíceis' : bons > ruins ? ', mais bons que ruins' : ', de altos e baixos'
  f.push(!escritos ? `${Nome} ficou sem páginas no diário.` : `${aberto ? `${Nome} ainda está sendo escrito: até agora` : `${Nome} teve`} ${escritos} ${escritos === 1 ? 'dia escrito' : 'dias escritos'}${clima}.`)
  if (info) {
    const coisas: string[] = []
    if (info.treinos) coisas.push(`${info.treinos} ${info.treinos > 1 ? 'treinos' : 'treino'}`)
    if (info.pessoas.length) coisas.push(`mais tempo com ${lista(info.pessoas.map(p => p[0]))}`)
    if (info.novos.length) coisas.push(`${info.novos.length > 1 ? 'lugares novos' : 'um lugar novo'}: ${lista(info.novos.slice(0, 3))}`)
    if (coisas.length) f.push(`Foram ${lista(coisas)}.`)
    const cult: string[] = []
    if (info.vistos.length) cult.push(`na tela, ${lista(info.vistos.slice(0, 3))}`)
    if (info.lidos.length) cult.push(`na estante, ${lista(info.lidos.slice(0, 2))}`)
    if (info.ouvidos.length) cult.push(`nos fones, ${lista(info.ouvidos.slice(0, 3))}`)
    if (cult.length) { const t = lista(cult); f.push(t[0].toUpperCase() + t.slice(1) + '.') }
  }
  const nFotos = regs.reduce((s, r) => s + r.fotos.length, 0)
  if (nFotos) f.push(`${nFotos} ${nFotos > 1 ? 'fotos guardadas' : 'foto guardada'}.`)
  return f.join(' ')
}

function Calendario({ mes, hoje, humor, regs, abrir }: { mes: string; hoje: string; humor: Map<string, number>; regs: Registro[]; abrir: (d: string) => void }) {
  const com = new Set(regs.map(r => r.data))
  return (
    <div className="dr-cal">
      {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s, i) => <b key={i}>{s}</b>)}
      {Array.from({ length: diaDaSemana(`${mes}-01`) }, (_, i) => <span key={`v${i}`} />)}
      {Array.from({ length: diasNoMes(mes) }, (_, i) => {
        const d = `${mes}-${String(i + 1).padStart(2, '0')}`, h = humor.get(d)
        return <button key={d} disabled={d > hoje} className={`${h ? 'h' : com.has(d) ? 'e' : ''}${d === hoje ? ' hoje' : ''}`}
          style={h ? { '--h': HUMORES[h - 1][1] } as React.CSSProperties : undefined} onClick={() => abrir(d)}
          aria-label={`${i + 1}${h ? `, ${HUMORES[h - 1][0]}` : com.has(d) ? ', escrito' : ''}`}>{i + 1}</button>
      })}
    </div>
  )
}

function Destaques({ info, doMes }: { info?: DoMes; doMes: number[] }) {
  const itens: [LucideIcon, string, string, string][] = []
  if (info?.pessoas[0]) itens.push([Users, 'Mais com', info.pessoas[0][0], `${info.pessoas[0][1]} ${info.pessoas[0][1] > 1 ? 'dias' : 'dia'}`])
  if (info?.novos[0]) itens.push([MapPin, 'Lugar novo', info.novos[0], info.novos.length > 1 ? `+${info.novos.length - 1}` : ''])
  else if (info?.lugares[0]) itens.push([MapPin, 'Mais ido', info.lugares[0][0], `${info.lugares[0][1]}×`])
  if (info?.treinos) itens.push([Dumbbell, 'Treinos', String(info.treinos), ''])
  if (info?.ouvidos[0]) itens.push([Music, 'Trilha', info.ouvidos[0], info.ouvidos.length > 1 ? `+${info.ouvidos.length - 1}` : ''])
  if (info?.lidos[0]) itens.push([Book, 'Terminou', info.lidos[0], ''])
  if (info?.vistos[0]) itens.push([Clapperboard, 'Visto', info.vistos[0], info.vistos.length > 1 ? `+${info.vistos.length - 1}` : ''])
  const otimos = doMes.filter(h => h === 5).length
  if (otimos) itens.push([Smile, 'Dias ótimos', String(otimos), ''])
  if (!itens.length) return info ? null : <p className="dr-suave">Os destaques aparecem quando houver internet.</p>
  return <ul className="dr-dest">{itens.slice(0, 5).map(([I, a, b, x]) => <li key={a}><I size={16} /><span>{a} <b>{b}</b></span><small>{x}</small></li>)}</ul>
}
