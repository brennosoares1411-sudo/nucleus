// Currículo · um certificado do Drive, para o aparelho ler o texto. Só entrega arquivo que está na sua lista.
import type { NextRequest } from 'next/server'
import { usuario, uuidOuNull } from '@/lib/mundo-banco'
import { baixarDoDrive } from '@/lib/drive'
import { acessoLeitura } from '@/lib/curriculo-servidor'

export const maxDuration = 30

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { supabase, userId } = await usuario()
    const id = uuidOuNull((await params).id)
    if (!id) return new Response(null, { status: 404 })
    const { data } = await supabase.from('curriculo_certificados').select('drive_id, mime').eq('id', id).maybeSingle()
    if (data?.mime !== 'application/pdf') return new Response(null, { status: 404 })
    const r = await baixarDoDrive(await acessoLeitura(userId), data.drive_id)
    if (!r.ok || !r.body) return new Response('O Drive não entregou o arquivo.', { status: r.status === 404 ? 404 : 502 })
    return new Response(r.body, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch (e) { return new Response((e as Error).message, { status: 500 }) }
}
