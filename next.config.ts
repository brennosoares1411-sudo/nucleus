import type { NextConfig } from 'next'

// Páginas já vistas ficam 30 s no aparelho: voltar a elas é instantâneo. Salvar algo (revalidatePath) limpa esse cache na hora.
// Foto de receita (livro, caderno, print do Instagram) vai ao servidor comprimida, mas pode passar de 1 MB.
const config: NextConfig = { experimental: { staleTimes: { dynamic: 30 }, serverActions: { bodySizeLimit: '5mb' } }, outputFileTracingIncludes: { '/testes': ['./TESTES.md'] } }

export default config
