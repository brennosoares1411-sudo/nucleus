// Trocas de música: tipos e textos comuns à sua tela (Música › Trocas) e à página dela (/r/<token>).
export type Rec = {
  id: string; de_mim: boolean; video_id: string; titulo: string; artista: string | null; mensagem: string | null
  reacao: Reacao | null; ouvida_em: string | null; criado_em: string
}
export type Amigo = { id: string; nome: string; token: string; ultimo_acesso: string | null }
export const CAMPOS_REC = 'id, de_mim, video_id, titulo, artista, mensagem, reacao, ouvida_em, criado_em'

/** Comentário no chat de uma música. de_mim: escrito por você (dono), como em Rec. */
export type Comentario = { id: string; rec_id: string; de_mim: boolean; texto: string; lido_em: string | null; criado_em: string }
export const CAMPOS_COMENTARIO = 'id, rec_id, de_mim, texto, lido_em, criado_em'
export const MAX_COMENTARIO = 1000

export const REACOES = { amei: ['❤️', 'Amei'], fogo: ['🔥', 'Pegou fogo'], dancei: ['💃', 'Dancei'], chorei: ['😭', 'Chorei'], nao: ['😬', 'Não curti'] } as const
export type Reacao = keyof typeof REACOES
export const reacaoValida = (r: unknown): Reacao | null => typeof r === 'string' && r in REACOES ? r as Reacao : null

/** Primeiro nome, para "Ana te mandou uma música". */
export const primeiroNome = (n: string | null | undefined) => (n ?? '').trim().split(/\s+/)[0] || 'Alguém'
