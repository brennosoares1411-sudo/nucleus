'use client'
// De onde o áudio toca: do Drive, pela nossa rota, ou do próprio aparelho enquanto ainda não subiu.
import { useEffect, useState } from 'react'
import { armazem, audioLocal, rodarFila } from './fila'

export type ComAudio = { id: string; drive_id: string | null }
export function useFonte(x: ComAudio | null | undefined) {
  const [f, setF] = useState<{ id: string; src: string | null } | null>(null)
  const id = x?.id, drive = x?.drive_id
  useEffect(() => {
    if (!id) return setF(null)
    if (drive) return setF({ id, src: `/api/estudio/audio/${id}` })
    let url: string | null = null, vivo = true
    void audioLocal(id).then(b => { if (!vivo) return; if (b) url = URL.createObjectURL(b); setF({ id, src: url }) })
    return () => { vivo = false; if (url) URL.revokeObjectURL(url) }
  }, [id, drive])
  return f?.id === id ? f?.src : undefined // undefined: procurando; null: o áudio está em outro aparelho
}

/** O áudio já tem linha no banco? Tenta subir a fila antes de responder. */
export async function noBanco(id: string) {
  const acha = async () => (await armazem.listar().catch(() => [])).find(i => i.id === id)
  const antes = await acha()
  if (!antes || antes.etapa !== 'registrar') return true
  await rodarFila()
  const depois = await acha()
  return !depois || depois.etapa !== 'registrar'
}
