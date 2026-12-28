# Cardápio e Receitas
## Funcionalidades
- Importar: site, YouTube (Gemini lê o link; grátis até 8 h/dia, vídeo público), Instagram (link: o Gemini sempre assiste ao reel público de até 40 MB, junto com a legenda; sem o vídeo, lê só a legenda; plano B colar legenda ou prints; se houver várias receitas, separa e revisa uma por vez, e pelo Atalho cada uma vira um rascunho), foto de livro/caderno, manual. Sempre revisar; guardar link.
- Lista de pratos (Nova receita ou Cardápio): cola só os nomes, um por linha, até 40; o Gemini preenche coleção, tempo, porções, dificuldade, ingredientes e um preparo curto; confere numa lista e salva todos de uma vez. Pula o que já está no caderno.
- Salvos do Instagram: envia o .zip de "Exportar suas informações" (Salvos, JSON), escolhe a coleção e o app lê post por post em `/api/receitas/instagram`, dois por vez, com a legenda do arquivo e o vídeo. Entram em "Para revisar". A fila fica no aparelho (`receitas-instagram`) e pausa no limite do Gemini. Leitura do arquivo em `lib/salvos.ts`.
- Receita: foto, tempo, porções recalculáveis, ingredientes, passos, dificuldade, nota, observações. Sem custo e calorias.
- Coleções, etiquetas, favoritas, quero testar, histórico.
- Modo cozinha: tela cheia, passo a passo, tela acesa, timers.
- Cardápio semanal: café, almoço, jantar, ceia e refeições extras livres. Cada espaço: receita, marmita/sobra, delivery ou comer fora, registrando o que comeu. Uma refeição aceita vários pratos (uma linha em `refeicoes` por prato; `juntarPratos` agrupa na Agenda, no Diário e no widget).
- Lote: informar porções feitas (4 dias, semana); preenche dias e entra no estoque com validade.
- "O que dá para fazer com o que tenho" (prioriza vencendo, sem IA); "montar minha semana" (Gemini, só receitas próprias).
- "Cozinhei": lista pré-marcada para baixar o estoque, com confirmação.
- Sem restrições alimentares. Sem nota fiscal/código de barras na v1.
## Design
Caderno de receitas (folhear + busca direta); cardápio como quadro de cozinha.
## Telas
Caderno, receita, importar/revisar, modo cozinha, semana.
## Dados
Receita, ingrediente, passo, coleção, refeição planejada, preparo.
