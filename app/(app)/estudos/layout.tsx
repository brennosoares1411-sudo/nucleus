import { lerPonte } from './dados'
import { Moldura } from './comum'

/** Só o endereço da ponte: o alto das telas mostra se ela está ligada. */
export default async function LayoutEstudos({ children }: { children: React.ReactNode }) {
  return <Moldura ponte={(await lerPonte()).ponte}>{children}</Moldura>
}
