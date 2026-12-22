'use client'
// O mural de uma música ou de um projeto, dentro da tela dela: só é lido quando a aba abre.
import { useEffect, useState } from 'react'
import { Mural } from '../mural/canvas'
import type { DadosMural } from '../mural/dados'
import { abrirMural } from '../mural/abrir'

export function MuralDentro({ chave }: { chave: string }) {
  const [d, setD] = useState<DadosMural | string | null>(null), [vez, setVez] = useState(0)
  useEffect(() => { let vivo = true; setD(null); abrirMural(chave).then(x => vivo && setD(x), () => vivo && setD('Não deu para abrir o mural. Confira a conexão.')); return () => { vivo = false } }, [chave, vez])
  if (!d) return <div className="el-cresce" aria-busy><p className="nm-sv" style={{ padding: 24 }}>Abrindo o mural</p></div>
  const falta = typeof d === 'string' ? d : d.pronto
  return falta ? <div className="nm-vazio"><p>{falta}</p>{typeof d === 'string' && <button className="nm-bt" onClick={() => setVez(vez + 1)}>Tentar de novo</button>}</div> : <Mural d={d as DadosMural} />
}
