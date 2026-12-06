'use server'
// Busca global (Ctrl K): registros dos módulos prontos. Pelo cliente do usuário (RLS).
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { mesFinanceiro } from '@/lib/financas'
import { trecho } from '@/lib/diario'
import type { Tarefa } from '@/lib/agenda'

export type Achado =
  | { tipo: 'tarefa'; tarefa: Tarefa }
  | { tipo: 'evento'; titulo: string; data: string }
  | { tipo: 'transacao'; descricao: string; valor: number; data: string; mes: string }
  | { tipo: 'receita'; id: string; nome: string; colecao: string | null }
  | { tipo: 'pendencia'; id: string; nome: string; status: string }
  | { tipo: 'peca'; id: string; nome: string; cor: string | null }
  | { tipo: 'look'; id: string; nome: string; ocasiao: string | null }
  | { tipo: 'diario'; data: string; trecho: string }
  | { tipo: 'mundo'; modulo: 'pessoas' | 'lugares' | 'wishlist'; id: string; nome: string; detalhe: string | null }
  | { tipo: 'nota'; id: string; nome: string; artigo: boolean }
  | { tipo: 'cultura'; modulo: 'filmes' | 'musica' | 'livros' | 'documentos'; id: string; nome: string; detalhe: string | null }

export async function buscarRegistros(termo: string): Promise<Achado[]> {
  const t = termo.trim().slice(0, 60).replace(/[%_\,()]/g, ' ')
  if (t.length < 2) return []
  const supabase = await supabaseServidor()
  const [{ data: tarefas }, { data: eventos }, { data: transacoes }, { data: pref }, { data: receitas }, { data: pendencias }, { data: pecas }, { data: looks }, { data: registros }, { data: notas }, { data: artigos }] = await Promise.all([
    supabase.from('tarefas').select('*').ilike('titulo', `%${t}%`).order('concluida_em', { nullsFirst: true }).order('data', { ascending: false }).limit(5),
    supabase.from('eventos').select('titulo, inicio, dia_inicio').ilike('titulo', `%${t}%`).order('inicio', { ascending: false, nullsFirst: false }).limit(5),
    supabase.from('transacoes').select('descricao, valor, data').ilike('descricao', `%${t}%`).order('data', { ascending: false }).limit(5),
    supabase.from('preferencias').select('salarios').maybeSingle(),
    supabase.from('receitas').select('id, nome, colecao').ilike('nome', `%${t}%`).order('nome').limit(5),
    supabase.from('pendencias').select('id, nome, status').ilike('nome', `%${t}%`).order('criado_em', { ascending: false }).limit(5),
    supabase.from('pecas').select('id, nome, cor_nome').eq('rascunho', false).is('saiu_em', null).or(`nome.ilike.%${t}%,cor_nome.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('looks').select('id, nome, ocasiao').ilike('nome', `%${t}%`).order('nome').limit(5),
    supabase.from('registros').select('data, texto').ilike('texto', `%${t}%`).order('data', { ascending: false }).limit(5),
    supabase.from('notas').select('id, titulo').or(`titulo.ilike.%${t}%,texto.ilike.%${t}%`).order('editada_em', { ascending: false }).limit(5),
    supabase.from('artigos').select('id, titulo').or(`titulo.ilike.%${t}%,texto.ilike.%${t}%`).order('editada_em', { ascending: false }).limit(5),
  ])
  const [{ data: gente }, { data: lugares }, { data: desejos }] = await Promise.all([
    supabase.from('pessoas').select('id, nome, grupo').or(`nome.ilike.%${t}%,apelido.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('lugares').select('id, nome, bairro').or(`nome.ilike.%${t}%,bairro.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('desejos').select('id, nome, categoria').ilike('nome', `%${t}%`).order('nome').limit(5),
  ])
  const [{ data: titulos }, { data: albuns }, { data: livros }, { data: docs }, { data: exs }] = await Promise.all([
    supabase.from('titulos').select('id, titulo, tipo, ano').ilike('titulo', `%${t}%`).order('titulo').limit(5),
    supabase.from('albuns').select('id, titulo, artista').or(`titulo.ilike.%${t}%,artista.ilike.%${t}%`).order('titulo').limit(5),
    supabase.from('livros').select('id, titulo, autor').or(`titulo.ilike.%${t}%,autor.ilike.%${t}%`).order('titulo').limit(5),
    supabase.from('documentos').select('id, nome, categoria').ilike('nome', `%${t}%`).order('nome').limit(5), // só o nome: número e notas não entram na busca
    supabase.from('hevy_exercicios').select('template_id, nome').ilike('nome', `%${t}%`).order('nome').limit(3),
  ])
  const salarios = (pref?.salarios ?? {}) as Record<string, string>
  return [
    ...(titulos ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'filmes' as const, id: x.id, nome: x.titulo, detalhe: `${x.tipo === 'serie' ? 'Série' : 'Filme'}${x.ano ? ` · ${x.ano}` : ''}` })),
    ...(albuns ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'musica' as const, id: x.id, nome: x.titulo, detalhe: x.artista })),
    ...(livros ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'livros' as const, id: x.id, nome: x.titulo, detalhe: x.autor })),
    ...(docs ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'documentos' as const, id: x.id, nome: x.nome, detalhe: x.categoria })),
    ...(exs ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'documentos' as const, id: `ex:${x.nome}`, nome: x.nome, detalhe: 'Exercício' })),
    ...(gente ?? []).map(p => ({ tipo: 'mundo' as const, modulo: 'pessoas' as const, id: p.id, nome: p.nome, detalhe: p.grupo })),
    ...(lugares ?? []).map(l => ({ tipo: 'mundo' as const, modulo: 'lugares' as const, id: l.id, nome: l.nome, detalhe: l.bairro })),
    ...(desejos ?? []).map(d => ({ tipo: 'mundo' as const, modulo: 'wishlist' as const, id: d.id, nome: d.nome, detalhe: d.categoria })),
    ...(tarefas ?? []).map(x => ({ tipo: 'tarefa' as const, tarefa: x as Tarefa })),
    ...(eventos ?? []).map(e => ({ tipo: 'evento' as const, titulo: e.titulo, data: e.inicio ? hojeSP(new Date(e.inicio)).data : e.dia_inicio })),
    ...(receitas ?? []).map(r => ({ tipo: 'receita' as const, id: r.id, nome: r.nome, colecao: r.colecao })),
    ...(pendencias ?? []).map(p => ({ tipo: 'pendencia' as const, id: p.id, nome: p.nome, status: p.status })),
    ...(pecas ?? []).map(p => ({ tipo: 'peca' as const, id: p.id, nome: p.nome, cor: p.cor_nome })),
    ...(looks ?? []).map(l => ({ tipo: 'look' as const, id: l.id, nome: l.nome, ocasiao: l.ocasiao })),
    ...(registros ?? []).map(r => ({ tipo: 'diario' as const, data: r.data, trecho: trecho(r.texto, t, 30) ?? r.texto.slice(0, 60) })),
    ...(notas ?? []).map(n => ({ tipo: 'nota' as const, id: n.id, nome: n.titulo || 'Sem título', artigo: false })),
    ...(artigos ?? []).map(a => ({ tipo: 'nota' as const, id: a.id, nome: a.titulo || 'Sem título', artigo: true })),
    ...(transacoes ?? []).map(x => ({ tipo: 'transacao' as const, descricao: x.descricao, valor: Number(x.valor), data: x.data, mes: mesFinanceiro(x.data, salarios) })),
  ]
}
