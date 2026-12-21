import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { ehComer, gastosPorLugar, type Prato } from '@/lib/comer'
import { TelaLugares, type Lugar, type Visita } from './tela'
import { juntarCategorias, type Categoria } from './categorias'

export default async function Lugares({ searchParams }: { searchParams: Promise<{ l?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [lugares, visitas, pessoas, categorias, pratos, trans] = await Promise.all([
    // '*' para funcionar antes e depois das migrações 0023 (pessoa_id) e 0025 (guia).
    supabase.from('lugares').select('*').order('nome'),
    supabase.from('visitas').select('id, lugar_id, data, pessoas, comida, nota, texto, foto').order('data', { ascending: false }),
    supabase.from('pessoas').select('id, nome, apelido').order('nome'),
    supabase.from('lugar_categorias').select('id, nome, icone, cor').order('nome'),
    supabase.from('pratos').select('id, lugar_id, nome, categoria, nota, veredito, preco, notas').order('criado_em', { ascending: false }),
    // Gasto de comer fora: compras dos últimos 12 meses cujo nome bate com um lugar de comer.
    supabase.from('transacoes').select('descricao, valor, data').lt('valor', 0).gte('data', somarDias(hoje, -365)).limit(8000),
  ])
  const ls = (lugares.data ?? []) as Lugar[]
  const doBanco = (categorias.error ? [] : categorias.data ?? []) as Categoria[]
  const cats = juntarCategorias(doBanco, ls.map(l => l.tipo))
  const icones = new Map(cats.map(c => [c.nome, c.icone]))
  const gastos = Object.fromEntries(gastosPorLugar(ls.filter(l => ehComer(l, icones)), (trans.data ?? []).map(t => ({ ...t, valor: Number(t.valor) }))))
  return <TelaLugares key={`${q.l ?? ''}${q.novo ?? ''}`} hoje={hoje} abrir={q.l ?? null} novo={Boolean(q.novo)} abaInicial={q.aba === 'comer' || q.aba === 'mapa' ? q.aba : 'lugares'}
    lugares={ls} visitas={(visitas.data ?? []) as Visita[]} pessoas={pessoas.data ?? []} categorias={doBanco} cats={cats}
    pratos={(pratos.error ? [] : pratos.data ?? []) as Prato[]} guiaPronto={!pratos.error} gastos={gastos} />
}
