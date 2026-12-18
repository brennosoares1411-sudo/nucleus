// Estúdio · envio do áudio de uma fita ao Drive do usuário.
// POST abre a sessão "resumable" (o aparelho manda os pedaços direto ao Google);
// PUT é o plano B: o pedaço passa por aqui (até 3 MiB, abaixo do limite de 4,5 MB da Vercel);
// PATCH pergunta ao Drive quanto da sessão já chegou.
import { NextResponse, type NextRequest } from 'next/server'
import { usuario, uuidOuNull } from '@/lib/mundo-banco'
import { abrirEnvio, pedacoAoDrive, perguntarEnvio } from '@/lib/drive'
import { acessoGoogle, pastaDoUsuario } from '@/lib/estudio-drive'
import { MAX_BYTES, mimeLimpo, nomeNoDrive, PEDACO } from '@/lib/estudio-audio'

export const maxDuration = 60

type Fita = { id: string; titulo: string; tipo: string; mime: string | null; tamanho: number | null; drive_id: string | null; envio: string | null }
const erro = (msg: string, status = 400) => NextResponse.json({ erro: msg }, { status })

async function fitaDe(id: unknown) {
  const { supabase, userId } = await usuario()
  const fid = uuidOuNull(id)
  if (!fid) throw new Error('Fita não encontrada.')
  const r = await supabase.from('estudio_fitas').select('id, titulo, tipo, mime, tamanho, drive_id, envio').eq('id', fid).maybeSingle()
  if (r.error || !r.data) throw new Error('Fita não encontrada.')
  return { supabase, userId, fita: r.data as Fita }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, userId, fita } = await fitaDe((await req.json()).id)
    if (fita.tipo !== 'audio' || !fita.tamanho || fita.tamanho > MAX_BYTES) return erro('Essa fita não tem áudio para enviar.')
    if (fita.drive_id) return NextResponse.json({ pronta: true })
    const acesso = await acessoGoogle(userId)
    const pasta = await pastaDoUsuario(supabase, userId, acesso)
    const mime = mimeLimpo(fita.mime ?? '')
    const sessao = await abrirEnvio(acesso, { pasta, nome: nomeNoDrive(fita.id, fita.titulo, mime), mime, tamanho: fita.tamanho, fita: fita.id, origem: req.nextUrl.origin })
    const u = await supabase.from('estudio_fitas').update({ envio: sessao }).eq('id', fita.id)
    if (u.error) throw new Error(u.error.message)
    return NextResponse.json({ sessao })
  } catch (e) { return erro((e as Error).message, 500) }
}

export async function PUT(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams
    const { fita } = await fitaDe(q.get('id'))
    const ini = Number(q.get('ini')), fim = Number(q.get('fim'))
    const total = fita.tamanho ?? 0
    if (!fita.envio) return NextResponse.json({ estado: 'vencida', recebido: 0 })
    if (!Number.isInteger(ini) || !Number.isInteger(fim) || ini < 0 || fim < ini || fim >= total || fim - ini + 1 > PEDACO) return erro('Pedaço inválido.')
    const corpo = await req.arrayBuffer()
    if (corpo.byteLength !== fim - ini + 1) return erro('O pedaço chegou incompleto.')
    return NextResponse.json(await pedacoAoDrive(fita.envio, ini, fim, total, corpo))
  } catch (e) { return erro((e as Error).message, 502) }
}

export async function PATCH(req: NextRequest) {
  try {
    const { fita } = await fitaDe((await req.json()).id)
    if (!fita.envio || !fita.tamanho) return NextResponse.json({ estado: 'vencida', recebido: 0 })
    return NextResponse.json(await perguntarEnvio(fita.envio, fita.tamanho))
  } catch (e) { return erro((e as Error).message, 502) }
}
