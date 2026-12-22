// Mural: leitura de um canvas (o geral, o de uma música, o de um projeto ou um grupo antigo com nome).
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import { corDe } from '@/lib/cor-musica'
import { acomodar, pecaValida, TAMANHO, type Peca, type Quadro, type TipoPeca } from '@/lib/mural'

export type Lugar = { chave: string; nome: string; cor: string | null }
export type AudioMural = { id: string; titulo: string; musica_id: string | null; drive_id: string | null; duracao: number | null }
export type DadosMural = { pronto: string | null; chave: string; salvo: Quadro; inicial: Quadro; lugares: Lugar[]; audios: AudioMural[] }

const PADRAO = { pronto: null, salvo: { pecas: [], setas: [] }, inicial: { pecas: [], setas: [] }, lugares: [], audios: [] }
type LinhaItem = Record<string, unknown> & { id: string; tipo: TipoPeca; altura: number | null; largura: number; texto: string | null }

export async function lerMural(chave: string): Promise<DadosMural> {
  const supabase = await supabaseServidor()
  const [tem, pa, mu, pr, fi] = await Promise.all([
    supabase.from('mural_itens').select('altura').limit(1),
    supabase.from('mural_paredes').select('id, nome, musica_id, projeto_id').order('ordem'),
    supabase.from('estudio_musicas').select('*').order('mexida_em', { ascending: false }).limit(1000),
    supabase.from('estudio_projetos').select('id, nome, cor').order('ordem'),
    supabase.from('estudio_fitas').select('*').eq('tipo', 'audio').order('criada_em', { ascending: false }).limit(1000),
  ])
  if (tem.error) return { ...PADRAO, chave, pronto: pa.error ? 'Falta rodar a migração 0045_mural.sql no Supabase.' : 'Falta rodar a migração 0056_estudio_lyra_aula.sql no Supabase. O que você já guardou continua lá.' }
  const paredes = pa.data ?? [], id = chave.slice(2)
  const donas = !chave ? null : paredes.filter(p => chave[0] === 'm' ? p.musica_id === id : chave[0] === 'j' ? p.projeto_id === id : p.id === id).map(p => p.id as string)
  const linhas = donas && !donas.length ? [] : await lerTudo<LinhaItem>((de, ate) => { const q = supabase.from('mural_itens').select('*').order('criado_em').order('id').range(de, ate); return donas ? q.in('parede_id', donas) : q.is('parede_id', null) })
  const comoPeca = (x: LinhaItem) => pecaValida({ ...x, l: x.largura, a: x.altura ?? (x.tipo === 'frase' ? Math.max(150, Math.ceil((x.texto?.length ?? 0) / 26) * 23 + 50) : TAMANHO[x.tipo]?.[1]) })
  const postas = linhas.filter(x => x.altura != null).map(comoPeca).filter((p): p is Peca => p != null), novas = linhas.filter(x => x.altura == null).map(comoPeca).filter((p): p is Peca => p != null)
  const ids = new Set([...postas, ...novas].map(p => p.id))
  const setas = ids.size ? (await lerTudo<{ de: string; para: string }>((de, ate) => supabase.from('mural_setas').select('de, para').order('de').order('para').range(de, ate))).filter(s => ids.has(s.de) && ids.has(s.para)).map(s => [s.de, s.para] as [string, string]) : []
  return {
    pronto: null, chave, salvo: { pecas: [...postas, ...novas], setas },
    // o que ainda não tinha lugar ganha um agora, e o canvas grava
    inicial: { pecas: [...postas, ...acomodar(postas, novas).map(p => ({ ...p, z: Math.max(1, p.z) }))], setas },
    lugares: [
      ...paredes.filter(p => !p.musica_id && !p.projeto_id).map(p => ({ chave: `p:${p.id}`, nome: p.nome as string, cor: null })),
      ...(pr.data ?? []).map(p => ({ chave: `j:${p.id}`, nome: p.nome as string, cor: p.cor as string })),
      ...(mu.data ?? []).map(m => ({ chave: `m:${m.id}`, nome: m.titulo as string, cor: corDe(m as { id: string; cor?: string | null }) })),
    ],
    audios: (fi.data ?? []).filter(f => f.papel !== 'teclado').map(f => ({ id: f.id, titulo: f.titulo, musica_id: f.musica_id, drive_id: f.drive_id, duracao: f.duracao == null ? null : Number(f.duracao) })),
  }
}
