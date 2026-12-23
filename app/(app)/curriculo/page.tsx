import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { integracaoLeitura } from '@/lib/curriculo-servidor'
import { lerTudo } from '@/lib/mundo-banco'
import { lerBase, type Certificado } from '@/lib/curriculo'
import { TelaCurriculo, type Aba, type Vaga } from './tela'

export const maxDuration = 60 // o Gemini monta o currículo em até um minuto

export default async function PaginaCurriculo({ searchParams }: { searchParams: Promise<{ aba?: string; v?: string; google?: string }> }) {
  const q = await searchParams, supabase = await supabaseServidor()
  const userId = (await supabase.auth.getClaims()).data?.claims?.sub
  const [b, vagas, leitura] = await Promise.all([
    supabase.from('curriculo_base').select('dados, pasta_id, pasta_lida_em').maybeSingle(),
    supabase.from('curriculo_vagas').select('id, cargo, empresa, link, texto, estado, enviada_em, analise, versao, criado_em').order('criado_em', { ascending: false }).limit(300),
    userId ? integracaoLeitura(userId) : null,
  ])
  const pronto = !b.error && !vagas.error
  const certs = pronto ? await lerTudo<Certificado>((de, ate) => supabase.from('curriculo_certificados').select('id, drive_id, arquivo, pasta, mime, titulo, instituicao, data, horas, estado, sumiu').order('data', { ascending: false, nullsFirst: false }).order('id').range(de, ate)) : []
  return <TelaCurriculo pronto={pronto} hoje={hojeSP().data} base={lerBase(b.data?.dados)} pasta={b.data?.pasta_id ?? null} lidaEm={b.data?.pasta_lida_em ?? null} leitura={Boolean(leitura)} google={q.google ?? null}
    certs={certs.map(c => ({ ...c, horas: c.horas == null ? null : Number(c.horas) }))} vagas={(vagas.data ?? []) as Vaga[]} abrir={q.v ?? null} abaInicial={(q.aba === 'base' || q.aba === 'certificados' ? q.aba : 'vagas') as Aba} />
}
