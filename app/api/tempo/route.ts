// Mede, do servidor da Vercel, quanto custa uma ida ao Supabase (sem dados: só o health do Auth). Público e inofensivo.
export const dynamic = 'force-dynamic'
export async function GET() {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`
  const ms: number[] = []
  for (let i = 0; i < 4; i++) {
    const t = performance.now()
    await fetch(url, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! }, cache: 'no-store' }).catch(() => null)
    ms.push(Math.round(performance.now() - t))
  }
  return Response.json({ regiao: process.env.VERCEL_REGION ?? 'local', ms })
}
