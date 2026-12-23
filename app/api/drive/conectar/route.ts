import { NextResponse, type NextRequest } from 'next/server'
import { ESCOPO_DRIVE, ESCOPO_DRIVE_LER, ESCOPO_GMAIL, ESCOPO_GMAIL_MARCAR, ESCOPOS_AGENDA, urlAutorizacao } from '@/lib/google'

// Autoriza o Google. ?para=agenda pede também a Agenda ?para=gmail a leitura do Gmail e ?para=curriculo a leitura do Drive; o Drive vai sempre junto (um só token para os dois).
export async function GET(req: NextRequest) {
  const pedido = req.nextUrl.searchParams.get('para')
  const para = pedido === 'agenda' || pedido === 'gmail' || pedido === 'curriculo' ? pedido : 'drive'
  const state = crypto.randomUUID()
  const escopos = para === 'agenda' ? [ESCOPO_DRIVE, ...ESCOPOS_AGENDA] : para === 'gmail' ? [ESCOPO_DRIVE, ESCOPO_GMAIL, ESCOPO_GMAIL_MARCAR] : para === 'curriculo' ? [ESCOPO_DRIVE, ESCOPO_DRIVE_LER] : [ESCOPO_DRIVE]
  const res = NextResponse.redirect(urlAutorizacao(`${req.nextUrl.origin}/api/drive/callback`, state, escopos))
  res.cookies.set('drive_state', `${state}:${para}`, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  return res
}
