'use client'
// Extras do Diário: "neste dia" em porta-retratos (1, 2, 5… anos atrás), números do ano com texto da IA e o livro do ano para imprimir/PDF.
import { useEffect, useState } from 'react'
import { Printer, Sparkles } from 'lucide-react'
import { semMarcas, ordemDaHora, type Dia, type Registro } from '@/lib/diario'
import { linhas } from '@/lib/loja'
import { useFoto } from '@/lib/loja'
import { numerosDoAno, textoDoAno, type NumerosAno } from './retro-acoes'

const anosAntes = (d: string, n: number) => `${Number(d.slice(0, 4)) - n}-${d.slice(5) === '02-29' && n % 4 ? '02-28' : d.slice(5)}`

function Moldura({ caminho, legenda, texto }: { caminho?: string; legenda: string; texto: string }) {
  const url = useFoto(caminho ?? '')
  return (
    <figure className="moldura">
      {caminho && url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt="" />}
      <figcaption>{legenda}</figcaption>
      {texto && <p>{texto}</p>}
    </figure>
  )
}

/** E42: porta-retratos com o mesmo dia de anos anteriores. */
export function NesteDia({ dia }: { dia: string }) {
  const todos = linhas<Registro>('registros')
  const itens = Array.from({ length: Number(dia.slice(0, 4)) - 2000 }, (_, i) => i + 1).map(n => {
    const d = anosAntes(dia, n)
    const rs = todos.filter(r => r.data === d && (r.texto.trim() || r.fotos.length))
    return rs.length ? { n, rs } : null
  }).filter((x): x is { n: number; rs: Registro[] } => !!x).slice(0, 8)
  if (!itens.length) return null
  return (
    <div className="ano">
      <b>Neste dia</b>
      <div className="retrato">{itens.map(({ n, rs }) => (
        <Moldura key={n} caminho={rs.flatMap(r => r.fotos)[0]} legenda={n === 1 ? 'há 1 ano' : `há ${n} anos`}
          texto={semMarcas(rs.map(r => r.texto).join(' ')).slice(0, 90)} />))}
      </div>
    </div>
  )
}

export function RetroExtras({ ano, humor }: { ano: string; humor: number[] }) {
  const [n, setN] = useState<NumerosAno | null>(null)
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [imprimir, setImprimir] = useState(false)
  useEffect(() => { setN(null); setTexto(''); setMsg(''); numerosDoAno(ano).then(r => r.n ? setN(r.n) : setMsg(r.erro ?? '')).catch(() => setMsg('Sem internet: os números do ano vêm do servidor.')) }, [ano])
  const pedir = async () => {
    if (!n) return
    setOcupado(true); setMsg('')
    const r = await textoDoAno(ano, n, humor).catch(() => ({ erro: 'Sem conexão.', texto: undefined }))
    setOcupado(false)
    if (r.texto) setTexto(r.texto); else setMsg(r.erro ?? 'Não deu certo.')
  }
  useEffect(() => {
    if (!imprimir) return
    const t = setTimeout(() => print(), 600) // dá tempo das fotos aparecerem
    const f = () => setImprimir(false)
    addEventListener('afterprint', f)
    return () => { clearTimeout(t); removeEventListener('afterprint', f) }
  }, [imprimir])
  return (
    <>
      {n && <div className="nums">{[[n.filmes, 'filmes'], [n.series, 'séries'], [n.livros, 'livros'], [n.treinos, 'treinos'], [n.lugares, 'lugares']].map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>}
      <div className="reg-acoes">
        <button className="pill" onClick={pedir} disabled={!n || ocupado}><Sparkles size={15} />{ocupado ? 'Escrevendo…' : 'Resumo do ano com IA'}</button>
        <button className="pill" onClick={() => setImprimir(true)}><Printer size={15} />Livro do ano (PDF)</button>
      </div>
      <p className="oculta">A IA recebe só os números e os títulos de filmes, séries e livros — nunca o que você escreveu no diário.</p>
      {texto && <p className="dica" role="status">{texto}</p>}
      {msg && <p className="dica" role="alert">{msg}</p>}
      {imprimir && <LivroImpresso ano={ano} texto={texto} />}
    </>
  )
}

function LivroImpresso({ ano, texto }: { ano: string; texto: string }) {
  const dias = new Map<string, Registro[]>()
  for (const r of linhas<Registro>('registros').filter(r => r.data.startsWith(ano))) dias.set(r.data, [...(dias.get(r.data) ?? []), r])
  const humores = new Map(linhas<Dia>('dias').map(d => [d.id, d.humor]))
  return (
    <article className="imprimir">
      <h1>Diário {ano}</h1>
      {texto && <p><i>{texto}</i></p>}
      {[...dias.keys()].sort().map(d => (
        <section key={d}>
          <h2>{d.split('-').reverse().join('/')}{humores.get(d) ? ` · humor ${humores.get(d)}/5` : ''}</h2>
          {dias.get(d)!.sort((a, b) => ordemDaHora(a.hora).localeCompare(ordemDaHora(b.hora))).map(r => (
            <div key={r.id}>{r.texto.trim() && <p><b>{r.hora}</b> {semMarcas(r.texto)}</p>}
              {r.fotos.slice(0, 3).map(f => <FotoImpressa key={f} caminho={f} />)}</div>))}
        </section>))}
    </article>
  )
}
function FotoImpressa({ caminho }: { caminho: string }) {
  const url = useFoto(caminho)
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" style={{ maxWidth: '60%', maxHeight: '8cm', margin: '4pt 6pt 8pt 0', breakInside: 'avoid' }} /> : null
}
