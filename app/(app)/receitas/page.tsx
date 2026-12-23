import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { HORARIOS, maisDias, type PrefCasa } from '@/lib/casa'
import { carregarPeriodo } from '@/lib/agenda'
import { climaDeHoje } from '@/lib/clima'
import { TelaReceitas, type DadosReceitas } from './tela'

// Ler receita de vídeo (YouTube) pelo Gemini pode levar quase um minuto.
export const maxDuration = 60

const segunda = (d: string) => maisDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7))

// Receitas (caderno em livro aberto) e Semana (lousa). As abas trocam no navegador.
export default async function Receitas({ searchParams }: { searchParams: Promise<{ aba?: string; r?: string; s?: string; dapra?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: hoje, minuto: agora } = hojeSP()
  const inicio = segunda(/^\d{4}-\d{2}-\d{2}$/.test(q.s ?? '') ? q.s! : hoje)
  // Refeições: a semana na tela e os próximos 21 dias (onde as sobras de um lote podem cair).
  const de = inicio < hoje ? inicio : hoje, ate = [maisDias(inicio, 6), maisDias(hoje, 21)].sort()[1]
  const [receitas, estoque, refeicoes, preparos, pref] = await Promise.all([
    supabase.from('receitas').select('id, nome, tempo, porcoes, dificuldade, nota, observacoes, colecao, favorita, testar, ingredientes, passos, fonte_url, origem, rascunho, cor, atualizado_em, tem_foto, original_id').order('nome'),
    supabase.from('estoque').select('id, nome, quantidade, unidade, validade, estado').eq('tipo', 'comida').order('nome'),
    supabase.from('refeicoes').select('id, data, tipo, nome_extra, hora_extra, espaco, receita_id, texto, comeu, preparo_id').gte('data', de).lte('data', ate).order('hora_extra').order('criado_em'),
    supabase.from('preparos').select('receita_id, data').order('data', { ascending: false }).limit(1000),
    supabase.from('preferencias').select('casa').maybeSingle(),
  ])
  // Para as 3 cartas: o tempo livre até o próximo compromisso de hoje (ou até as 22h) e o clima.
  const [periodo, clima] = await Promise.all([carregarPeriodo(supabase, hoje, hoje).catch(() => null), climaDeHoje()])
  const marcados = (periodo?.itens ?? []).filter(i => (i.tipo === 'evento' || i.tipo === 'treino') && i.data === hoje && i.ini != null && (i.fim ?? i.ini) > agora).sort((a, b) => a.ini! - b.ini!)
  const prox = marcados[0], hm = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
  const livre = prox ? { min: Math.max(0, prox.ini! - agora), antes: `${prox.titulo} às ${hm(prox.ini!)}` } : agora < 1320 ? { min: 1320 - agora, antes: null } : null
  const dados: DadosReceitas = {
    hoje, inicio, abaInicial: q.aba === 'semana' ? 'semana' : 'caderno', abrir: q.r ?? null, daPra: q.dapra === '1',
    receitas: receitas.data ?? [],
    estoque: (estoque.data ?? []).map(e => ({ ...e, quantidade: Number(e.quantidade) })),
    refeicoes: (refeicoes.data ?? []).map(r => ({ ...r, hora_extra: r.hora_extra?.slice(0, 5) ?? null })),
    preparos: preparos.data ?? [],
    livre, clima: clima && { max: clima.max, min: clima.min, chuva: clima.chuva },
    horarios: { ...HORARIOS, ...((pref.data?.casa ?? {}) as PrefCasa).horarios },
  }
  return <TelaReceitas key={`${q.r ?? ''}${inicio}`} {...dados} />
}
