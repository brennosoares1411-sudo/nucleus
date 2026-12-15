import { SCRIPT_WIDGET } from '@/lib/widget-script'

// Código do widget (igual para todos; nada pessoal). O script colado no Scriptable busca e roda isto.
export function GET() {
  return new Response(SCRIPT_WIDGET, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
}
