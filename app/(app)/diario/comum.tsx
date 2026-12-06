'use client'
// Peças comuns do Diário e das Notas: selo de sincronização, foto, humor e o "caderno" (capa, fita, folhas).
import { Cloud, CloudOff, CloudUpload, ImagePlus, X } from 'lucide-react'
import { pedirSync, useFoto, useLoja } from '@/lib/loja'
import { HUMORES } from '@/lib/diario'

export function Selo() {
  const { online, pendentes, sincronizando, erro } = useLoja()
  const [Icone, texto] = !online ? [CloudOff, pendentes ? `Sem internet · ${pendentes} por enviar` : 'Sem internet']
    : sincronizando || pendentes ? [CloudUpload, 'Enviando…'] : [Cloud, 'Sincronizado']
  return <button className={`sync${!online || erro ? ' off' : ''}`} onClick={() => pedirSync(true, 0)} title={erro ?? 'Sincronizar agora'}><Icone size={15} />{erro ?? texto}</button>
}

export function Foto({ caminho, giro = 0, legenda, tirar }: { caminho: string; giro?: number; legenda?: string; tirar?: () => void }) {
  const url = useFoto(caminho)
  return (
    <figure className="foto-cad" style={{ '--r': `${giro}deg` } as React.CSSProperties}>
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={legenda ?? ''} /></a> : <span className="foto-vazia">foto no outro aparelho</span>}
      {legenda && <figcaption>{legenda}</figcaption>}
      {tirar && <button type="button" onClick={tirar} aria-label="Tirar foto"><X size={14} /></button>}
    </figure>
  )
}

export function BotaoFoto({ aoEscolher, rotulo = 'Foto' }: { aoEscolher: (a: File[]) => void; rotulo?: string }) {
  return <label className="pill"><ImagePlus size={15} />{rotulo}
    <input type="file" accept="image/*" multiple hidden onChange={e => { aoEscolher([...(e.target.files ?? [])]); e.target.value = '' }} /></label>
}

export function Humor({ valor, mudar }: { valor: number | null; mudar: (v: number | null) => void }) {
  return (
    <div className="humor"><span>Humor (opcional)</span>
      {HUMORES.map(([nome, cor], i) => (
        <button type="button" key={nome} className="h-b" style={{ '--c': cor } as React.CSSProperties} aria-pressed={valor === i + 1} aria-label={nome} title={nome}
          onClick={() => mudar(valor === i + 1 ? null : i + 1)}>{valor === i + 1 && nome}</button>
      ))}
    </div>
  )
}

export function Caderno({ duas, children }: { duas?: boolean; children: React.ReactNode }) {
  return <div className="capa"><div className={`folhas${duas ? '' : ' uma'}`}><span className="fita" />{children}</div></div>
}
