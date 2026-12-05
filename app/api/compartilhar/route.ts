import { createHash } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'
import { hojeSP, interpretar } from '@/lib/linguagem'
import { criarEvento } from '@/lib/agenda-google'

// Atalho do iOS (menu Compartilhar): o Atalho pergunta "Tarefa ou Evento?" (e "Quando?") e manda aqui:
//   POST { destino: 'tarefa' | 'evento', url, quando? }  com  Authorization: Bearer <chave criada em Ajustes>
// Responde texto curto, que o Atalho mostra na tela.
const texto = (t: string, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

async function tituloDaPagina(url: string) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'Mozilla/5.0 Nucleus' } })
    const html = (await r.text()).slice(0, 200_000)
    const m = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) ?? html.match(/<title[^>]*>([^<]+)/i)
    return m?.[1].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim().slice(0, 200) || null
  } catch { return null }
}

export async function POST(req: Request) {
  const chave = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (chave.length < 20) return texto('Chave ausente. Gere a chave em Ajustes no Nucleus.', 401)
  const admin = supabaseAdmin()
  const hash = createHash('sha256').update(chave).digest('hex')
  const { data: integ } = await admin.from('integracoes').select('user_id').eq('atalho_chave_hash', hash).maybeSingle()
  if (!integ) return texto('Chave inválida. Gere uma nova em Ajustes no Nucleus.', 401)

  const corpo = await req.json().catch(() => ({})) as { destino?: string; url?: string; quando?: string; titulo?: string }
  const url = (corpo.url ?? '').trim()
  if (!/^https?:\/\//i.test(url)) return texto('Não recebi um link.', 400)
  const nl = interpretar(corpo.quando ?? '')
  const titulo = (corpo.titulo?.trim() || await tituloDaPagina(url) || new URL(url).hostname).slice(0, 200)

  if (corpo.destino === 'evento') {
    const { data: principal } = await admin.from('agendas').select('google_id').eq('user_id', integ.user_id).eq('principal', true).maybeSingle()
    if (!principal) return texto('Conecte o Google Agenda no Nucleus para criar eventos.', 400)
    const data = nl.data ?? hojeSP().data
    try {
      await criarEvento(integ.user_id, principal.google_id, { titulo, data, hora: nl.hora, duracaoMin: 60, descricao: url })
    } catch (e) { return texto(`O Google recusou: ${(e as Error).message}`, 502) }
    return texto(`Evento criado: ${titulo} (${data.split('-').reverse().join('/')}${nl.hora != null ? ` ${String(Math.floor(nl.hora / 60)).padStart(2, '0')}:${String(nl.hora % 60).padStart(2, '0')}` : ', dia inteiro'})`)
  }
  const { error } = await admin.from('tarefas').insert({
    user_id: integ.user_id, titulo, anexo_url: url, data: nl.data,
    hora: nl.hora != null ? `${String(Math.floor(nl.hora / 60)).padStart(2, '0')}:${String(nl.hora % 60).padStart(2, '0')}` : null,
  })
  if (error) return texto(`Não salvou: ${error.message}`, 500)
  return texto(`Tarefa criada: ${titulo}`)
}
