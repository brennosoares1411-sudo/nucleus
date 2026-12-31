import type { Metadata } from 'next'
import { lerTreinos } from '../dados'
import { TelaTreinar } from './tela'

export const metadata: Metadata = { title: 'Treinar' }

export default async function PaginaTreinar() {
  return <TelaTreinar t={await lerTreinos()} />
}
