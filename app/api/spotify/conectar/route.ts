import { NextResponse, type NextRequest } from 'next/server'
import { temSpotify, urlSpotify } from '@/lib/spotify'

// Começa a conexão com o Spotify (só leitura da biblioteca). O endereço de volta precisa estar cadastrado no painel do Spotify.
export async function GET(req: NextRequest) {
  if (!temSpotify()) return NextResponse.redirect(new URL('/musica?spotify=sem-chave', req.url))
  const state = crypto.randomUUID()
  const res = NextResponse.redirect(urlSpotify(`${req.nextUrl.origin}/api/spotify/callback`, state))
  res.cookies.set('spotify_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  return res
}
