# Cardápio e Receitas
## Funcionalidades
- Importar: site, YouTube (Gemini lê o link; grátis até 8 h/dia, vídeo público), Instagram (link: o Gemini sempre assiste ao reel público de até 40 MB, junto com a legenda; sem o vídeo, lê só a legenda; plano B colar legenda ou prints; se houver várias receitas, separa e revisa uma por vez, e pelo Atalho cada uma vira um rascunho), foto de livro/caderno, manual. Sempre revisar; guardar link.
- Lista de pratos (Nova receita ou Cardápio): cola só os nomes, um por linha, até 40; o Gemini preenche coleção, tempo, porções, dificuldade, ingredientes e um preparo curto; confere numa lista e salva todos de uma vez. Pula o que já está no caderno.
- Salvos do Instagram: envia o .zip de "Exportar suas informações" (Salvos, JSON), escolhe a coleção e o app lê post por post em `/api/receitas/instagram`, dois por vez, com a legenda do arquivo e o vídeo. Entram em "Para revisar". A fila fica no aparelho (`receitas-instagram`) e pausa no limite do Gemini. Leitura do arquivo em `lib/salvos.ts`.
- Receita: foto, tempo, porções recalculáveis, ingredientes, passos, dificuldade, nota, observações. Sem custo e calorias.
- Original: botão no cartão (também em Descobrir) e na receita aberta, com o nome do site (Instagram, YouTube, TudoGostoso…).
- Coleções, etiquetas, favoritas, histórico. Quero testar: marcador no cartão e na receita aberta, filtro com a contagem e fileira logo depois de "Dá para fazer".
- Modo cozinha: tela cheia, passo a passo, tela acesa, timers.
- Cardápio (abre primeiro): hoje grande, com Trocar em um toque, e a semana em 7 colunas (no iPhone, um dia embaixo do outro). Cinco refeições (`REFEICOES`: café, lanche da manhã, almoço, lanche da tarde e jantar; migração 0063) mais extras livres. Cada espaço: receita, sobra, delivery ou comer fora. Uma refeição aceita vários pratos (uma linha em `refeicoes` por prato; `juntarPratos` agrupa na Agenda, no Diário e no widget). Mover, copiar (um prato ou a refeição toda), arrastar (Alt copia), trocar por um parecido, repetir a semana anterior. Toda mudança passa por `mexerCardapio`, que devolve o contrário: é o "Desfazer".
- O que passou conta como comido sozinho; "Não comi" desfaz (`refeicoes.nao_comi`).
- Marmitas (tabela `marmitas`, migração 0062): três lugares (base, proteína, legume) e quantos mais quiser, cada um com receita ou só nome. Diz quantas vai fazer, o app escolhe os espaços vazios e você ajusta. "Restam N, vence dia X" (4 dias na geladeira) desconta sozinho e se corrige com − e +. Uma linha em `refeicoes` por parte, com o mesmo `marmita_id`. No sábado aparece "Dia de marmita".
- Mês: planejar mais à frente; nomes no PC, cores e lista do dia no iPhone.
- Compras: escolhe o período, soma os ingredientes, separa por seção e mostra de que prato vem; confere antes de mandar ao Mercado. "Na época" fica ali. Contas em `lib/cardapio.ts` (teste: `lib/cardapio.check.ts`).
- Lote: em "Cozinhei", as sobras entram no estoque com validade, preenchem os dias e contam como marmitas.
- "O que dá para fazer com o que tenho" (prioriza vencendo, sem IA); "Sugerir semana" (Gemini, só receitas próprias, almoço e jantar).
- "Cozinhei": lista pré-marcada para baixar o estoque, com confirmação.
- Descobrir: receitas novas e reais do TudoGostoso, lidas na hora em que você rola ou pergunta (cache de um dia, nada em massa; o site e o link aparecem em cada uma). Mural sem fim com filtros, conversa com o Gemini (ele escolhe por número numa lista real, então não inventa receita) e seleção do dia (o que está vencendo, seu gosto, fit e proteína). Calorias e proteína são estimativa da IA: pelo nome no cartão, pelos ingredientes ao abrir. "Guardar em Quero testar" põe a receita inteira no caderno. Receiteria e Panelinha ficam fora: os termos proíbem leitura automática.
- Sem restrições alimentares. Sem nota fiscal/código de barras na v1.
## Design
Cozinha acolhedora, paleta Tomate, toalha xadrez no alto (protótipo aprovado em `prototipos/receitas-nova`). Classes com prefixo `k-` em `cardapio.css`; os tokens do app são redefinidos dentro de `.receitas`.
## Telas
Abas Cardápio, Mês, Receitas e Descobrir. Em Receitas: faixa da semana (o "+" do cartão acende os dias), campo único (busca, link, criar), destaque do que fazer hoje, fileiras e todas. A receita abre em painel (folha no iPhone), com tela cheia. Aba e receita moram no endereço (`aba`, `r`, `s`, `m`, `dapra`).
## Dados
Receita, ingrediente, passo, coleção, refeição planejada, marmita, preparo. Descobrir (migração 0064): `descobertas` (contas da IA) e `descobrir_dia` (seleção de cada dia); sem a migração funciona, só não guarda. Contas em `lib/descobrir.ts` (teste: `lib/descobrir.check.ts`).
