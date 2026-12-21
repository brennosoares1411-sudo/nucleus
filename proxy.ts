import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PUBLICAS = ['/entrar', '/r/', '/amigo/', '/privacidade', '/auth/', '/api/cron/', '/api/compartilhar', '/api/gasto', '/api/atalho/', '/api/capa', '/api/guarda-roupa/atalho', '/sw.js', '/manifest.webmanifest', '/icon', '/apple-icon']

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (lista, headers) => {
        lista.forEach(({ name, value }) => req.cookies.set(name, value))
        res = NextResponse.next({ request: req })
        lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
        Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  const caminho = req.nextUrl.pathname
  if (!data?.claims && !PUBLICAS.some(p => caminho.startsWith(p))) {
    return NextResponse.redirect(new URL('/entrar', req.url))
  }
  return res
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|estudio/rimas/|estudio/piano/|basic-pitch/).*)'], // o dicionário de rimas e o piano são públicos e estáticos
}
