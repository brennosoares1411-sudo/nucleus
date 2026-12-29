import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { HORARIOS, maisDias, type PrefCasa } from '@/lib/casa'
import { carregarPeriodo } from '@/lib/agenda'
import { climaDeHoje } from '@/lib/clima'
import type { Refeicao } from '@/lib/cardapio'
import { TelaReceitas, type DadosReceitas } from './tela'

// Ler receita de vídeo (YouTube) pelo Gemini pode levar quase um minuto.
export const maxDuration = 60

const segunda = (d: string) => maisDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7))

// Cardápio, Mês e Receitas. As abas e a receita aberta moram no endereço e trocam no navegador; semana (s) e mês (m) buscam no banco.
export default async function Receitas({ searchParams }: { searchParams: Promise<{ s?: string; m?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: hoje, minuto: agora } = hojeSP()
  const inicio = segunda(/^\d{4}-\d{2}-\d{2}$/.test(q.s ?? '') ? q.s! : hoje)
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.m ?? '') ? q.m! : hoje.slice(0, 7), grade = segunda(`${mes}-01`)
  // Refeições em volta de hoje (marmitas, sobras de lote), a semana na tela com a anterior (para repetir) e as seis semanas do mês.
  const janela = (a: string, b: string) => `and(data.gte.${a},data.lte.${b})`
  const [receitas, estoque, refeicoes, marmitas, mercado, preparos, pref] = await Promise.all([
    supabase.from('receitas').select('id, nome, tempo, porcoes, dificuldade, nota, observacoes, colecao, favorita, testar, ingredientes, passos, fonte_url, origem, rascunho, cor, atualizado_em, tem_foto, original_id').order('nome'),
    supabase.from('estoque').select('id, nome, quantidade, unidade, validade, estado').eq('tipo', 'comida').order('nome'),
    supabase.from('refeicoes').select('*').or([janela(maisDias(hoje, -21), maisDias(hoje, 35)), janela(maisDias(inicio, -7), maisDias(inicio, 6)), janela(grade, maisDias(grade, 41))].join(',')).order('data', { ascending: false }).limit(1000),
    supabase.from('marmitas').select('id, data, itens, n, ajuste, vence').order('criado_em', { ascending: false }).limit(40), // sem a migração 0062, vem vazio
    supabase.from('mercado').select('nome').eq('feito', false),
    supabase.from('preparos').select('receita_id, data').order('data', { ascending: false }).limit(1000),
    supabase.from('preferencias').select('casa').maybeSingle(),
  ])
  // Para o destaque: o tempo livre até o próximo compromisso de hoje (ou até as 22h) e o clima.
  const [periodo, clima] = await Promise.all([carregarPeriodo(supabase, hoje, hoje).catch(() => null), climaDeHoje()])
  const marcados = (periodo?.itens ?? []).filter(i => (i.tipo === 'evento' || i.tipo === 'treino') && i.data === hoje && i.ini != null && (i.fim ?? i.ini) > agora).sort((a, b) => a.ini! - b.ini!)
  const prox = marcados[0], hm = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
  const livre = prox ? { min: Math.max(0, prox.ini! - agora), antes: `${prox.titulo} às ${hm(prox.ini!)}` } : agora < 1320 ? { min: 1320 - agora, antes: null } : null
  const dados: DadosReceitas = {
    hoje, agora, inicio, mes,
    receitas: receitas.data ?? [],
    estoque: (estoque.data ?? []).map(e => ({ ...e, quantidade: Number(e.quantidade) })),
    refeicoes: ((refeicoes.data ?? []) as Refeicao[]).map(r => ({ ...r, hora_extra: r.hora_extra?.slice(0, 5) ?? null })),
    marmitas: marmitas.data ?? [], naLista: (mercado.data ?? []).map(x => x.nome as string), corredores: ((pref.data?.casa ?? {}) as PrefCasa).memoria ?? {},
    preparos: preparos.data ?? [],
    livre, clima: clima && { max: clima.max, min: clima.min, chuva: clima.chuva },
    horarios: { ...HORARIOS, ...((pref.data?.casa ?? {}) as PrefCasa).horarios },
  }
  return <TelaReceitas {...dados} />
}
