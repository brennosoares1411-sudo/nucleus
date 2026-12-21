import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { lerTudo } from '@/lib/mundo-banco'
import { menorPreco } from '@/lib/mundo'
import { textosSoltos } from './acoes'
import { TelaPessoas, type Desejo, type Pessoa, type Presente } from './tela'
import type { Grupo } from '@/lib/familia'
import { juntarCategorias, visualDe, type Categoria } from '../lugares/categorias'
import type { EncontroGrupo } from './extras'
import type { AmigoSecreto, Orcamento, Participante } from './presentes'

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ p?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [pessoas, encontros, visitas, presentes, gruposP, lugares, desejos, grupos, soltos, orcamentos, amigos, participantes, categorias] = await Promise.all([
    lerTudo((de, ate) => supabase.from('pessoas').select('*').order('nome').order('id').range(de, ate)),
    supabase.from('encontros').select('pessoa_id, data').lte('data', hoje),
    supabase.from('visitas').select('pessoas, data, lugar_id').lte('data', hoje),
    supabase.from('presentes').select('*').order('criado_em'), // '*': os campos novos vêm com a migração 0026
    supabase.from('grupos_pessoas').select('id, nome, cor, lembrar_dias, discreto, ordem').order('ordem').order('nome'),
    supabase.from('lugares').select('*').order('nome'), // '*': pessoa_id existe só depois da migração 0023
    supabase.from('desejos').select('id, nome, lojas(preco)').order('nome'),
    supabase.from('encontros_grupo').select('id, grupo_id, nome, data, local, confirmados').order('data'),
    textosSoltos(),
    supabase.from('presente_orcamentos').select('ano, ocasiao, valor'),
    supabase.from('amigos_secretos').select('id, nome, data, valor, sorteado_em').order('criado_em', { ascending: false }),
    // Sem tirou_id: o app não lê quem tirou quem (nem tem permissão para isso).
    supabase.from('amigo_participantes').select('id, sorteio_id, nome, pessoa_id, token, visto_em'),
    supabase.from('lugar_categorias').select('nome, icone, cor'),
  ])
  const lugs = (lugares.data ?? []) as { id: string; nome: string; tipo: string; bairro: string | null; pessoa_id?: string | null }[]
  const cats = juntarCategorias((categorias.data ?? []) as Categoria[], lugs.map(l => l.tipo))
  // "Visto" = o encontro anotado ou a visita a um lugar em que a pessoa estava, o que for mais recente.
  const visto = new Map<string, string>()
  const marcar = (id: string, data: string) => { if (data > (visto.get(id) ?? '')) visto.set(id, data) }
  for (const e of encontros.data ?? []) marcar(e.pessoa_id, e.data)
  for (const v of visitas.data ?? []) for (const id of v.pessoas) marcar(id, v.data)
  return <TelaPessoas key={`${q.p ?? ''}${q.novo ?? ''}`} hoje={hoje} abrir={q.p ?? null} novo={Boolean(q.novo)} abaInicial={q.aba === 'aniversarios' ? 'aniversarios' : q.aba === 'grupos' ? 'grupos' : q.aba === 'presentes' ? 'presentes' : 'mural'}
    pessoas={(pessoas as Omit<Pessoa, 'visto'>[]).map(p => ({ ...p, visto: visto.get(p.id) ?? null }))}
    presentes={(presentes.data ?? []) as Presente[]} desejos={((desejos.data ?? []) as { id: string; nome: string; lojas: { preco: number | null }[] }[]).map((d): Desejo => ({ id: d.id, nome: d.nome, preco: menorPreco(d.lojas) }))} encontrosGrupo={(grupos.data ?? []) as EncontroGrupo[]} grupos={(gruposP.data ?? []) as Grupo[]} lugares={lugs.map(l => ({ id: l.id, nome: l.nome, tipo: l.tipo, icone: visualDe(l.tipo, cats).icone, bairro: l.bairro, pessoa_id: l.pessoa_id ?? null }))}
    presentesPronto={!amigos.error} orcamentos={((orcamentos.data ?? []) as Orcamento[]).map(o => ({ ...o, valor: Number(o.valor) }))}
    amigos={((amigos.data ?? []) as Omit<AmigoSecreto, 'participantes'>[]).map(a => ({ ...a, valor: a.valor == null ? null : Number(a.valor), participantes: ((participantes.data ?? []) as Participante[]).filter(x => x.sorteio_id === a.id) }))}
    visitasL={((visitas.data ?? []) as { lugar_id: string; pessoas: string[] }[]).map(v => ({ lugar_id: v.lugar_id, pessoas: v.pessoas }))} soltos={soltos} />
}
