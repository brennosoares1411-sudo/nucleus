'use client'
// Revisar: um cartão por vez. Direita (ou →) mantém, esquerda (ou ←) apaga. O apagar espera uns segundos para dar tempo do "Desfazer".
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useItens } from '../itens'
import { proximoAniversario } from '@/lib/mundo'
import { dm, fotoMundo } from '../mundo-comum'
import { revisarPessoa } from './acoes'
import type { Pessoa } from './tela'

// Quem tem mais coisa anotada vem por último: as primeiras centenas são decisões rápidas.
const peso = (p: Pessoa) => [p.foto, p.aniversario, p.gostos, p.notas, p.visto, p.grupo, p.relacao, p.apelido, p.datas.length ? 1 : null, p.lembrar_dias].filter(Boolean).length
const ESPERA = 5000

export function Revisar({ pessoas, hoje, comPresente }: { pessoas: Pessoa[]; hoje: string; comPresente: Set<string> }) {
  const { avisar } = useItens()
  const router = useRouter()
  const [fila, setFila] = useState(() => pessoas.filter(p => !(p as Pessoa & { revisada?: boolean }).revisada).sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome)))
  const [feitas, setFeitas] = useState(0)
  const [dx, setDx] = useState(0)
  const [desfazer, setDesfazer] = useState<Pessoa | null>(null)
  const pendente = useRef<{ p: Pessoa; t: ReturnType<typeof setTimeout> } | null>(null)
  const inicio = useRef<number | null>(null)
  const p = fila[0]

  const gravar = (id: string, manter: boolean) => revisarPessoa(id, manter).then(r => r.erro && avisar(r.erro))
  const confirmarPendente = () => {
    const x = pendente.current
    if (!x) return
    clearTimeout(x.t); pendente.current = null; setDesfazer(null); gravar(x.p.id, false)
  }
  const decidir = (manter: boolean) => {
    if (!p) return
    confirmarPendente()
    setFila(f => f.slice(1)); setFeitas(n => n + 1); setDx(0)
    if (manter) gravar(p.id, true)
    else { pendente.current = { p, t: setTimeout(confirmarPendente, ESPERA) }; setDesfazer(p) }
  }
  const voltar = () => {
    const x = pendente.current
    if (!x) return
    clearTimeout(x.t); pendente.current = null; setDesfazer(null)
    setFila(f => [x.p, ...f]); setFeitas(n => n - 1)
  }

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') decidir(true); else if (e.key === 'ArrowLeft') decidir(false); else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) voltar() }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })
  // Ao sair da aba: grava o apagar que estava esperando e atualiza a lista do mural.
  useEffect(() => () => { confirmarPendente(); router.refresh() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <div className="rv"><p className="livre">Ninguém para revisar. {feitas > 0 && `${feitas} revisadas agora.`}</p>
    {desfazer && <button className="botao secundario" onClick={voltar}>Desfazer: {desfazer.nome}</button>}</div>

  const aniv = p.aniversario ? proximoAniversario(p.aniversario, hoje) : null
  const tem = [p.aniversario && 'aniversário', p.visto && 'encontros', comPresente.has(p.id) && 'presentes', (p.notas || p.gostos) && 'notas'].filter(Boolean) as string[]
  const lado = dx > 60 ? 'manter' : dx < -60 ? 'apagar' : ''
  return (
    <div className="rv">
      <p className="mu-suave">{fila.length} para revisar · {feitas} feitas · arraste ou use ← →</p>
      <div className={`rv-cartao ${lado}`} style={{ transform: `translateX(${dx}px) rotate(${dx / 20}deg)`, transition: inicio.current == null ? 'transform .25s var(--mola)' : 'none' }}
        onPointerDown={e => { inicio.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={e => inicio.current != null && setDx(e.clientX - inicio.current)}
        onPointerUp={() => { inicio.current = null; if (Math.abs(dx) > 110) decidir(dx > 0); else setDx(0) }}
        onPointerCancel={() => { inicio.current = null; setDx(0) }}>
        {p.foto ? <img src={fotoMundo(p.foto)} alt="" draggable={false} /> : <span className="rv-letra titulo">{(p.apelido || p.nome)[0]?.toUpperCase()}</span>}
        <b className="titulo">{p.nome}</b>
        <div className="mu-chips">
          {p.instagram && <a className="mu-chip" href={`https://instagram.com/${encodeURIComponent(p.instagram)}`} target="_blank" rel="noreferrer" onPointerDown={e => e.stopPropagation()}>@{p.instagram}</a>}
          {aniv && <span className="mu-chip">{dm(aniv.data)}{aniv.idade != null ? ` · ${aniv.idade} anos` : ''}</span>}
          {p.cidade && <span className="mu-chip">{p.cidade}</span>}
          {p.grupo && <span className="mu-chip">{p.grupo}</span>}
        </div>
        {tem.length > 0 && <p className="rv-selo">Tem {tem.join(', ')}</p>}
        <span className="rv-marca">{lado === 'manter' ? 'MANTER' : lado === 'apagar' ? 'APAGAR' : ''}</span>
      </div>
      <div className="rv-botoes">
        <button className="botao secundario" onClick={() => decidir(false)}>← Apagar</button>
        <button className="botao" onClick={() => decidir(true)}>Manter →</button>
      </div>
      {desfazer && <button className="botao secundario rv-desfazer" onClick={voltar}>Desfazer: {desfazer.nome}</button>}
    </div>
  )
}
