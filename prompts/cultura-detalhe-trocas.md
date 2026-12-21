# Cultura, segunda rodada: detalhe, Trocas e Descobrir

A Cultura (Filmes, Livros, Jogos, Música) foi refeita em 21/12/2026 e está no ar. Agora quero melhorar quatro coisas. Ordem obrigatória, **sem mexer no app antes de eu aprovar o protótipo**:
1. grilling extenso, com perguntas de escolha (use a ferramenta de perguntas) e uma recomendação em cada uma;
2. um protótipo só, clicável, nas quatro partes, com tema claro e escuro, PC e iPhone;
3. depois da minha aprovação, aplicar no app.

Responda em português.

## O que me incomoda
### 1. Janela de detalhe: reformular por completo
Não gosto dela inteira, não é só um ajuste.
- **"Quem indicou" e "Indiquei para"** mostram gente demais: hoje aparece uma etiqueta para cada pessoa cadastrada. Não quero assim. Só devem aparecer as pessoas já marcadas, e um jeito discreto de buscar e adicionar outra.
- **Falta "Assisti com quem"** (novo, com uma ou mais pessoas).
- Repense a hierarquia toda: o que aparece primeiro, o que fica recolhido, o que nem precisa estar ali.

### 2. Trocas (Música)
Não gosto do visual da página. Quero outra cara, no nível do resto da Cultura nova.

### 3. Descobrir: tudo parece a mesma coisa
"Para você", "Em alta" e as outras fileiras são idênticas: título e uma linha de capas iguais. Cada tipo de fileira precisa de algo **visual** que a diferencie, para eu reconhecer sem ler o título.

Fileiras de hoje:
- Filmes: Para você, Em alta, Bem avaliados, Estreias.
- Jogos: Para você, Em alta, Aclamados, Lançamentos.
- Livros: Para você, Em alta, Bem avaliados, Em português.
- Música: Dos seus artistas, Lançamentos.

### 4. Topo do Descobrir da Música: CSS estranho
- O campo "Jazz calmo para trabalhar" encosta no cartão "Playlist para o seu humor", sem espaço.
- As etiquetas de humor (Domingo calmo, Foco para estudar…) encostam no campo de texto acima.
- São duas caixas de pedido em sequência, com estilos diferentes ("Pedir" cinza e "Montar" preto), e não fica claro a diferença entre elas. Avalie juntar as duas.

## Pergunte no grilling (pelo menos)
**Detalhe**
- O que eu mais faço ao abrir um item, e o que quase nunca uso.
- Formato: janela no centro, painel lateral, página inteira ou expandir no lugar. E no iPhone.
- Os quatro tipos com o mesmo desenho ou cada um com o seu destaque (episódios, página, horas, tocar).
- Pessoas: "indiquei para" ainda serve ou sai? Como buscar alguém (sugerir as mais recentes?). Foto ou só o nome?
- "Com quem": só em Filmes ou também "joguei com" e "ouvi com"? Em série, vale para a série toda, a temporada ou o episódio? Aparece na capa, no filtro do "Ver tudo", na ficha da pessoa em Pessoas?
- A janela das sugestões (item que ainda não está na lista) segue o mesmo desenho?

**Trocas**
- Como eu uso de verdade: com quantas pessoas, mandar ou receber mais, o que quero ver primeiro ao abrir.
- Por pessoa (conversa) ou por música (fila do que falta ouvir).
- A página que o amigo abre pelo link também muda?

**Descobrir**
- Quais fileiras valem a pena e quais podem sair.
- Como diferenciar cada uma. Traga ideias bem distintas e mostre no protótipo, por exemplo: "Em alta" com numeração grande de ranking, "Para você" com destaque grande e o motivo da sugestão, lançamentos com data, "porque você gostou de X" com a capa de X puxando a fileira.
- O mesmo código visual nas quatro páginas ou um para cada.

## Já decidido, não reabra
- Página com destaque e fileiras, "Ver tudo", Abandonei recolhido no fim. Mesma estrutura nas quatro. **Sem 3D.**
- Abas "Minha lista | Descobrir"; na Música, "Minha música | Descobrir | Trocas".
- Um campo de busca só; cadastrar à mão e importar no menu "…".
- Visual com o tema do app, claro e escuro, e cor vinda das capas.
- Na capa das sugestões, só "+".
- O player: um filete embaixo no PC, faixa fina no iPhone. Não mexer.

## Onde está cada coisa
Leia `AGENTS.md` (Next 16, diferente do habitual), `DESIGN.md` e `modulos/cultura.md`. Tudo abaixo fica em `app/(app)/`, salvo indicação.
- **Peças comuns:** `cultura-nova.tsx` e `cultura-nova.css` (`PaginaCultura`, `Destaque`, `Fileira`, `Cartao`, `VerTudo`, `Janela`, `useRecado`); `cor-capa.ts` (`useCorDe`).
- **Detalhe:** `Janela`, mais `DetalheTitulo`, `DetalheLivro`, `DetalheJogo` e `DetalheAlbum` no `tela.tsx` de cada página. `Indicacao`, em `cultura-comum.tsx`, é o que lista todas as pessoas.
- **Descobrir:** `sugestoes.tsx` (`Sugestoes`, `FileiraSug`, `DetalheSug`), `sugestoes.css`, `sugestoes-acoes.ts`. O humor é `PlaylistPorHumor`, em `cultura-ia.tsx`; a classe `pl-humores` está sem nenhum estilo.
- **Trocas:** `musica/trocas-dono.tsx` (meu lado), `musica/trocas.tsx` (partes comuns), `musica/trocas.css`, `lib/trocas.ts`.
- **Banco:** `indicou_id` e `indicado_para` já existem em `titulos`, `livros`, `jogos` e `albuns`. "Com quem" precisa de coluna nova, com migração em `supabase/migrations`. `pessoas/tela.tsx` e `pessoas/acoes.ts` também usam as indicações.
- **Protótipo anterior**, bom ponto de partida: `prototipos/cultura-nova/index.html`.

## Regras
- Custo zero: só planos grátis. IA só o Gemini grátis e só quando eu peço. **Pessoas nunca vão para a IA**, e isso inclui "com quem".
- Economize tokens: leia só o necessário, nada de testes visuais longos. No fim, `tsc`, `next build` e os `lib/*.check.ts`. `lib/testes.check.ts` já falha hoje (espera 33 itens, há 34) e não tem a ver com isto.
- Sem pull request. Depois de aplicado e conferido, mandar para o `main` (a Vercel publica dele).
