// Estudos: PDFs enviados ao bucket "estudos". Apagar curso, aula ou fonte também apaga o arquivo (o banco não chega ao Storage).
import type { usuario } from '@/lib/mundo-banco'

type Supa = Awaited<ReturnType<typeof usuario>>['supabase']
export type Dono = 'curso' | 'modulo' | 'aula' | 'fonte'

/** Caminhos dos PDFs enviados dentro de um curso, módulo, aula ou fonte. Sem a migração 0034, nenhum. */
export async function arquivosDe(supabase: Supa, dono: Dono, id: string): Promise<string[]> {
  const base = 'arquivo'
  const q = dono === 'fonte' ? supabase.from('estudos_fontes').select(base).eq('id', id)
    : dono === 'aula' ? supabase.from('estudos_fontes').select(base).eq('aula_id', id)
    : dono === 'modulo' ? supabase.from('estudos_fontes').select(`${base}, estudos_aulas!inner(modulo_id)`).eq('estudos_aulas.modulo_id', id)
    : supabase.from('estudos_fontes').select(`${base}, estudos_aulas!inner(curso_id)`).eq('estudos_aulas.curso_id', id)
  const r = await q.not('arquivo', 'is', null).limit(5000)
  return r.error ? [] : ((r.data ?? []) as unknown as { arquivo: string }[]).map(x => x.arquivo)
}

/** Apaga os arquivos (em blocos; o Storage aceita até 1000 por pedido). Falha aqui não impede o resto. */
export async function apagarArquivos(supabase: Supa, caminhos: string[]) {
  for (let i = 0; i < caminhos.length; i += 1000) await supabase.storage.from('estudos').remove(caminhos.slice(i, i + 1000)).catch(() => null)
}
