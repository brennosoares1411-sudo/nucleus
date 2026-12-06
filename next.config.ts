import type { NextConfig } from 'next'

// Foto de receita (livro, caderno, print do Instagram) vai ao servidor comprimida, mas pode passar de 1 MB.
const config: NextConfig = { experimental: { serverActions: { bodySizeLimit: '5mb' } }, outputFileTracingIncludes: { '/testes': ['./TESTES.md'] } }

export default config
