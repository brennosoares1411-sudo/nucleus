// Manifesto próprio da página dela: instalada no iPhone, abre direto na troca (e não no login do Nucleus).
import { amigoDoToken } from '@/lib/trocas-servidor'

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!await amigoDoToken(token)) return new Response('Não encontrado', { status: 404 })
  return Response.json({
    name: 'Trocas de música', short_name: 'Trocas', lang: 'pt-BR', id: `/r/${token}`,
    start_url: `/r/${token}`, scope: `/r/${token}`, display: 'standalone',
    background_color: '#000000', theme_color: '#000000',
    icons: [{ src: '/icon/192', sizes: '192x192', type: 'image/png' }, { src: '/icon/512', sizes: '512x512', type: 'image/png' }],
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' } })
}
