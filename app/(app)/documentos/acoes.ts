'use server'
// Documentos e Vencimentos. Sem senhas. O arquivo vai para a pasta "Nucleus documentos" do Drive (escopo drive.file); o app guarda só os dados e o id/link.
// Nada daqui vai ao Gemini nem a outro serviço externo.
import { supabaseAdmin } from '@/lib/supabase/server'
import { apagarDoDrive, enviarDocumento } from '@/lib/drive'
import { lerAvisos } from '@/lib/documentos'
import { dataOuNull, ok, tentar, texto, usuario } from '@/lib/mundo-banco'

export type DadosDoc = { id?: string; nome: string; categoria: string; numero: string; vence_em: string; avisos: string; carteira: boolean; cor: string | null; notas: string }

export async function salvarDocumento(d: DadosDoc) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(d.nome, 120)
    if (!nome) throw new Error('Escreva o nome do documento.')
    const avisos = lerAvisos(d.avisos)
    const linha = { nome, categoria: texto(d.categoria, 40) ?? 'Identidade', numero: texto(d.numero, 80), vence_em: dataOuNull(d.vence_em), avisos: avisos.length ? avisos : [60, 30, 7], carteira: Boolean(d.carteira), cor: d.cor && /^#[0-9a-f]{6}$/i.test(d.cor) ? d.cor : null, notas: texto(d.notas, 2000) }
    const r = ok<{ id: string }>(d.id ? await supabase.from('documentos').update(linha).eq('id', d.id).select('id').single() : await supabase.from('documentos').insert(linha).select('id').single())
    return { id: r.id }
  })
}

async function tokenDoDrive(userId: string) {
  const { data } = await supabaseAdmin().from('integracoes').select('google_refresh_token').eq('user_id', userId).maybeSingle()
  if (!data?.google_refresh_token) throw new Error('Conecte o Google Drive em Ajustes para guardar arquivos.')
  return data.google_refresh_token as string
}

/** Arquivo do documento (foto, PDF ou digitalização): vai para o Drive. Até 4 MB (o iPhone já entrega a digitalização menor que isso). */
export async function anexarArquivo(id: string, form: FormData) {
  return tentar<{ nome: string }>(async () => {
    const { supabase, userId } = await usuario()
    const f = form.get('arquivo')
    if (!(f instanceof File) || !f.size) throw new Error('Escolha um arquivo.')
    if (f.size > 4 * 1024 * 1024) throw new Error('Arquivo acima de 4 MB. Guarde-o no Drive e use "Colar link do Drive".')
    if (!/^(image\/|application\/pdf)/.test(f.type)) throw new Error('Use foto ou PDF.')
    const antes = ok<{ nome: string; arquivo_id: string | null }>(await supabase.from('documentos').select('nome, arquivo_id').eq('id', id).single())
    const token = await tokenDoDrive(userId)
    const arquivo = await enviarDocumento(token, `${antes.nome} · ${f.name}`.slice(0, 150), f.type, f)
    ok(await supabase.from('documentos').update({ arquivo_id: arquivo, arquivo_nome: f.name.slice(0, 120), arquivo_link: null }).eq('id', id))
    if (antes.arquivo_id) await apagarDoDrive(token, antes.arquivo_id).catch(() => undefined)
    return { nome: f.name }
  })
}
/** Em vez de enviar, cola o link de um arquivo que já está no seu Drive. */
export async function colarLink(id: string, link: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const l = link.trim()
    if (l && !/^https:\/\/\S+$/.test(l)) throw new Error('O link precisa começar com https://')
    ok(await supabase.from('documentos').update({ arquivo_link: l || null, ...(l ? { arquivo_nome: 'Link do Drive' } : {}) }).eq('id', id))
  })
}
export async function tirarArquivo(id: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const d = ok<{ arquivo_id: string | null }>(await supabase.from('documentos').select('arquivo_id').eq('id', id).single())
    ok(await supabase.from('documentos').update({ arquivo_id: null, arquivo_link: null, arquivo_nome: null }).eq('id', id))
    if (d.arquivo_id) await apagarDoDrive(await tokenDoDrive(userId), d.arquivo_id).catch(() => undefined)
  })
}
export async function apagarDocumento(id: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const d = ok<{ arquivo_id: string | null }>(await supabase.from('documentos').select('arquivo_id').eq('id', id).single())
    ok(await supabase.from('documentos').delete().eq('id', id))
    if (d.arquivo_id) await apagarDoDrive(await tokenDoDrive(userId), d.arquivo_id).catch(() => undefined)
  })
}
