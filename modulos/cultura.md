# Cultura (três módulos separados)
Mesma estrutura nas quatro páginas (Filmes, Livros, Jogos, Música), sem 3D: destaque do que está em andamento, fileiras de capas com "Ver tudo", Abandonei recolhido no fim. Abas Minha lista e Descobrir (Música tem também Trocas). Um campo de busca só; cadastrar à mão e importar no menu "…". Detalhe em janela grande. Cor vinda das capas.
"Quem indicou" opcional (Pessoas), sem tela própria.
Detalhe: painel lateral no PC, folha no iPhone (`painel.tsx`). Estado num botão, bloco próprio de cada tipo no alto, "+ Pessoa", comentário; o resto no "…".
Descobrir: um campo só com etiquetas prontas; fileiras com formato próprio (`descobrir-fileiras.tsx`), algumas fixas e as outras em rodízio por dia. Na Música tudo vem do Spotify e parte do que se ouve lá (`lib/spotify-gosto.ts`); o Deezer só diz quem se parece com quem; o pop vem da lista de artistas em `lib/pop.ts`. Pessoas nunca vão para a IA.
## Filmes e Séries
- Assisti com quem (`com_quem`): perguntado ao terminar; aparece na ficha da pessoa em "Vocês viram juntos".
- TMDB; quero ver/vendo/vi/abandonei, episódios, nota, comentário, streaming, aviso de episódio.
- Importar histórico do Letterboxd. Usa Stremio e Prime (Stremio a verificar).
- Fileira de próximos episódios.
## Música
- Spotify Premium (principal); YouTube Music pouco usado.
- Álbuns para ouvir, com nota; músicas avulsas; sem podcasts; abrir no serviço.
- Player global: filete embaixo (some para uma pílula no PC; fica acima do menu no iPhone) e tela cheia com capa, letra acompanhando (LRCLIB), fila e aparelho. O que é fixo embaixo desconta `var(--som)`.
- Destaque e player mostram o que toca ou a última música ouvida no Spotify, mesmo parado.
- Trocas: destaque com o que falta ouvir e fileiras; o link do amigo (`/r/[token]`) usa a mesma tela.
## Livros
- Quero ler/lendo/lido/abandonei, página, nota, citações com foto, físico/digital; dados por título/ISBN.
- Sem empréstimo e sem meta anual.
- Citações em fileira. Sem capa real, capa desenhada.
## Dados
Título, episódio, álbum/faixa, livro, citação, indicação.
