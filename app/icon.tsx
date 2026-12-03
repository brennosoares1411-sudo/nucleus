import { ImageResponse } from 'next/og'
import { Marca } from '@/lib/marca'

export const contentType = 'image/png'
export function generateImageMetadata() {
  return [192, 512].map(n => ({ id: String(n), size: { width: n, height: n }, contentType }))
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const n = Number(await id)
  return new ImageResponse(<Marca tamanho={n} />, { width: n, height: n })
}
