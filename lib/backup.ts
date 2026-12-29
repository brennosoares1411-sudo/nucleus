import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase/server'
import { enviarBackup, enviarFotos } from '@/lib/drive'

// Toda tabela com dados do usuário entra aqui quando for criada. Tokens (integracoes) nunca entram.
const TABELAS = ['preferencias', 'listas', 'tarefas', 'agendas', 'eventos', 'pessoas', 'contas', 'categorias', 'regras', 'transacoes', 'recorrencias', 'metas', 'dividas', 'acertos', 'cenarios',
  'comodos', 'rotinas', 'rotina_feitas', 'pendencias', 'estoque', 'mercado', 'receitas', 'marmitas', 'refeicoes', 'preparos',
  'pecas', 'looks', 'looks_usados',
  'dias', 'registros', 'anexos',
  'grupos_pessoas', 'encontros', 'presentes', 'lugares', 'visitas', 'desejos', 'lojas', 'precos',
  'titulos', 'albuns', 'faixas', 'livros', 'citacoes', 'hevy_exercicios', 'treinos', 'series_treino', 'testes_progresso',
  'estudos_cursos', 'estudos_fases', 'estudos_modulos', 'estudos_aulas', 'estudos_fontes', 'estudos_notas', 'estudos_palavras', 'estudos_grifos', 'estudos_canais', 'estudos_para_estudar', 'estudos_blocos', 'estudos_questoes', 'estudos_simulados', 'estudos_respostas',
  'estudio_projetos', 'estudio_musicas', 'estudio_checklist', 'estudio_anexos', 'estudio_blocos', 'estudio_versoes', 'estudio_rascunho', 'estudio_minhas_rimas', 'estudio_fitas', 'teclado_musicas', 'teclado_dias', 'teclado_gravacoes',
  'estudio_referencias', 'mural_paredes', 'mural_itens', 'mural_setas', 'curriculo_base', 'curriculo_certificados', 'curriculo_vagas',
  'detran_sessoes', 'detran_respostas'] as const
// Fotos do Guarda-roupa: o arquivo JSON leva só o caminho (pecas.foto). As imagens vão, aos poucos, para a pasta
// "Nucleus backups/guarda-roupa" no Drive (fotosNoDrive, na tarefa diária), com o nome <id da peça>.<extensão>.
// As do Diário e das Notas (anexos.caminho) vão para "Nucleus backups/diario", com o mesmo nome do arquivo.

const ORDEM: Record<string, string> = { preferencias: 'user_id', curriculo_base: 'user_id', teclado_dias: 'dia', agendas: 'google_id', eventos: 'google_id' }

export async function montarBackup(supabase: SupabaseClient, userId: string) {
  const tabelas: Record<string, unknown[]> = {}
  for (const t of TABELAS) {
    tabelas[t] = []
    // A API devolve no máximo 1000 linhas por vez: transações passam disso.
    for (let de = 0; ; de += 1000) {
      const { data, error } = await supabase.from(t).select('*').eq('user_id', userId).order(ORDEM[t] ?? 'id').range(de, de + 999)
      if (error?.code === 'PGRST205' && /^((curriculo|detran)_|marmitas$)/.test(t)) break // a migração 0059, a 0061 ou a 0062 ainda não rodou: o resto do backup segue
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

/** Copia para o Drive até `limite` fotos de peças e do diário que ainda não foram (as novas e as trocadas). Roda todo dia. */
export async function fotosNoDrive(userId: string, limite = 40) {
  const admin = supabaseAdmin()
  const { data: integ } = await admin.from('integracoes').select('google_refresh_token, drive_pasta_id').eq('user_id', userId).single()
  if (!integ?.google_refresh_token || !integ.drive_pasta_id) return 0 // a pasta nasce no primeiro backup
  const { data: pecas } = await admin.from('pecas').select('id, foto').eq('user_id', userId).eq('no_drive', false).limit(limite)
  let n = 0
  for (const p of pecas ?? []) {
    const { data: arq } = await admin.storage.from('guarda-roupa').download(p.foto)
    if (!arq) continue
    await enviarFotos(integ.google_refresh_token, integ.drive_pasta_id, 'guarda-roupa', [{ nome: `${p.id}.${p.foto.split('.').pop()}`, tipo: arq.type || 'image/png', dados: arq }])
    await admin.from('pecas').update({ no_drive: true }).eq('id', p.id)
    n++
  }
  const { data: anexos } = await admin.from('anexos').select('id, caminho').eq('user_id', userId).eq('no_drive', false).limit(limite)
  for (const a of anexos ?? []) {
    const { data: arq } = await admin.storage.from('diario').download(a.caminho)
    if (!arq) continue
    await enviarFotos(integ.google_refresh_token, integ.drive_pasta_id, 'diario', [{ nome: a.caminho.split('/').pop()!, tipo: arq.type || 'image/jpeg', dados: arq }])
    await admin.from('anexos').update({ no_drive: true }).eq('id', a.id)
    n++
  }
  // Fotos de visitas e itens: "Nucleus backups/mundo", com o mesmo nome do arquivo (o JSON leva o caminho).
  for (const tabela of ['visitas', 'desejos', 'titulos', 'livros', 'citacoes']) {
    const { data: linhas } = await admin.from(tabela).select('id, foto').eq('user_id', userId).eq('no_drive', false).not('foto', 'is', null).limit(limite)
    for (const l of linhas ?? []) {
      const { data: arq } = await admin.storage.from('mundo').download(l.foto)
      if (!arq) continue
      await enviarFotos(integ.google_refresh_token, integ.drive_pasta_id, 'mundo', [{ nome: l.foto.split('/').pop()!, tipo: arq.type || 'image/jpeg', dados: arq }])
      await admin.from(tabela).update({ no_drive: true }).eq('id', l.id)
      n++
    }
  }
  // Imagens do Mural: "Nucleus backups/mural", com o mesmo nome do arquivo (mural_itens.imagem).
  const { data: mural } = await admin.from('mural_itens').select('id, imagem').eq('user_id', userId).eq('no_drive', false).not('imagem', 'is', null).limit(limite)
  for (const l of mural ?? []) {
    const { data: arq } = await admin.storage.from('mundo').download(l.imagem)
    if (!arq) continue
    await enviarFotos(integ.google_refresh_token, integ.drive_pasta_id, 'mural', [{ nome: l.imagem.split('/').pop()!, tipo: arq.type || 'image/webp', dados: arq }])
    await admin.from('mural_itens').update({ no_drive: true }).eq('id', l.id)
    n++
  }
  return n
}
