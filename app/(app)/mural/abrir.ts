'use server'
import { lerMural, type DadosMural } from './dados'

export async function abrirMural(chave: string): Promise<DadosMural> {
  if (!/^[mj]:[0-9a-f-]{36}$/i.test(chave)) throw new Error('Mural desconhecido.')
  return lerMural(chave)
}
