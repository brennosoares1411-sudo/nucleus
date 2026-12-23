// Guarda-roupa no banco: carrega peças, looks e usos; monta a sugestão do dia (página, Início e aviso das 7h).
// Funciona com o cliente do usuário (RLS) e com o admin (cron): toda consulta filtra por user_id.
import type { SupabaseClient } from '@supabase/supabase-js'
import { OFFSET } from '@/lib/agenda'
import { somarDias } from '@/lib/linguagem'
import { climaDeHoje } from '@/lib/clima'
import { ocasiaoDaAgenda, porques, sugerir, type Clima, type Peca, type Uso } from '@/lib/guarda-roupa'

export type PecaLinha = Peca & { suja: boolean; preco?: number | null; cor: string | null; cor_nome: string | null; tamanho: string | null; compartimento: string | null; foto: string; rascunho: boolean }
export type ItemLook = { p: string; x: number; y: number; s: number; r: number }
export type Look = { id: string; nome: string; ocasiao: string | null; favorito: boolean; itens: ItemLook[] }
export type Usado = Uso & { id: string; look_id: string | null; lugar: string | null; ocasiao: string | null }

/** Endereço da foto (rota com cache longo; o nome do arquivo muda quando a foto muda). */
export const fotoUrl = (p: { id: string; foto: string }) => `/api/guarda-roupa/foto/${p.id}?v=${p.foto.split('/').pop()}`

export async function carregarGuardaRoupa(supabase: SupabaseClient, userId: string) {
  const [pecas, looks, usados, sujas] = await Promise.all([
    supabase.from('pecas').select('id, nome, tipo, categoria, cor, cor_nome, estacoes, ocasioes, tamanho, material, compra, compartimento, foto, favorita, rascunho, destino, destino_em, saiu_em, criado_em, preco')
      .eq('user_id', userId).order('criado_em'),
    supabase.from('looks').select('id, nome, ocasiao, favorito, itens').eq('user_id', userId).order('atualizado_em', { ascending: false }),
    supabase.from('looks_usados').select('id, data, look_id, pecas, lugar, ocasiao').eq('user_id', userId).order('data', { ascending: false }).limit(3000),
    // À parte: sem a migração 0057 só esta consulta falha, e o armário (e o Início) continuam abrindo.
    supabase.from('pecas').select('id').eq('user_id', userId).eq('suja', true),
  ])
  const suja = new Set((sujas.data ?? []).map(x => x.id as string))
  return { pecas: (pecas.data ?? []).map(p => ({ ...p, suja: suja.has(p.id) })) as PecaLinha[], looks: (looks.data ?? []) as Look[], usados: (usados.data ?? []) as Usado[] }
}

/** Compromissos de hoje (título e local) para adivinhar a ocasião. */
async function textosDoDia(supabase: SupabaseClient, userId: string, hoje: string) {
  const ini = `${hoje}T00:00:00${OFFSET}`, fim = `${somarDias(hoje, 1)}T00:00:00${OFFSET}`
  const [{ data: ev }, { data: tf }] = await Promise.all([
    supabase.from('eventos').select('titulo, local, inicio, minha_resposta').eq('user_id', userId).or(`and(inicio.lt.${fim},fim.gt.${ini}),and(dia_inicio.lte.${hoje},dia_fim.gt.${hoje})`),
    supabase.from('tarefas').select('titulo').eq('user_id', userId).eq('data', hoje).is('concluida_em', null),
  ])
  return [...(ev ?? []).filter(e => e.minha_resposta !== 'declined').sort((a, b) => String(a.inicio).localeCompare(String(b.inicio))).map(e => [e.titulo, e.local].filter(Boolean).join(' · ')),
    ...(tf ?? []).map(t => t.titulo)]
}

const SEM_CLIMA: Clima = { min: 18, max: 26, chuva: 0, chuvaHora: null, codigo: 2 }

/** Sugestão do dia, igual na página, no Início e no aviso. Se já registrou o look de hoje, ele vem em usadoHoje. */
export async function sugestaoDoDia(supabase: SupabaseClient, userId: string, hoje: string, dados?: Awaited<ReturnType<typeof carregarGuardaRoupa>>) {
  const [d, clima, textos] = await Promise.all([dados ?? carregarGuardaRoupa(supabase, userId), climaDeHoje(), textosDoDia(supabase, userId, hoje)])
  const ocasiao = ocasiaoDaAgenda(textos)
  const motivo = ocasiao === 'Casual' ? null : textos.find(t => ocasiaoDaAgenda([t]) === ocasiao)?.split(' · ')[0] ?? null
  const pecas = d.pecas.filter(p => !p.rascunho)
  const c = clima ?? SEM_CLIMA
  const s = sugerir({ pecas, usos: d.usados, clima: c, ocasiao, hoje })
  return { ...d, clima, ocasiao, motivo, textos, sugestao: s, porques: clima ? porques(s, { clima: c, ocasiao, motivoOcasiao: motivo, usos: d.usados, hoje }) : [], usadoHoje: d.usados.find(u => u.data === hoje) ?? null }
}
