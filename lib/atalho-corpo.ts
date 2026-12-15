// Corpo dos Atalhos do iPhone: JSON { texto } ou Formulário texto=..., ou o texto puro (o Atalho aceita os três).
export async function lerTexto(req: Request): Promise<string> {
  const bruto = (await req.text().catch(() => '')).trim()
  try { const j = JSON.parse(bruto); if (j && typeof j === 'object') return String(j.texto ?? '').trim() } catch { /* não é JSON */ }
  const f = new URLSearchParams(bruto).get('texto')
  return (f ?? bruto).trim()
}
