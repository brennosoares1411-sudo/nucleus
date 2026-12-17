import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServidor } from '@/lib/supabase/server'

// Onde parou numa aula. Fora das server actions para: (1) ler sempre do banco, sem o cache de páginas do aparelho;
// (2) gravar com fetch keepalive, que termina mesmo quando a aba é fechada.
const UUID = /^[0-9a-f-]{36}$/i

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('aula') ?? ''
  if (!UUID.test(id)) return NextResponse.json({ erro: 'aula' }, { status: 400 })
  const { data, error } = await (await supabaseServidor()).from('estudos_aulas').select('posicao, fonte_id').eq('id', id).maybeSingle()
  if (error || !data) return NextResponse.json({ erro: error?.message ?? 'não achei' }, { status: 404 })
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const d = await req.json().catch(() => null) as { aula?: string; segundos?: number; fonte_id?: string | null } | null
  if (!d?.aula || !UUID.test(d.aula)) return NextResponse.json({ erro: 'aula' }, { status: 400 })
  const posicao = Math.max(0, Math.min(86400 * 2, Math.round(Number(d.segundos)) || 0))
  const { error } = await (await supabaseServidor()).from('estudos_aulas')
    .update({ posicao, ...(d.fonte_id && UUID.test(d.fonte_id) ? { fonte_id: d.fonte_id } : {}) }).eq('id', d.aula)
  return NextResponse.json(error ? { erro: error.message } : {}, { status: error ? 500 : 200 })
}
