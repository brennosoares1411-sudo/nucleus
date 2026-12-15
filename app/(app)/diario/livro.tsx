'use client'
// Diário em livro: estante com um volume por ano; o volume abre (capa de couro) e as páginas viram em 3D.
// Só leitura: tocar numa página leva ao dia, onde se escreve.
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Library, PenLine } from 'lucide-react'
import { HUMORES, ordemDaHora, semMarcas, type Dia, type Registro } from '@/lib/diario'
import { linha, linhas } from '@/lib/loja'
import { Foto } from './comum'
import './livro.css'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const COURO = ['#6b3a22', '#2f4a63', '#6e2f3c', '#3d5a2a', '#5b3a7a', '#2b2523']
const irPara = (q: string) => { window.history.pushState(null, '', `/diario${q}`); scrollTo(0, 0) }

/** Dias do ano com alguma coisa escrita, foto ou humor. */
function diasDoAno(ano: string) {
  const regs = linhas<Registro>('registros').filter(r => r.data.startsWith(ano) && (r.texto.trim() || r.fotos.length)).map(r => r.data)
  const humor = linhas<Dia>('dias').filter(d => d.id.startsWith(ano) && d.humor).map(d => d.id)
  return [...new Set([...regs, ...humor])].sort()
}

function useEstreito() {
  const [e, setE] = useState(false)
  useEffect(() => { const m = matchMedia('(max-width: 760px)'); const f = () => setE(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return e
}

export function Livro({ hoje }: { hoje: string }) {
  const [ano, setAno] = useState<string | null>(null)
  const anos = [...new Set([hoje.slice(0, 4), ...linhas<Registro>('registros').map(r => r.data.slice(0, 4))])].sort().reverse()
  if (ano) return <Volume key={ano} ano={ano} cor={COURO[anos.indexOf(ano) % COURO.length]} voltar={() => setAno(null)} />
  return (
    <section className="estante-d">
      <div className="prateleira-d">
        {anos.map((a, i) => { const n = diasDoAno(a).length
          return <button key={a} className="vol" style={{ '--couro': COURO[i % COURO.length], '--alt': .78 + (Number(a) % 3) * .07, '--larg': `${Math.min(92, 46 + n / 5)}px` } as React.CSSProperties}
            onClick={() => setAno(a)} title={`${a} · ${n} dias`}><span className="vol-ano">{a}</span><span className="vol-titulo">Diário</span><small>{n} dias</small></button> })}
        <span className="aparador" />
      </div>
      <p className="oculta">Escolha um volume para folhear. Para escrever, use a aba Dia.</p>
    </section>
  )
}

type Virada = { dir: 1 | -1; de: number; para: number }

function Volume({ ano, cor, voltar }: { ano: string; cor: string; voltar: () => void }) {
  const estreito = useEstreito()
  const porVez = estreito ? 1 : 2
  const paginas = ['rosto', ...diasDoAno(ano)]
  const [k, setK] = useState(0)
  const [virada, setVirada] = useState<Virada | null>(null)
  const [aberto, setAberto] = useState(false)
  const toque = useRef<number | null>(null)
  const arrastou = useRef(false)
  useEffect(() => { const t = setTimeout(() => setAberto(true), 120); return () => clearTimeout(t) }, [])
  useEffect(() => { setK(x => x - (x % porVez)) }, [porVez])

  const ir = (para: number) => {
    para = Math.max(0, Math.min(para - (para % porVez), paginas.length - 1 - ((paginas.length - 1) % porVez)))
    if (para === k || virada) return
    setVirada({ dir: para > k ? 1 : -1, de: k, para })
    setTimeout(() => { setK(para); setVirada(null) }, 650)
  }
  const pag = (i: number) => i >= 0 && i < paginas.length ? <Pagina d={paginas[i]} ano={ano} n={i} /> : <div className="pg-livro vazia" />
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') ir(k + porVez); if (e.key === 'ArrowLeft') ir(k - porVez) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })

  // O que fica embaixo durante a virada, e a folha que vira por cima.
  const v = virada
  let esquerda = pag(k), direita = pag(k + 1), unica = pag(k), folha: React.ReactNode = null
  if (v && porVez === 2) {
    if (v.dir === 1) { esquerda = pag(v.de); direita = pag(v.para + 1); folha = <div className="folha-vira dir"><div className="face">{pag(v.de + 1)}</div><div className="face verso">{pag(v.para)}</div></div> }
    else { esquerda = pag(v.para); direita = pag(v.de + 1); folha = <div className="folha-vira esq"><div className="face">{pag(v.de)}</div><div className="face verso">{pag(v.para + 1)}</div></div> }
  } else if (v) {
    if (v.dir === 1) { unica = pag(v.para); folha = <div className="folha-vira um"><div className="face">{pag(v.de)}</div><div className="face verso"><div className="pg-livro vazia" /></div></div> }
    else { unica = pag(v.de); folha = <div className="folha-vira um volta"><div className="face">{pag(v.para)}</div><div className="face verso"><div className="pg-livro vazia" /></div></div> }
  }
  const meses = [...new Set(paginas.slice(1).map(d => d.slice(5, 7)))]

  return (
    <section className="volume-d">
      <div className="vol-barra">
        <button className="pill" onClick={voltar}><Library size={15} />Estante</button>
        <b className="titulo">{ano}</b>
        <span className="suave">{paginas.length - 1} dias</span>
      </div>
      <div className={`livro3d${porVez === 1 ? ' um' : ''}${aberto ? ' aberto' : ''}`} style={{ '--couro': cor } as React.CSSProperties}
        onPointerDown={e => { toque.current = e.clientX; arrastou.current = false }}
        onPointerUp={e => { if (toque.current == null) return; const dx = e.clientX - toque.current; toque.current = null; if (Math.abs(dx) > 50) { arrastou.current = true; ir(k + (dx < 0 ? porVez : -porVez)) } }}
        onClickCapture={e => { if (arrastou.current || virada) { e.stopPropagation(); arrastou.current = false } }}>
        <div className="miolo">
          {porVez === 2 ? <><div className="lado-l">{esquerda}</div><div className="lado-r">{direita}</div></> : <div className="lado-u">{unica}</div>}
          {folha}
        </div>
        <div className="capa3d"><div className="face"><span className="capa-ano">{ano}</span><span className="capa-tit">Diário</span></div><div className="face verso" /></div>
      </div>
      <div className="vol-nav">
        <button className="pill" onClick={() => ir(k - porVez)} disabled={k === 0} aria-label="Voltar página"><ChevronLeft size={16} /></button>
        <div className="vol-meses">{meses.map(m => <button key={m} className="mu-chip" onClick={() => ir(paginas.findIndex(d => d.slice(5, 7) === m && d !== 'rosto'))}>{MESES[Number(m) - 1].slice(0, 3)}</button>)}</div>
        <button className="pill" onClick={() => ir(k + porVez)} disabled={k + porVez >= paginas.length} aria-label="Virar página"><ChevronRight size={16} /></button>
      </div>
    </section>
  )
}

function Pagina({ d, ano, n }: { d: string; ano: string; n: number }) {
  if (d === 'rosto') return (
    <div className="pg-livro rosto"><small>volume</small><b className="titulo">{ano}</b><span>Diário</span><i>{n === 0 ? 'folheie com as setas ou arrastando' : ''}</i></div>
  )
  const regs = linhas<Registro>('registros').filter(r => r.data === d).sort((a, b) => ordemDaHora(a.hora).localeCompare(ordemDaHora(b.hora)))
  const h = linha<Dia>('dias', d)?.humor
  const fotos = regs.flatMap(r => r.fotos).slice(0, 2)
  return (
    <div className="pg-livro" onClick={() => irPara(`?d=${d}`)} role="button" tabIndex={0} aria-label={`Abrir ${d}`}>
      <header><span className="titulo">{Number(d.slice(8))}</span><div><small>{MESES[Number(d.slice(5, 7)) - 1]}</small><b>{SEMANA[new Date(`${d}T00:00:00Z`).getUTCDay()]}</b></div>
        {h && <i className="pg-humor" style={{ background: HUMORES[h - 1][1] }} title={HUMORES[h - 1][0]} />}</header>
      <div className="pg-texto">
        {regs.filter(r => r.texto.trim()).map(r => <p key={r.id}><time>{r.hora}</time>{semMarcas(r.texto)}</p>)}
        {fotos.length > 0 && <div className="pg-fotos">{fotos.map((f, i) => <Foto key={f} caminho={f} giro={i ? 3 : -2} />)}</div>}
      </div>
      <span className="pg-num">{n}</span>
      <span className="pg-escrever"><PenLine size={13} />abrir o dia</span>
    </div>
  )
}
