import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { lerTexto } from '@/lib/atalho-corpo'
import { corredorSugerido, interpretarItens } from '@/lib/casa'

// Lista de mercado pelo iPhone (Atalho "Mercado", com a chave de Ajustes).
//   POST { texto: "2 leite, banana e café" }  →  põe na lista, cada item no corredor certo
//   GET                                       →  o que ainda falta comprar, um por linha
export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const itens = interpretarItens((await lerTexto(req)).slice(0, 2000))
  if (!itens.length) return texto('Diga o que comprar. Ex.: "2 leite, banana e café".', 400)
  const db = supabaseAdmin()
  const { data: pref } = await db.from('preferencias').select('casa').eq('user_id', dono.userId).maybeSingle()
  const memoria = ((pref?.casa ?? {}) as { memoria?: Record<string, string> }).memoria ?? {}
  const { error } = await db.from('mercado').insert(itens.map(i => ({
    user_id: dono.userId, nome: i.nome.slice(0, 120), quantidade: i.quantidade, corredor: corredorSugerido(i.nome, memoria), origem: 'iPhone',
  })))
  if (error) return texto(`Não salvou: ${error.message}`, 500)
  return texto(`Na lista: ${itens.map(i => (i.quantidade ? `${i.quantidade} ` : '') + i.nome).join(', ')}`)
}

export async function GET(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const { data } = await supabaseAdmin().from('mercado').select('nome, quantidade, corredor').eq('user_id', dono.userId).eq('feito', false).order('corredor').order('nome')
  if (!data?.length) return texto('Lista vazia.')
  return texto(data.map(i => `${i.quantidade ? `${i.quantidade} ` : ''}${i.nome}`).join('\n'))
}
