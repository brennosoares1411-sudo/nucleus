// Regras de Documentos e Vencimentos. Sem imports: roda no aparelho, no servidor e no teste (node lib/documentos.check.ts).

export const CATEGORIAS = ['Identidade', 'Moradia', 'Trabalho', 'Estudos', 'Saúde', 'Garantias']
export const AVISOS_PADRAO = [60, 30, 7]

export type Doc = { id: string; nome: string; categoria: string; numero: string | null; vence_em: string | null; avisos: number[]; carteira: boolean; cor: string | null; arquivo_id: string | null; arquivo_link: string | null; arquivo_nome: string | null; notas: string | null }

export const diasPara = (data: string, hoje: string) => Math.round((Date.parse(`${data}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 864e5)
export type Urgencia = 'vencido' | 'u7' | 'u30' | 'u60' | 'ok'
/** Faixa de cor do vencimento (a mesma dos avisos: até 7, até 30, até 60 dias). */
export const urgencia = (data: string, hoje: string): Urgencia => { const n = diasPara(data, hoje); return n < 0 ? 'vencido' : n <= 7 ? 'u7' : n <= 30 ? 'u30' : n <= 60 ? 'u60' : 'ok' }
export const quando = (data: string, hoje: string) => { const n = diasPara(data, hoje); return n < 0 ? `venceu há ${-n} ${-n === 1 ? 'dia' : 'dias'}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : n <= 90 ? `em ${n} dias` : `em ${Math.round(n / 30)} meses` }

/** "60, 30, 7" → [60, 30, 7] (em ordem decrescente, sem repetir; só 1 a 730). */
export const lerAvisos = (t: string) => [...new Set(t.split(/[^\d]+/).map(Number).filter(n => n >= 1 && n <= 730))].sort((a, b) => b - a)

/**
 * Avisos de hoje. Cada documento tem faixas (60, 30, 7 dias antes) e o dia do vencimento: o aviso da faixa vale uma vez por vencimento,
 * mesmo que o dia exato tenha passado sem aviso (cadastro tardio ou falha do relógio). A chave impede repetir.
 */
export function avisosDeDocumentos(docs: Pick<Doc, 'id' | 'nome' | 'vence_em' | 'avisos'>[], hoje: string) {
  const saida: { chave: string; titulo: string; corpo: string; docId: string }[] = []
  for (const d of docs) {
    if (!d.vence_em) continue
    const n = diasPara(d.vence_em, hoje)
    if (n < -30) continue // venceu há muito: não insiste
    const faixas = [...new Set(d.avisos)].sort((a, b) => a - b) // 7, 30, 60
    const faixa = n < 0 ? 'venceu' : n === 0 ? 'hoje' : faixas.find(f => n <= f)
    if (faixa == null) continue
    saida.push({ chave: `doc:${d.id}:${d.vence_em}:${faixa}`, titulo: n < 0 ? `${d.nome} venceu` : n === 0 ? `${d.nome} vence hoje` : `${d.nome} vence em ${n} ${n === 1 ? 'dia' : 'dias'}`,
      corpo: `Vencimento: ${d.vence_em.split('-').reverse().join('/')}`, docId: d.id })
  }
  return saida
}

/** Documentos que vencem, do mais próximo ao mais distante (os já vencidos primeiro). */
export const porVencimento = <T extends { vence_em: string | null }>(docs: T[]) => docs.filter(d => d.vence_em).sort((a, b) => a.vence_em!.localeCompare(b.vence_em!))

/** Cor do cartão da Carteira quando o documento não escolheu uma. */
const CORES = ['#5b8cff', '#2dd2bf', '#34d27f', '#d38bff', '#ff6d4d', '#ffb51f']
export const corDoCartao = (d: Pick<Doc, 'id' | 'cor'>) => d.cor ?? CORES[[...d.id].reduce((t, c) => t + c.charCodeAt(0), 0) % CORES.length]

/** Link para abrir o arquivo: o do Drive (id) ou o colado à mão. */
export const linkDoArquivo = (d: Pick<Doc, 'arquivo_id' | 'arquivo_link'>) => d.arquivo_link ?? (d.arquivo_id ? `https://drive.google.com/file/d/${d.arquivo_id}/view` : null)
