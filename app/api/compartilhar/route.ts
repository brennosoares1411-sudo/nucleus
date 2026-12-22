import { supabaseAdmin } from '@/lib/supabase/server'
import { hojeSP, interpretar } from '@/lib/linguagem'
import { criarEvento } from '@/lib/agenda-google'
import { donoDaChave, texto } from '@/lib/atalho'
import { lerReceita } from '@/lib/receitas-ia'

// Ler vídeo do YouTube pelo Gemini pode levar quase um minuto.
export const maxDuration = 60

// Atalho do iOS (menu Compartilhar): o Atalho pergunta "Tarefa, Evento ou Receita?" (e "Quando?") e manda aqui:
//   POST { destino: 'tarefa' | 'evento' | 'receita', url, quando? }  com  Authorization: Bearer <chave criada em Ajustes>
// Responde texto curto, que o Atalho mostra na tela.

async function tituloDaPagina(url: string) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'Mozilla/5.0 Nucleus' } })
    const html = (await r.text()).slice(0, 200_000)
    const m = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) ?? html.match(/<title[^>]*>([^<]+)/i)
    return m?.[1].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim().slice(0, 200) || null
  } catch { return null }
}

export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const admin = supabaseAdmin()
  const integ = { user_id: dono.userId }

  const corpo = await req.json().catch(() => ({})) as { destino?: string; url?: string; quando?: string; titulo?: string }
  const url = (corpo.url ?? '').trim()
  if (!/^https?:\/\//i.test(url)) return texto('Não recebi um link.', 400)
  if (corpo.destino === 'receita') {
    // Entra como rascunho: só vira receita depois que ele revisa no caderno ("Para revisar").
    const r = await lerReceita({ url })
    const rascs = 'rascunhos' in r ? r.rascunhos : [], titulo = rascs.length ? null : corpo.titulo?.trim() || await tituloDaPagina(url)
    const { error } = await admin.from('receitas').insert((rascs.length ? rascs : [null]).map(rasc => ({
      user_id: integ.user_id, rascunho: true, fonte_url: rasc?.fonte_url ?? ('planoB' in r ? r.fonte_url : url),
      nome: rasc?.nome ?? (titulo?.slice(0, 120) || 'Receita para revisar'),
      origem: rasc?.origem ?? (/instagram\.com/.test(url) ? 'instagram' : /youtu/.test(url) ? 'youtube' : 'site'),
      tempo: rasc?.tempo ?? null, porcoes: rasc?.porcoes ?? 2, dificuldade: rasc?.dificuldade ?? null, foto: rasc?.foto ?? null,
      ingredientes: rasc?.ingredientes ?? [], passos: rasc?.passos ?? [],
    })))
    if (error) return texto(`Não salvou: ${error.message}`, 500)
    return texto(rascs.length > 1 ? `${rascs.length} receitas para revisar: ${rascs.map(x => x.nome).join(', ')}` : rascs.length ? `Receita para revisar: ${rascs[0].nome}` : 'Guardei o link. Abra Receitas no Nucleus para colar a legenda ou prints.')
  }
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
