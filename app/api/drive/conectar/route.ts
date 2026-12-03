import { NextResponse, type NextRequest } from 'next/server'
import { urlAutorizacao } from '@/lib/drive'

export async function GET(req: NextRequest) {
  const state = crypto.randomUUID()
  const res = NextResponse.redirect(urlAutorizacao(`${req.nextUrl.origin}/api/drive/callback`, state))
  res.cookies.set('drive_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  return res
}
