# Análise do Nucleus, 15/12/2026

Todas as telas, menos a Agenda, fotografadas no PC (1440 px) e no iPhone (390 px).
Nada foi mudado ainda: isto é a lista do que dá para melhorar, em ordem de impacto.

---

## 1. O que mais pesa: o sistema não fala uma língua só

### 1.1 Três jeitos diferentes de montar o topo da página
| Modelo | Páginas | Como é |
|---|---|---|
| **A. Cartão colorido** com título, abas e botão dentro | Casa, Finanças, Pessoas, Lugares, Wishlist, Diário, Notas, Armário, Receitas | o melhor dos três: identidade da área, tudo num bloco |
| **B. Título solto** + abas ao lado + botão embaixo + faixa colorida depois | Documentos, Livros, Filmes, Música, Jogos | o título, as abas e a faixa repetem a mesma coisa (ex.: aba "Lendo", faixa "LENDO AGORA") |
| **C. Título solto** + abas, sem cor | Treino | parece página inacabada |

**Proposta:** todas no modelo A. Os números que hoje estão na faixa colorida do modelo B (0 quero ler · 0 lendo…) passam para dentro do cartão, numa linha pequena. A faixa some.

### 1.2 O nome no menu não é o nome da página
| Menu | Título da página |
|---|---|
| Pendências | CASA (e ali dentro estão Mercado e Estoque, que não aparecem no menu) |
| Cardápio e receitas | RECEITAS |
| Guarda-roupa | ARMÁRIO |
| Anotações | NOTAS |

**Proposta:** menu e título iguais: **Casa**, **Receitas**, **Guarda-roupa**, **Notas**.

### 1.3 Textos de programador na tela
Aparecem para você mensagens como "veja TESTES.md", "TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET", "chave no servidor", "rode a migração 0011" (Filmes, Música, Jogos, Treino e Roteiro de testes).
**Proposta:** trocar por uma frase só ("Busca indisponível; cadastre à mão") e deixar as instruções técnicas só no TESTES.md.

### 1.4 Subtítulo com letra maiúscula errada
"Planta, Rotinas **E** Pendências", "0 Receitas **No** Caderno", "0 Peças · 0 Looks": o estilo põe a primeira letra de cada palavra em maiúscula. **Proposta:** só a primeira letra da frase.

---

## 2. Informação repetida (dá para tirar)

1. **Aniversários em 3 lugares dentro de Pessoas e mais 1 fora:** a aba "Aniversários", o cartão "Próximos aniversários" no mural e o selo "18 dez" no card, além da Agenda.
   → Tirar a aba e deixar o cartão com "ver o ano" abrindo uma janela. A Agenda continua avisando.
2. **Contagem por estado repetida em Livros, Filmes e Jogos:** aba "Lendo" + faixa "LENDO AGORA · 0 livros" + números grandes com os 4 estados.
   → Um número pequeno ao lado de cada aba ("Lendo 3") e mais nada.
3. **Mercado em dois caminhos com nomes diferentes:** "Compras" na barra do iPhone e "Mercado", aba dentro de Casa/Pendências.
   → Um nome só (**Compras**) e um item próprio no menu do PC.
4. **Pessoas dentro de Finanças:** a aba "Pessoas" (quem te deve / a quem você deve) usa nomes em texto, separados do módulo Pessoas.
   → Na etapa 7 (Pluggy), ligar ao cadastro de Pessoas e renomear para **"A receber"**.
5. **Wishlist × Finanças:** "sem caixinha em Finanças" aparece como número grande vazio.
   → Mostrar a caixinha só quando existir; senão, um link discreto "ligar uma caixinha".
6. **Vencimentos em dois lugares com sentidos diferentes:** Documentos > Vencimentos (validade de documento) e Finanças (contas a pagar).
   → Renomear em Documentos para **"Validades"**.

---

## 3. Página por página

### Casa (hoje "Pendências")
- Bom: planta 3D/2D, rotinas e pendências lado a lado.
- O botão do topo muda de nome conforme a aba ("+ Pendência", "Adicionar"). Fixar "+ Adicionar" com um menuzinho (Pendência / Rotina / Item de compra).
- No iPhone a planta ocupa a tela inteira antes das pendências. Pendências deveriam vir primeiro, com a planta embaixo.

### Finanças
- **10 abas** (Painel, Transações, Cartão, Orçamento, Fixas, Metas e dívidas, Pessoas, Relatórios, Simulador, Contas): é o ponto mais poluído do sistema. No iPhone corta em "Orç…".
- Proposta para a etapa 7, junto com o Pluggy, para não mexer duas vezes:
  **Painel · Transações · Planejar** (Orçamento, Fixas, Metas, Dívidas) **· Relatórios**. Cartão vira filtro de Transações; Simulador vai para dentro de Planejar; Contas vai para um ícone de engrenagem; Pessoas vira "A receber" dentro de Painel.
- "R$ 0 POR DIA" gigante com conta vazia: mostrar o cartão "Comece cadastrando…" sozinho até existir conta.

### Pessoas
- 5 abas: **Revisar** e **Importar** são tarefas de uma vez só; vão para um menu "⋯". Ficam Pessoas e Árvore.
- "visto sem encontro anotado" soa estranho → "nenhum encontro anotado".
- Filtro "Todos / amigos" + "Procurar" + título do grupo "amigos" repetem o grupo. Juntar em uma linha de filtros com a busca.

### Receitas
- Bom e limpo. Só o subtítulo (item 1.4) e o nome no menu.

### Guarda-roupa
- O título "ARMÁRIO" é o nome da aba, não da página (item 1.2).
- O armário 3D fechado ocupa metade da tela sem mostrar nada útil quando vazio. Com o armário vazio, mostrar só "Cadastre suas peças".

### Documentos
- Modelo B (item 1.1). A faixa "CARTEIRA · 0 / 0 / 0" repete a aba.
- "Sem senhas aqui" no texto vazio: bom aviso; manter só ele.

### Wishlist
- Os 3 quadrados de número ("0 na lista", "—", "0 baixaram de preço") com lista vazia: esconder até ter item.

### Diário
- Bom (caderno). O aviso de sincronização ("Entre de novo para sincronizar…") ocupa o topo inteiro; virar um ícone de nuvem com o aviso no toque.

### Notas
- Mesmo aviso de sincronização no topo (igual ao Diário).
- "+ Caderno" é um quadrado vazio grande; virar botão pequeno ao lado da busca.

### Treino
- Modelo C (item 1.1). 6 abas, e "Novo treino" é uma ação, não uma aba: vira botão no topo. "Exercício" só faz sentido ao abrir um exercício: sai das abas.
- O aviso "Hevy ainda não está ligado" fala de TESTES.md (item 1.3).

### Lugares
- 4 abas: **Importar** vai para "⋯". No iPhone a última aba corta ("Imp…").
- Filtros em duas fileiras no iPhone (estado + tipo). Juntar num seletor "Tipo".

### Livros · Filmes · Música · Jogos
- Modelo B e contagem repetida (itens 1.1 e 2.2).
- Os quatro têm o mesmo esqueleto (cena 3D, grade de capas, detalhe). Dá para tirar a faixa colorida e deixar a cena 3D como o "cartão do topo" de cada um.
- Música: "Conectar o Spotify" aparece no meio da página; vira um chip discreto no topo.

---

## 4. iPhone

- **Abas cortadas** em Finanças, Pessoas, Lugares e Treino: as abas não cabem e o fim some sem indicar que há mais. Com o corte do item 3 (no máximo 4 abas) resolve; onde ainda não couber, rolar com uma sombra na borda.
- **Botão "+" solto em linha própria** (Documentos, Livros, Pessoas, Lugares): ocupa uma linha inteira. Já existe o "+" colorido no meio da barra de baixo; o botão do topo pode virar só um ícone ao lado do título.
- **Barra de baixo:** Compras, Agenda, +, Finanças, Tudo. Ok. Com a Agenda redonda, sugiro manter.

## 5. Menu do PC
- 17 itens; em tela de 900 px de altura, "Mundo" fica cortado embaixo e precisa rolar.
- Com os nomes do item 1.2 e "Compras" como item próprio, ficaria assim:
  - **Hoje:** Agenda
  - **Casa:** Casa, Compras, Receitas, Guarda-roupa, Documentos
  - **Dinheiro:** Finanças, Wishlist
  - **Eu:** Diário, Notas, Treino
  - **Cultura:** Filmes e séries, Música, Livros, Jogos
  - **Mundo:** Pessoas, Lugares
- Diminuir um pouco o espaço entre os grupos para caber sem rolar.
- "Roteiro de testes" e "Programas" só aparecem na busca; ok.

---

## Ordem sugerida
1. **Consistência** (itens 1.1 a 1.4): topo único em todas as páginas, nomes iguais ao menu, textos técnicos fora. Maior ganho visual, risco baixo.
2. **Cortes de abas e repetições** (seção 2 e Pessoas, Treino, Lugares, Cultura).
3. **iPhone** (seção 4): sai quase de graça depois dos passos 1 e 2.
4. **Finanças**: na etapa 7, junto com o Pluggy.
