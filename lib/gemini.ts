// Palpite de categoria pelo Gemini (camada grátis). Só no servidor: a chave fica em GEMINI_API_KEY, nunca vai ao navegador.
// Recebe só descrições de estabelecimento (sem valor, saldo ou nome de pessoa: quem chama filtra com podeIrAoGemini).
// ponytail: o modelo vem do alias "latest" do Google; troque em GEMINI_MODELO se ele mudar de nome ou de limite.
export async function sugerirCategorias(descricoes: string[], categorias: string[]): Promise<Record<string, string>> {
  const chave = process.env.GEMINI_API_KEY
  if (!chave || !descricoes.length) return {}
  const modelo = process.env.GEMINI_MODELO ?? 'gemini-flash-lite-latest'
  const pedido = `Classifique cada descrição de compra no Brasil em UMA destas categorias: ${categorias.join(', ')}.
Responda só um objeto JSON {"descrição exata": "categoria"}. Se não souber, use "Outros".
Descrições:\n${descricoes.slice(0, 100).map(d => `- ${d}`).join('\n')}`
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify({ contents: [{ parts: [{ text: pedido }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
  })
  if (!r.ok) throw new Error(`Gemini ${r.status}`)
  const texto = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}'
  const saida = JSON.parse(texto) as Record<string, string>
  return Object.fromEntries(Object.entries(saida).filter(([, c]) => categorias.includes(c) && c !== 'Outros'))
}
