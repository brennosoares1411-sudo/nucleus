// Estúdio · o áudio de uma fita, vindo do Drive por trechos (Range): o player pula para o meio sem baixar tudo.
// Cada resposta tem no máximo 3 MiB; o player pede o trecho seguinte sozinho.
import type { NextRequest } from 'next/server'
import { usuario, uuidOuNull } from '@/lib/mundo-banco'
import { trechoDoDrive } from '@/lib/drive'
import { acessoGoogle } from '@/lib/estudio-drive'
import { conteudoRange, lerRange, MAX_TRECHO, mimeLimpo } from '@/lib/estudio-audio'

export const maxDuration = 30

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { supabase, userId } = await usuario()
    const id = uuidOuNull((await params).id)
    if (!id) return new Response(null, { status: 404 })
    const { data } = await supabase.from('estudio_fitas').select('drive_id, mime, tamanho').eq('id', id).maybeSingle()
    if (!data?.drive_id || !data.tamanho) return new Response('A fita ainda não chegou ao Drive.', { status: 404 })
    const total = Number(data.tamanho), tipo = mimeLimpo(data.mime ?? '')
    const pedido = lerRange(req.headers.get('range'), total)
    if (pedido === 'invalido') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } })
    const t = pedido ?? { ini: 0, fim: Math.min(total, MAX_TRECHO) - 1 }
    const r = await trechoDoDrive(await acessoGoogle(userId), data.drive_id, t.ini, t.fim)
    if (!r.ok || !r.body) return new Response('O Drive não entregou o áudio.', { status: r.status === 404 ? 404 : 502 })
    const inteiro = !pedido && t.fim === total - 1
    return new Response(r.body, {
      status: inteiro ? 200 : 206,
      headers: {
        'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Content-Length': String(t.fim - t.ini + 1),
        ...(!inteiro && { 'Content-Range': conteudoRange(t, total) }),
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } catch (e) { return new Response((e as Error).message, { status: 500 }) }
}
