import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { lerTudo } from '@/lib/mundo-banco'
import { menorPreco } from '@/lib/mundo'
import { textosSoltos } from './acoes'
import { TelaPessoas, type Desejo, type Ligacao, type Pessoa, type Presente } from './tela'
import type { EncontroGrupo } from './extras'

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ p?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [pessoas, encontros, visitas, presentes, ligacoes, lugares, desejos, grupos, soltos] = await Promise.all([
    lerTudo((de, ate) => supabase.from('pessoas').select('*').order('nome').order('id').range(de, ate)),
    supabase.from('encontros').select('pessoa_id, data').lte('data', hoje),
    supabase.from('visitas').select('pessoas, data').lte('data', hoje),
    supabase.from('presentes').select('id, pessoa_id, nome, dado_em, desejo_id').order('criado_em'),
    supabase.from('ligacoes').select('id, a_id, b_id, tipo'),
    supabase.from('lugares').select('id, nome').order('nome'),
    supabase.from('desejos').select('id, nome, lojas(preco)').order('nome'),
    supabase.from('encontros_grupo').select('id, grupo, nome, data, local, confirmados').order('data'),
    textosSoltos(),
  ])
  // "Visto" = o encontro anotado ou a visita a um lugar em que a pessoa estava, o que for mais recente.
  const visto = new Map<string, string>()
  const marcar = (id: string, data: string) => { if (data > (visto.get(id) ?? '')) visto.set(id, data) }
  for (const e of encontros.data ?? []) marcar(e.pessoa_id, e.data)
  for (const v of visitas.data ?? []) for (const id of v.pessoas) marcar(id, v.data)
  return <TelaPessoas key={`${q.p ?? ''}${q.novo ?? ''}`} hoje={hoje} abrir={q.p ?? null} novo={Boolean(q.novo)} abaInicial={q.aba === 'aniversarios' ? 'aniversarios' : q.aba === 'grupos' ? 'grupos' : 'mural'}
    pessoas={(pessoas as Omit<Pessoa, 'visto'>[]).map(p => ({ ...p, visto: visto.get(p.id) ?? null }))}
    presentes={(presentes.data ?? []) as Presente[]} desejos={((desejos.data ?? []) as { id: string; nome: string; lojas: { preco: number | null }[] }[]).map((d): Desejo => ({ id: d.id, nome: d.nome, preco: menorPreco(d.lojas) }))} encontrosGrupo={(grupos.data ?? []) as EncontroGrupo[]} ligacoes={(ligacoes.data ?? []) as Ligacao[]} lugares={lugares.data ?? []} soltos={soltos} />
}
