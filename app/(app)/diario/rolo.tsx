'use client'
// Rolo de fotos do Diário: todas as fotos em ordem, e o mapa de onde foram tiradas (posição lida da própria foto).
import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { MapPin } from 'lucide-react'
import type { Registro } from '@/lib/diario'
import { linhas, salvar } from '@/lib/loja'
import { Caderno, Foto } from './comum'
import '../mundo.css'

const Mapa = dynamic(() => import('../lugares/mapa'), { ssr: false, loading: () => <div className="mapa" /> })
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function Rolo({ abrirDia }: { abrirDia: (d: string) => void }) {
  const [marcando, setMarcando] = useState<{ rid: string; caminho: string } | null>(null)
  const regs = linhas<Registro>('registros')
  const fotos = useMemo(() => regs.flatMap(r => r.fotos.map(f => ({ rid: r.id, caminho: f, data: r.data, loc: r.locais?.[f] })))
    .sort((a, b) => b.data.localeCompare(a.data)), [regs])
  const meses = [...new Set(fotos.map(f => f.data.slice(0, 7)))]
  const pinos = fotos.filter(f => f.loc).map(f => ({ id: f.caminho, lat: f.loc![0], lng: f.loc![1], letra: f.data.slice(8), cor: 'var(--eu)', quero: false, nome: f.data }))
  const marcar = (lat: number, lng: number) => {
    if (!marcando) return
    const r = regs.find(x => x.id === marcando.rid)
    salvar('registros', marcando.rid, { locais: { ...(r?.locais ?? {}), [marcando.caminho]: [+lat.toFixed(5), +lng.toFixed(5)] } })
    setMarcando(null)
  }
  return (
    <Caderno>
      <section className="folha rolo">
        <h2 className="titulo">Rolo de fotos</h2>
        <p className="oculta">{fotos.length} fotos · {pinos.length} com lugar. A posição vem da foto; nas que não têm, toque em &quot;Marcar onde&quot; e depois no mapa.</p>
        {marcando && <p className="dica" role="status">Toque no mapa onde essa foto foi tirada. <button className="pill" onClick={() => setMarcando(null)}>Cancelar</button></p>}
        <Mapa pinos={pinos} aoAbrir={c => abrirDia(fotos.find(f => f.caminho === c)?.data ?? '')} aoMarcar={marcando ? marcar : undefined} />
        {meses.map(m => (
          <div key={m}>
            <h3 className="titulo">{MES[+m.slice(5) - 1]} {m.slice(0, 4)}</h3>
            <div className="fotos">{fotos.filter(f => f.data.startsWith(m)).map(f => (
              <div key={f.caminho} className="rolo-item">
                <button type="button" onClick={() => abrirDia(f.data)} aria-label={`Abrir ${f.data}`}><Foto caminho={f.caminho} legenda={f.data.slice(8) + '/' + f.data.slice(5, 7)} /></button>
                {!f.loc && <button type="button" className="pill" onClick={() => setMarcando({ rid: f.rid, caminho: f.caminho })}><MapPin size={13} />Marcar onde</button>}
              </div>))}</div>
          </div>))}
        {!fotos.length && <p className="oculta">As fotos que você puser nos registros aparecem aqui.</p>}
      </section>
    </Caderno>
  )
}
