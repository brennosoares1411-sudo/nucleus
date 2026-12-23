'use client'
// O look de pé, girando em 3D: cima, baixo e calçado inflados a partir das fotos; jaqueta, acessório e perfume ao lado.
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { OCASIOES } from '@/lib/guarda-roupa'
import { fotoUrl, type PecaLinha, type Usado } from '@/lib/guarda-roupa-dados'
import { createFit } from '@/lib/guarda-roupa-3d'
import { medirFoto } from './motor'
import { Foto } from './dialogos'
import { apagarUso } from './acoes'
import type { Ctx } from './tela'

const rgb = (s: string) => (s.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(x => Number(x) / 255)
const imagem = (src: string) => new Promise<HTMLImageElement>((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nao; i.src = src })

export function Vestido({ p, cima, baixo, pes, extras, cods, usado, registrar, salvarLook, fechar }: { p: Ctx; cima: PecaLinha; baixo: PecaLinha; pes: PecaLinha | null; extras: PecaLinha[]; cods: Map<string, string>
  usado: Usado | null; registrar: (o?: { ocasiao?: string; lugar?: string }) => Promise<boolean>; salvarLook: () => void; fechar: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), tela = useRef<HTMLCanvasElement>(null)
  const router = useRouter()
  const [plano, setPlano] = useState(false) // sem WebGL2 ou sem foto: mostra os recortes parados
  const [lugar, setLugar] = useState(usado?.lugar ?? '')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    const d = dlg.current!, c = tela.current!; if (!d.open) d.showModal()
    let vivo = true, fig: ReturnType<typeof createFit> = null
    const obs = new ResizeObserver(() => fig?.resize())
    ;(async () => {
      const peca = async (x: PecaLinha, t: 'top' | 'bot' | 'pes') => { const src = fotoUrl(x); const [m, img] = await Promise.all([medirFoto(src, t), imagem(src)]); return { it: { ...m, src }, img } }
      const [T, B, P] = await Promise.all([peca(cima, 'top'), peca(baixo, 'bot'), pes ? peca(pes, 'pes').catch(() => null) : null])
      if (!vivo) return
      const e = getComputedStyle(d)
      fig = createFit(c, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, papel: rgb(e.backgroundColor), tinta: rgb(e.color) })
      if (!fig) return setPlano(true)
      fig.show(T.it, B.it, P?.it ?? null, T.img, B.img, P?.img ?? null); obs.observe(c)
    })().catch(() => vivo && setPlano(true))
    return () => { vivo = false; obs.disconnect(); fig?.stop() }
  }, [cima.foto, baixo.foto, pes?.foto]) // eslint-disable-line react-hooks/exhaustive-deps
  const rodar = async (f: () => Promise<unknown>) => { setOcupado(true); await f(); setOcupado(false) }
  const todas = [cima, baixo, ...(pes ? [pes] : [])]
  return (
    <dialog ref={dlg} className="gw-vest" onClose={fechar} aria-label="Look em 3D">
      {plano ? <div className="gw-plano">{todas.map(x => <Foto key={x.id} p={x} />)}</div> : <canvas ref={tela} key={`${cima.foto}${baixo.foto}${pes?.foto ?? ''}`} />}
      <header><small>{usado ? 'Usando hoje' : 'Experimentando'}</small><b>{cods.get(cima.id)}<i>×</i>{cods.get(baixo.id)}</b><p>{[...todas, ...extras].map(x => x.nome).join(' · ')}</p></header>
      {extras.length > 0 && <div className="gw-vest-ex">{extras.map(x => <figure key={x.id}><Foto p={x} /><figcaption>{x.nome}</figcaption></figure>)}</div>}
      <footer>
        {usado && <div className="gw-vest-onde"><div className="gw-ocs">{OCASIOES.map(o => <button key={o} aria-pressed={usado.ocasiao === o} disabled={ocupado} onClick={() => rodar(() => registrar({ ocasiao: o, lugar }))}>{o}</button>)}</div>
          <input value={lugar} placeholder="Lugar (se quiser)" aria-label="Lugar" onChange={e => setLugar(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} onBlur={() => lugar !== (usado.lugar ?? '') && rodar(() => registrar({ lugar }))} /></div>}
        <div className="gw-vest-bot">
          {usado && <button disabled={ocupado} onClick={() => rodar(async () => { const r = await apagarUso(usado.id); p.avisar(r.erro ?? 'Tirado de hoje'); router.refresh() })}>Tirar de hoje</button>}
          {usado && <button onClick={() => { p.sujar([cima.id, baixo.id], true); p.avisar('Cima e baixo marcadas como sujas') }}>Marcar as duas sujas</button>}
          <button onClick={() => { dlg.current?.close(); salvarLook() }}>Salvar look</button>
          {!usado && <button disabled={ocupado} onClick={() => rodar(() => registrar())}>Usar hoje</button>}
          <button className="pri" onClick={() => dlg.current?.close()}>Pronto</button>
        </div>
      </footer>
    </dialog>
  )
}
