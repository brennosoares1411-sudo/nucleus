import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase/server'
import { enviarBackup } from '@/lib/drive'

// Toda tabela com dados do usuário entra aqui quando for criada. Tokens (integracoes) nunca entram.
const TABELAS = ['preferencias', 'listas', 'tarefas', 'agendas', 'eventos', 'pessoas', 'contas', 'categorias', 'regras', 'transacoes', 'recorrencias', 'metas', 'dividas', 'acertos', 'cenarios',
  'comodos', 'rotinas', 'rotina_feitas', 'pendencias', 'estoque', 'mercado', 'receitas', 'refeicoes', 'preparos'] as const

const ORDEM: Record<string, string> = { preferencias: 'user_id', agendas: 'google_id', eventos: 'google_id' }

export async function montarBackup(supabase: SupabaseClient, userId: string) {
  const tabelas: Record<string, unknown[]> = {}
  for (const t of TABELAS) {
    tabelas[t] = []
    // A API devolve no máximo 1000 linhas por vez: transações passam disso.
    for (let de = 0; ; de += 1000) {
      const { data, error } = await supabase.from(t).select('*').eq('user_id', userId).order(ORDEM[t] ?? 'id').range(de, de + 999)
      if (error) throw new Error(`Backup: falhou ao ler ${t}: ${error.message}`)
      tabelas[t].push(...data)
      if (data.length < 1000) break
    }
  }
  return { app: 'nucleus', versao: 1, gerado_em: new Date().toISOString(), tabelas }
}

export const nomeArquivo = () => `nucleus-${new Date().toISOString().slice(0, 10)}.json`

/** Backup completo no Drive para um usuário; registra sucesso ou erro em integracoes. */
export async function backupNoDrive(userId: string) {
  const admin = supabaseAdmin()
  const { data: integ } = await admin.from('integracoes').select('google_refresh_token, drive_pasta_id').eq('user_id', userId).single()
  if (!integ?.google_refresh_token) throw new Error('Google Drive não conectado.')
  try {
    const conteudo = JSON.stringify(await montarBackup(admin, userId), null, 2)
    const pasta = await enviarBackup(integ.google_refresh_token, integ.drive_pasta_id, nomeArquivo(), conteudo)
    await admin.from('integracoes').update({ drive_pasta_id: pasta, ultimo_backup: new Date().toISOString(), ultimo_erro: null }).eq('user_id', userId)
  } catch (e) {
    await admin.from('integracoes').update({ ultimo_erro: (e as Error).message }).eq('user_id', userId)
    throw e
  }
}
