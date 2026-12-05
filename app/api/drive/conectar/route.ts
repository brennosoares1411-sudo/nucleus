import { NextResponse, type NextRequest } from 'next/server'
import { ESCOPO_DRIVE, ESCOPOS_AGENDA, urlAutorizacao } from '@/lib/google'

// Autoriza o Google. ?para=agenda pede também a Agenda; o Drive vai sempre junto (um só token para os dois).
export async function GET(req: NextRequest) {
  const para = req.nextUrl.searchParams.get('para') === 'agenda' ? 'agenda' : 'drive'
  const state = crypto.randomUUID()
  const escopos = para === 'agenda' ? [ESCOPO_DRIVE, ...ESCOPOS_AGENDA] : [ESCOPO_DRIVE]
  const res = NextResponse.redirect(urlAutorizacao(`${req.nextUrl.origin}/api/drive/callback`, state, escopos))
  res.cookies.set('drive_state', `${state}:${para}`, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  return res
}
