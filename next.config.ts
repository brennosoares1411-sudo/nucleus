import type { NextConfig } from 'next'

// Páginas já vistas ficam 2 min no aparelho (5 min as pré-carregadas): voltar a elas é instantâneo. Salvar algo (revalidatePath) limpa esse cache na hora.
// Foto de receita (livro, caderno, print do Instagram) vai ao servidor comprimida, mas pode passar de 1 MB.
const config: NextConfig = { experimental: { staleTimes: { dynamic: 120, static: 300 }, serverActions: { bodySizeLimit: '5mb' } }, outputFileTracingIncludes: { '/testes': ['./TESTES.md'] } }

export default config
