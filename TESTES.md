# Checklist de testes (depois do app inteiro)

Decisão de 05/12/2026: os testes ficam para o fim, módulo a módulo, depois de todas as fases construídas.
Cada fase nova acrescenta aqui a sua seção. Ao testar, marque `[x]` e anote o que estranhar com o número do item.

## Para buscar antes de testar (tudo de todas as fases)
Lista única do que só você pode juntar. Marque aqui; os detalhes estão na seção de cada fase (número entre parênteses). **Comece pelo que demora a chegar.**

Peça já (demoram dias):
- [ ] **Instagram:** pedir "Baixar suas informações" em formato JSON (Fase 6, item 1).
- [ ] **Facebook:** pedir "Baixar suas informações" em formato JSON (Fase 6, item 1).
- [ ] **Google Takeout:** pedir "Mapas (seus lugares)" / lugares salvos (Fase 6, item 1).

Arquivos para exportar:
- [ ] **Contatos** do iPhone e/ou Google em .vcf (Fase 6, item 1).
- [ ] **Extrato e fatura** de Nubank, Bradesco e Santander em OFX ou CSV (Fase 2, item 4).
- [ ] **Letterboxd:** exportar o histórico (zip de CSVs): letterboxd.com › Settings › Data › Export your data (Fase 7, item 1).

Dados para cadastrar no app:
- [ ] **Finanças:** saldo de hoje de cada conta, VR (recarga 360 no dia 1), saldo da caixinha do Nubank; salário e contas fixas/assinaturas com dia de vencimento; cartões com fechamento, vencimento e limite (Fase 2, itens 1 a 3).
- [ ] **Casa:** a data da última vez de cada uma das 7 rotinas e o cômodo de cada (Fase 3, item 2).
- [ ] **Estoque:** o que tem em casa agora, com validade, para testar o estoque (Fase 3, itens 11 e 12).

Fotos e links para ter à mão:
- [ ] **Roupas:** umas 8 fotos da internet no iPhone (camisa, camiseta, calça, bermuda, tênis, sapato, jaqueta, relógio, perfume), de preferência com fundo liso (Fase 4, item 1).
- [ ] **Receitas:** foto de uma página de livro ou caderno de receitas; os 4 links de teste já estão no item 13 da Fase 3.
- [ ] **Wishlist:** 2 ou 3 links de produtos que você quer (Electrolux, Mercado Livre, Shopee) e 1 item sem link, com foto (Fase 6, item 17).
- [ ] **Documentos:** separe os documentos reais para cadastrar (identidade, CNH, contrato, garantias…) e a data de vencimento de cada (Fase 7).

Contas e chaves (nunca colar em chat; eu guio onde pôr):
- [ ] **Hevy:** gerar a API key (Hevy › Settings › Developer) e pôr em `HEVY_API_KEY` na Vercel e no `.env.local`; nunca no chat (Fase 7, item 4).
- [ ] **TMDB:** criar a conta e pedir a chave de uso pessoal; pôr o "Token de Acesso de Leitura da API" em `TMDB_TOKEN` (Fase 7, item 2).
- [ ] **Spotify:** criar o app no painel de desenvolvedor, pôr `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` e conectar a conta em Música; reconectar a cada 6 meses (Fase 7, item 3).
- [ ] **Google Drive:** nada a escolher: o app cria a pasta "Nucleus documentos" sozinho com o acesso que já existe (Fase 7, item 5).
- [x] **Stremio:** sem API oficial estável; fica fora. Stremio e Prime entram só como campo "streaming" (decidido em 06/12).

Aparelhos:
- [ ] **iPhone** com iOS 18.4 ou mais novo (tela acesa no modo cozinha, Fase 3, item 16), app instalado pela tela de início, e as permissões de notificação ligadas.
- [ ] Abrir o app com internet no PC e no iPhone antes dos testes sem internet (Fase 5, item 1).

## Fase 1: Agenda e Tarefas
1. [ ] Lembrete de evento e de tarefa com hora chega na hora certa (notificação no iPhone).
2. [ ] Editar evento recorrente: "só este" e "todos".
3. [ ] Convites do Google Agenda aparecem e respondem.
4. [ ] Arrastar tarefa na grade (PC).
5. [ ] Linguagem natural em casos reais ("dentista terça 15h", "pagar luz dia 10").
6. [ ] Troca de página no iPhone está rápida.

## Fase 2: Finanças
Antes de testar, cadastre:
1. [ ] **Contas:** saldo de hoje em cada conta corrente; VR (tipo Vale-refeição, recarga 360 no dia 1); caixinha do Nubank (tipo Poupança / caixinha) com o saldo.
2. [ ] **Fixas:** salário (tipo Renda), contas fixas e assinaturas com o dia de vencimento.
3. [ ] **Cartões:** datas de fechamento, vencimento e limite (Santander só se voltar a usar).

Leva (a): importação e lançamento
4. [ ] Exportar extrato e fatura de Nubank, Bradesco e Santander (OFX/CSV) e importar; importar **o mesmo arquivo duas vezes** não duplica.
5. [ ] Compra parcelada aparece parcela a parcela nas faturas certas.
6. [ ] Sem categoria cai na Revisão; corrigir com "lembrar" vira regra e aplica às parecidas.
7. [ ] Lançar pelo "+" ("mercado 87,50 nubank ontem") e pelo Atalho "Gasto".
8. [ ] Automação da Carteira: na primeira compra por aproximação, o gasto entra (texto original nas Notas); se não entender, chega "Gasto não lançado".
9. [ ] Confirmar o dia do salário no aviso do topo; o mês financeiro começa nele.
10. [ ] Lembrete das 21h chega só em dia sem lançamento.

Levas (b) e (c)
11. [ ] **Painel:** o "por dia" e o "até o salário de…" fazem sentido; tocar num dia do "dia a dia" abre o que entrou e saiu.
12. [ ] **Orçamento:** limite em 2 ou 3 categorias; tubos e selos (Tranquilo / Atenção / Passou); tocar no tubo filtra as transações.
13. [ ] **Transações:** "É conta fixa" / "É assinatura" / "É meu salário" numa transação; "Dividir com" aparece em Pessoas.
14. [ ] **Fixas:** "paga este mês" / "a pagar" certos; fluxo previsto de 60 dias.
15. [ ] **Metas e dívidas:** meta ligada à caixinha mostra o progresso; dívida mostra quanto economiza quitando.
16. [ ] **Pessoas:** anotar, acertar, desfazer, ver acertados.
17. [ ] **Simulador:** "notebook 4.800 em 10x", ver o veredito; 2º cenário à vista para comparar; salvar.
18. [ ] **Relatórios:** tocar num mês e numa categoria; baixar o CSV e abrir no Excel (acentos certos).
19. [ ] **Início:** cartões "Posso gastar", "Próxima conta" e VR.
20. [ ] **Agenda:** camada "Contas" mostra faturas, fixas e salário nos dias certos; desligar a camada some com eles.
21. [ ] **VR:** a recarga entra sozinha no dia 1.
22. [ ] **Alertas das 9h:** fatura (2 dias antes e no dia), fixa na véspera, orçamento 80%/100%, assinatura mais cara, gasto fora do padrão; desligar em Agenda > camadas.
23. [ ] Backup inclui as tabelas novas (abrir o arquivo do Drive).

## Fase 3: Casa, Receitas e estoque
Antes de testar, no computador:
1. [ ] **Planta fixa:** os 8 cômodos aparecem na divisão desenhada (sem editor); cada um liga ao cadastro pelo nome (um cômodo apagado fica cinza).
2. [ ] **Rotinas:** as 7 combinadas já vêm criadas, sem cômodo e como "nunca feitas" (atrasadas). Abrir cada uma: ligar ao cômodo e, em "Fiz em outro dia", marcar a última vez.

Leva (a): Casa
3. [ ] Cômodo acende (âmbar) com rotina atrasada ou pendência; hachurado quando a rotina vence logo; tocar filtra a lista.
4. [ ] "Feita" recomeça o prazo; o histórico aparece no diálogo da rotina.
5. [ ] Pendência pelo "+" (tipo Pendência) e pela Casa: a fazer / aguardando / feito; "quem resolve" e prazo.
6. [ ] Pendência com prazo e rotinas aparecem na Agenda (camada Casa) e no Início; desligar a camada some com elas.
7. [ ] Busca acha pendências e receitas.
8. [ ] Aviso das 9h da Casa (rotina atrasada, o que vence no estoque); desligar em Agenda > camadas > notificações.

Leva (b): Mercado e estoque
9. [ ] "+" tipo Mercado: "2 leite, banana, sabão em pó" cai em corredores certos; trocar o corredor de um item e ver que ele lembra na próxima vez.
10. [ ] **Sem internet no iPhone:** abrir Casa > Mercado uma vez com internet; depois, modo avião, abrir o app pelo ícone, ir a Casa > Mercado e marcar itens; voltar a internet e conferir que as marcações subiram (aviso "Enviando…").
11. [ ] "Guardar no estoque": lugar e validade sugeridos, "Não guardar" para limpeza; somar ao item que já existe.
12. [ ] Estoque: +/−, Acabando e Acabou mandam para a lista (uma vez só); "Vencendo" e o cartão do Início.

Leva (c): Receitas e cardápio
13. [ ] Importar de **site** (receita marcada vem sem IA, com foto), **YouTube** (link de vídeo de receita), **Instagram** (os 2 reels: se não ler, colar a legenda ou prints) e **foto** de livro/caderno. Sempre abre a revisão antes de salvar; dúvidas da IA aparecem em "Confira".
    - Site: https://www.tudogostoso.com.br/receita/31593-pudim-de-leite-condensado.html
    - YouTube: https://www.youtube.com/watch?v=uTDuchZ7XPE
    - Instagram: https://www.instagram.com/reel/DfAaFhrRTf-/ e https://www.instagram.com/reel/DeIH8fehil6/
14. [ ] Atalho "Receita no Nucleus" (Compartilhar) com site e YouTube também; entra em Caderno > "Para revisar".
15. [ ] Porções +/− recalculam; ingrediente que falta aparece como "falta"; o que vence em 3 dias fica âmbar; "Faltantes para a lista".
16. [ ] **Modo cozinha no iPhone:** a tela não apaga (aparece "tela acesa"; precisa iOS 18.4 ou mais novo); timer do passo toca/vibra no fim; sair e voltar ao app mantém a tela acesa.
17. [ ] "Cozinhei": baixa no estoque (conferir o que fica), zerou vai para a lista; lote com sobras preenche os próximos almoços/jantares livres e entra no estoque como "(lote)".
18. [ ] Semana (lousa): receita / sobra / delivery / fora, refeição extra com hora, "Comi" risca; aparece na Agenda (camada Refeições) e no Início no horário.
19. [ ] "Montar minha semana": só usa receitas do caderno, prioriza o que vence; revisar e "Pôr na lousa".
20. [ ] "O que dá para fazer": no caderno e pelo botão do Estoque "O que fazer com eles".
21. [ ] Favorita, Quero testar, nota, observações, "Já fiz" (histórico).
22. [ ] Backup inclui as tabelas novas.

## Fase 4: Guarda-roupa
Antes de testar:
1. [ ] **Fotos de teste:** salve no iPhone umas 8 fotos de roupa da internet (camisa, camiseta, calça, bermuda, tênis, sapato, jaqueta, relógio, perfume), de preferência com fundo liso.
2. [x] **Atalho "Peças no Nucleus"** criado (passo a passo na sessão), usando a mesma chave dos outros Atalhos.

Leva (a): armário e peças
3. [ ] Atalho: escolher várias fotos nas Fotos › o fundo sai › cada uma chega ("Recebida. N para revisar").
4. [ ] No app: "N para revisar" › o Gemini sugere tipo, nome, cor, estação e ocasião; corrigir uma; apagar uma; "Salvar". Peça sem tipo não salva (fica âmbar).
5. [ ] "+ Peças": escolher fotos, tirar foto e **colar recorte** (nas Fotos, segurar a roupa › Copiar › colar no quadro tracejado; no PC, Ctrl V). Também pelo "+" (tipo Peça).
6. [ ] Rodas: arrastar cada roda troca a peça; "Girar" (ou barra de espaço) sorteia só entre as limpas; o cadeado segura a peça; a roda do lado troca entre Jaqueta, Acessório e Perfume e pode ficar vazia.
7. [ ] Suja (gota): sai do sorteio e da sugestão; "Roupa lavada" limpa todas. Precisa da migração 0057. Recorte: foto com fundo aparece sem fundo na revisão; ajustar quanto tirar; desligar "Sem fundo".
8. [ ] Peça: editar campos, favoritar, trocar foto, apagar. Busca (Ctrl K) acha a peça pelo nome ou pela cor.

Leva (b): looks
9. [ ] Montar look: tocar nas peças para pôr, arrastar, aumentar/diminuir e girar; nome, ocasião, favorito; salvar; editar de novo; apagar.
10. [ ] "Usei" (no look): dia, lugar em texto e ocasião; registrar de novo no mesmo dia troca o anterior.
11. [ ] Calendário: o dia mostra as peças usadas; tocar abre para editar; dia passado vazio deixa escolher um look; trocar de mês.

Leva (c): sugestão e uso
12. [ ] Rodas abrem na sugestão de hoje, com o motivo em uma linha: clima de São Paulo certo; ocasião pela agenda (ex.: evento "Plantão" → Trabalho; "Jantar" → Sair); chuva põe a jaqueta.
13. [ ] Mapa de cores: bolinha = já usado, contorno vermelho = hoje; tocar num quadro leva o par às rodas. No iPhone, Diário, Mapa e Peças sobem como folha.
14. [ ] "Usar hoje": registra e abre o 3D; arrastar gira a figura; trocar ocasião e lugar ali; "Tirar de hoje" desfaz.
15. [ ] Início: cartão "Look e clima" (ou "Look de hoje" depois de registrar).
16. [ ] Aviso das 7h com clima e look; desligar em Agenda › camadas › notificações ("Guarda-roupa").
17. [ ] Ficha da peça (tocar na peça do meio): nome, tipo, cor, vezes usada e última vez.
18. [ ] Backup: o arquivo baixado tem `pecas`, `looks` e `looks_usados`; no Drive, a pasta "Nucleus backups/guarda-roupa" recebe as fotos (até 40 por dia, depois do primeiro backup).

## Fase 5: Diário e Anotações
Antes de testar:
1. [ ] Abrir o app com internet no PC e no iPhone (app instalado) e esperar o selo "Sincronizado" no Diário.

Leva (a): Diário
2. [ ] Escrever 2 ou 3 registros no dia; a hora entra sozinha e dá para mudar; mudar o dia de um registro; apagar um.
3. [ ] Ditar pelo microfone do teclado do iPhone.
4. [ ] Fotos: tirar e escolher da galeria; aparecem no outro aparelho; tirar uma.
5. [ ] Humor: escolher, trocar e desmarcar. Escrever depois da meia-noite (antes das 4h) cai no dia anterior.
6. [ ] "O que aconteceu": compromisso, tarefa feita, refeição, rotina/pendência feita e look do dia aparecem na ordem da hora; ocultar e mostrar.
7. [ ] "Há um ano": criar um registro e mudar o dia dele para um ano atrás; aparece na página de hoje e no Início.
8. [ ] Calendário por humor: cores certas, trocar de mês, tocar num dia abre a página.
9. [ ] Retrospectiva: números, quadradinhos do ano, "Dias para reler" e fotos.
10. [ ] Busca do Diário (lupa) e Ctrl K acham o texto.
11. [ ] "+" no iPhone estando no Diário abre a captura rápida; no "+" de outras telas há o tipo "Diário".

Leva (b): Notas
12. [ ] Criar caderno, renomear, apagar (as notas ficam sem caderno).
13. [ ] Editor no PC e no iPhone: Enter, Backspace no começo da linha, "# ", "- ", "1. ", "[] ", "> ", "---", "/" e a barra de baixo (negrito, itálico, foto, subir, descer, apagar).
14. [ ] "@": citar evento, tarefa, receita, peça, nota e um dia; tocar na citação abre o item.
15. [ ] Fixar, mover de caderno, buscar no texto, apagar nota.

Leva (c): Artigos
16. [ ] Mudar de etapa (guarda versão sozinho), "Guardar versão", ver e restaurar uma versão.
17. [ ] Modo foco, contagem de palavras, referências.
18. [ ] Exportar Word (abrir no Word ou Google Docs: acentos, título, negrito), Markdown e PDF (no PC e no iPhone app instalado: a impressão abre e sai só o artigo).

Sem internet
19. [ ] iPhone: abrir o app com internet uma vez; ligar o modo avião, fechar o app, abrir pelo ícone, ir a Diário: escrever, pôr foto, humor; criar uma nota em Notas. Fechar, abrir de novo (tudo continua lá). Religar a internet com o app aberto: vira "Sincronizado" e aparece no PC.
20. [ ] Conflito: sem internet, editar a mesma nota no iPhone e no PC com textos diferentes; ao sincronizar, ficam as duas (uma marcada "(cópia)").
21. [ ] Backup inclui `dias`, `registros`, `cadernos`, `notas`, `artigos`, `versoes`, `anexos`; no Drive, a pasta "Nucleus backups/diario" recebe as fotos (depois da tarefa diária).

## Fase 6: Pessoas, Lugares e Wishlist
Antes de testar:
1. [ ] Exportar os contatos em .vcf, os salvos do Google Maps (Google Takeout) e, quando chegarem, os arquivos do Instagram e do Facebook (formato JSON).

Leva (a): Pessoas
2. [ ] "+ Pessoa" só com o nome; depois completar foto, apelido, grupo, aniversário (com e sem ano) e gostos.
3. [ ] Mural por grupos com polaroids; filtro e busca.
4. [ ] Aniversários: destaque do próximo, os três meses seguintes e o ano; Agenda mostra e abre a ficha; aviso às 9h no dia.
5. [ ] "Tirar o aniversário" pela Agenda não apaga a pessoa. Os aniversários cadastrados antes continuam lá.
6. [ ] "Nos vimos", lembrete em dias e o quadro "Faz tempo".
7. [ ] Presentes (ideia › já dei), ligações, pai/mãe e a Árvore.
8. [ ] Importar .vcf, Instagram e Facebook: marcar só alguns; quem já existe só é completado; acentos certos.
9. [ ] "Nomes escritos soltos": conferir o que foi reconhecido (tarefas, a receber/pagar, looks), escolher os outros e ligar. O texto antigo continua.
10. [ ] Linha do tempo: encontro, visita, evento, tarefa, acerto, diário e indicação.

Leva (b): Lugares
11. [ ] "+ Lugar": "Procurar endereço", "Marcar no mapa" e colar um link do Google Maps (longo e curto).
12. [ ] Mapa no PC e no iPhone, claro e escuro; selo cheio e tracejado; filtros.
13. [ ] "Fui aqui" com data, companhia, comida, nota e foto; conta como "visto" na pessoa.
14. [ ] Sorteio com filtros; "Sortear outro" não repete.
15. [ ] Passaporte enche por mês.
16. [ ] Importar CSV de lista e "Saved Places.json"; "Localizar" os sem ponto.

Leva (c): Wishlist
17. [ ] "+ Item" colando um link (Electrolux preenche; Mercado Livre e Shopee pedem à mão) e sem link, com foto.
18. [ ] Várias lojas, favorita, histórico (a partir do 2º dia), etiqueta destacada quando baixa e aviso no iPhone.
19. [ ] "Ainda quero?" depois de 60 dias; caixinha (conta Poupança/caixinha em Finanças).
20. [ ] "Simular compra" abre o simulador com o item.
21. [ ] "Comprei": vai ao arquivo sem lançar em Finanças; roupa com foto vai para "para revisar" no Guarda-roupa.

Ligações
22. [ ] Ctrl K acha pessoas, lugares e itens; "+" tem Pessoa, Lugar e Wishlist; "@" nas notas cita os três.
23. [ ] Diário › "O que aconteceu" mostra visitas e encontros.
24. [ ] Backup inclui as tabelas novas; no Drive, a pasta "Nucleus backups/mundo" recebe as fotos.

## Fase 7: Cultura, Treino e Documentos
Antes de testar (nesta ordem; o app avisa na tela quando falta cada chave, e o resto funciona):
1. [ ] **Banco:** rodar `supabase/migrations/0010_cultura_treino_docs.sql` no Supabase (o Claude copia o SQL e passa o link) **antes** de publicar.
2. [ ] **TMDB:** em themoviedb.org, crie a conta › Configurações › API › peça a chave de uso pessoal (não comercial). Copie o **Token de Acesso de Leitura da API** (começa com `eyJ`) para `TMDB_TOKEN` na Vercel (Settings › Environment Variables) e no `.env.local`. Redeploy.
3. [ ] **Spotify** (precisa de Premium na sua conta): em developer.spotify.com/dashboard › Create app; em "Redirect URIs" ponha `https://nucleus-sv1r.vercel.app/api/spotify/callback`; marque "Web API". Copie o Client ID e o Client secret para `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET`. Redeploy. Em Música, "Conectar". O acesso vale 6 meses; o app avisa na tela quando estiver acabando. Se o Premium vencer, o Spotify para de responder.
4. [ ] **Hevy:** Hevy › Settings › Developer › gerar a API key (conta Pro). Cole em `HEVY_API_KEY` (Vercel e `.env.local`), nunca em chat. Redeploy. Em Treino, "Sincronizar".
5. [ ] **Drive:** já conectado (backup). A pasta "Nucleus documentos" nasce no primeiro arquivo enviado; nada a escolher.
6. [ ] **Atalho "Documento no Nucleus"** (opcional; sem ele, o botão de arquivo do próprio app também digitaliza): no app Atalhos, novo atalho com 1) "Digitalizar documentos", 2) "Obter conteúdo de URL": URL `https://nucleus-sv1r.vercel.app/api/documentos/atalho`, método POST, corpo Formulário com o campo **arquivo** = o resultado da digitalização e (opcional) **nome**, cabeçalho `Authorization` = `Bearer ` + a chave de Ajustes, 3) "Mostrar resultado". Ligue "Mostrar na Tela de Início" se quiser.

Leva (a): Filmes e séries
7. [ ] "+ Filme ou série": buscar no TMDB, adicionar como Quero ver / Vendo / Vi; pôster aparece. Sem a chave: cadastrar à mão.
8. [ ] Abrir um título: estado, nota (estrelas), comentário, streaming, elenco, sinopse e "Disponível agora no Brasil" (com a nota de crédito ao TMDB e ao JustWatch).
9. [ ] Série: marcar episódios, "Vi o próximo", mudar temporada; "Próximo episódio" aparece.
10. [ ] Aviso de episódio novo no iPhone às 9h (série em "Vendo" com episódio saindo no dia; a conferência do TMDB roda todo dia de manhã). Cartão "Episódio novo" no Início.
11. [ ] Em cartaz, Quero ver, Vi (parede) e Abandonei; filtro Filmes/Séries e busca.
12. [ ] Importar o Letterboxd: escolher o `.zip` (ou os CSVs), "Casar com o TMDB", conferir os "sem par", importar. Rodar de novo não duplica nem muda quem já está.
13. [ ] "Quem indicou" e "Indiquei para" ligam a pessoas; aparecem na linha do tempo da pessoa.

Música
14. [ ] "+ Álbum ou música": buscar no Spotify (até 10 resultados), guardar álbum (Para ouvir / Ouvi) e música avulsa. Sem a chave: cadastrar à mão.
15. [ ] Prateleira: tocar numa capa a põe no toca-discos; "Abrir no Spotify" abre o app no iPhone; "Ouvindo" faz o disco girar.
16. [ ] "Nota e estado" muda a nota e a fila; álbum do YouTube Music abre a busca dele no YouTube Music.
17. [ ] "Da minha biblioteca do Spotify": traz os álbuns salvos que faltam, com os que você marcar.

Livros
18. [ ] "+ Livro": buscar por título e por ISBN (capa e páginas vêm da Open Library, com o Google Books de reserva); Físico/Digital.
19. [ ] Lendo: mudar a página atual; a barra e a porcentagem andam; ao marcar "Lido" a página vira o total e a data fica no Diário.
20. [ ] Citação com foto: tirar a foto, "Ler o texto da foto" (Gemini, só a foto da página), revisar e guardar; ver em Citações.
21. [ ] Trocar a capa por uma foto sua.

Leva (b): Treino
22. [ ] Com a chave: "Sincronizar" traz o histórico do Hevy (a primeira vez pode demorar); depois só o que mudou.
23. [ ] Semana: números grandes, mapa do corpo (frente e costas) acendendo conforme as séries, lista de músculos e os 7 dias; setas mudam a semana.
24. [ ] Histórico: calendário do mês, volume por semana, lista; abrir um treino mostra os exercícios e séries.
25. [ ] Exercício: gráfico da carga, recorde (maior peso; 1RM estimado), últimas vezes e lista de recordes. Ctrl K acha um exercício.
26. [ ] Treino aparece na Agenda (camada "Treino") e em Diário › O que aconteceu, na hora certa.
27. [ ] Apagar um treino no Hevy e sincronizar: ele some do app. Nada do que você faz no Nucleus altera o Hevy.

Leva (c): Documentos
28. [ ] "+ Documento" só com o nome; depois número, categoria (as 6 iniciais e novas), vencimento e avisos (60, 30, 7 por padrão; mude à vontade).
29. [ ] Carteira: marcar "Mostrar na carteira" (RG, CPF, CNH, cartões): o cartão inclina com o dedo/mouse e "Copiar" leva o número em um toque (o aviso confirma).
30. [ ] Anexar arquivo: foto, PDF ou "Digitalizar Documentos" (no iPhone: botão de arquivo › Arquivos › menu › Digitalizar). Vai para a pasta "Nucleus documentos" no Drive. Acima de 4 MB: guardar no Drive e colar o link.
31. [ ] "Abrir" mostra o arquivo; "Compartilhar" abre a folha do iPhone com o arquivo; "Tirar" manda o do Drive para a lixeira.
32. [ ] Fichário (por categoria) e Vencimentos (lista por data, faixas vermelha até 7 dias, laranja até 30, amarela até 60); filtro por categoria; "Sem vencimento" ao fim.
33. [ ] Aviso no iPhone às 9h nas faixas 60/30/7 (cadastre um documento vencendo daqui a 6 dias para ver); vence hoje e venceu também avisam; cada faixa avisa uma vez só.
34. [ ] Agenda mostra o vencimento (camada "Vencimento de documentos"); cartão "Documento a vencer" no Início.
35. [ ] Atalho "Documento no Nucleus" (se criado): digitaliza e o documento novo aparece em Documentos, para completar.

Ligações
36. [ ] Ctrl K acha título, álbum, livro, documento (só pelo nome) e exercício; "+" tem Filme/série, Música, Livro e Documento; "@" nas notas cita filmes, álbuns e livros.
37. [ ] Início: cartões de último treino, episódio novo, lendo, ouvindo e documento a vencer (aparecem só com dados).
38. [ ] Diário › O que aconteceu mostra treino, filme/série visto, álbum ouvido e livro terminado.
39. [ ] Backup inclui as tabelas novas; no Drive, "Nucleus backups/mundo" recebe as fotos de capas e citações; os arquivos dos documentos ficam em "Nucleus documentos".
40. [ ] Camadas e avisos novos (Agenda › camadas): Treino, "Séries: episódio novo" ligam e desligam.

## Fase 8: Início completo e acabamento
Antes de testar: nada a buscar nem a rodar (sem migração nem chave nova). Basta publicar.
41. [ ] **Início, PC:** à esquerda a coluna "Hoje" (faixa azul): eventos, tarefas, refeições, casa, treino e vencimentos em ordem de hora; o que já passou aparece hachurado; o próximo tem contorno e "em N min"; "Sem hora" e "Amanhã" embaixo. À direita um painel por área, cada um com rótulo de cor e formato próprio. Confira que dá para ver onde um painel acaba e o outro começa.
42. [ ] **Início, painéis:** Dinheiro (R$ por dia, barras de gasto por dia com a linha do limite, conta próxima e VR), Casa e comida (número, fichas das refeições, etiquetas de validade; vermelha se vence hoje), Look e clima (mínima–máxima numa régua, chuva se ≥ 50%, peças), Eu (frase de há um ano, registros de hoje, treino de hoje), Cultura (semana com o dia do episódio novo, barra do livro, álbum), Pessoas e documentos (folha do aniversário, régua de 60 dias do documento). Cada painel some se não houver dado; clicar abre o módulo.
43. [ ] **Início, iPhone instalado:** uma coluna, o dia primeiro; nada cortado; claro e escuro.
44. [ ] **Início sem erro:** com a internet instável ou uma tabela vazia, o Início carrega o que der e some só o painel que falhou.
45. [ ] **Faixas das telas antigas:** Finanças, Casa, Receitas, Guarda-roupa, Diário, Notas, Pessoas, Lugares, Wishlist, Agenda e Tarefas têm a faixa de cor da área no alto com o título grande; abas, botões de mês e botão "+" continuam funcionando e legíveis (claro e escuro, PC e iPhone).
46. [ ] **Erro de tela:** se uma página falhar, aparece "Algo falhou" com "Tentar de novo" (difícil de provocar; só anote se aparecer).
47. [ ] Foco visível ao navegar com Tab nas telas principais.
48. [ ] **Roteiro /testes:** abre pelo banner azul do Início ou Ctrl K; Passou/Falhou/Pular guarda e avança; recarregar a página (e abrir no iPhone) mantém o progresso; "Copiar lista para a Fase 9" copia as falhas com as notas.
49. [ ] **Programas:** rodar `scripts/atalhos-programas.reg` uma vez; em Programas (menu Ajustes ou Ctrl K), os botões abrem o Lyra e a Trilha de Dados (permitir o aplicativo no navegador). Desfazer: `remover-atalhos-programas.reg`.

## Fase 9: Melhorias (velocidade, Agenda, Carteira, Revisar pessoas, Treino com IA)
Antes de testar: colar no Supabase (SQL Editor) o arquivo `supabase/migrations/0012_revisar_treino_atalho.sql` e rodar. O servidor agora roda em Portland (pdx1), ao lado do banco.
50. [ ] **Velocidade:** trocar de página e de aba no celular parece rápido (antes cada consulta cruzava o continente; agora ~50 ms). Em Finanças, trocar de aba e de mês é quase instantâneo depois que a tela abre; na Agenda, as setas e "Hoje" também.
51. [ ] **Agenda:** a Casa ocupa no máximo um item por dia ("Casa: N coisas (K atrasadas)"; com uma só, aparece o nome dela). O que já passou conta como hoje. Tocar abre a Casa.
52. [ ] **Contraste:** as setas da Agenda (e os outros botões de ícone) têm borda visível no claro e no escuro.
53. [ ] **Carteira:** seguir o passo a passo em Ajustes > Atalho do iPhone > "Como criar a automação da Carteira"; pagar algo por aproximação com Apple Pay; o gasto entra em Finanças e Ajustes mostra "Última chamada recebida". Se não aparecer nada lá, o iPhone não chegou a mandar (rever a automação).
54. [ ] **Pessoas > Revisar:** um cartão por vez; arrastar para a direita (ou →) mantém e não volta mais; para a esquerda (ou ←) apaga; "Desfazer" traz de volta o último apagado; quem tem aniversário/encontros/presentes/notas mostra o selo amarelo e vem por último; ao voltar para "Pessoas", o mural já está sem os apagados.
55. [ ] **Treino > Novo treino:** preencher e "Montar treino": a prévia mostra uma rotina por dia com séries, repetições e carga; "Gerar de novo" traz outra versão; as respostas voltam preenchidas ao reabrir.
56. [ ] **Treino > Mandar pro Hevy:** cria no Hevy a pasta "Nucleus · Mês Ano" com uma rotina por dia; abrir uma no Hevy e conferir exercícios, séries e cargas.
57. [ ] **Treino > Copiar prompt:** colar em outra IA (ChatGPT/Claude), colar a resposta em "Resposta de outra IA" > "Ler resposta": vira a mesma prévia e dá para mandar pro Hevy.

## Fase 10: Revisão de 14/12 · Etapa 1: Agenda nova
Antes de testar: nada a rodar (sem migração nem chave nova). Basta publicar. Abrir a Agenda uma vez com o Google conectado para as cores das agendas virem do Google (agora são as cores de verdade).
1. [ ] **Tela inicial:** abrir o Nucleus cai direto na Agenda (o Início saiu). No menu, a área Hoje tem só "Agenda". Endereços antigos (`/agenda`, `/tarefas`, links de notificação) levam para a Agenda.
2. [ ] **Barra do iPhone:** Compras (abre a lista do mercado), Agenda, +, Finanças, Tudo.
3. [ ] **Visões:** Dia, 4 dias (3 no iPhone), Semana, Mês e Programação; a semana começa no domingo (grade, mês e mini calendário). Trocar de visão é instantâneo; "Hoje" e as setas andam do tamanho da visão; no iPhone, deslizar para os lados troca de dia/semana.
4. [ ] **Criar arrastando (PC):** arrastar num horário vazio desenha o bloco e abre o balão: título, Evento/Tarefa, convidados, local; "Salvar" cria no Google (evento) ou no Nucleus (tarefa); "Mais opções" abre o diálogo completo com o horário já preenchido. Clicar num horário vazio cria 1 hora. Clicar na faixa "dia todo" ou num dia do mês cria de dia inteiro.
5. [ ] **Mover e esticar (PC):** arrastar um evento para outro dia/hora e puxar a borda de baixo muda no Google; aparece o aviso com "Desfazer", que volta como estava. Evento de quem organizou outra pessoa ou de agenda só de leitura não se move (aviso explica).
6. [ ] **Balão do item:** clicar num evento mostra hora, Meet, local (abre o mapa), convidados, lembrete, descrição, agenda e "Vai? Sim/Não/Talvez" nos convites. Lápis edita, lixeira apaga (evento que se repete pergunta "este ou todos" no diálogo), copiar duplica. Itens das camadas (treino, casa, contas…) têm o botão de abrir no módulo.
7. [ ] **Tarefas na Agenda:** tarefas com dia aparecem na grade com a bolinha de concluir; painel da direita com Atrasadas, Sem data e Concluídas, listas em fichas (+ Lista cria, lixeira apaga), estrela de importante, "Adicionar uma tarefa". Arrastar do painel para um dia/hora marca a tarefa; arrastar da grade para o painel tira a data.
8. [ ] **Painel da esquerda:** Criar (Evento/Tarefa), mini calendário, cartão "Hoje" com clima (máxima, mínima, chuva) e o look do dia (abre o Guarda-roupa), "Minhas agendas" do Google e as camadas do Nucleus (Tarefas, Aniversários, Treino, Contas, Casa, Refeições) ligando e desligando na hora.
9. [ ] **Cabeçalho:** previsão do tempo nos dias da semana; pesquisa (lupa ou `/`) acha eventos e tarefas de qualquer data; engrenagem tem conectar/sincronizar Google, aniversários e notificações; teclado (C, T, D, X, W, M, A, J/K, /, E, Delete, Esc, ?) funciona no PC.
10. [ ] **iPhone:** o menu (☰) abre o painel por cima; o botão de tarefas abre a gaveta de baixo; balões e avisos aparecem em baixo, acima da barra; nada cortado no claro e no escuro.

## Fase 11: Revisão de 14/12 · Etapa 2: Revisar Pessoas editável
Antes de testar: nada a rodar (sem migração). Basta publicar.
1. [ ] **Filtros:** em Pessoas > Revisar, as fichas no topo: "Não revisadas" (padrão), cada grupo e "Sem grupo", com a contagem. Um grupo ou "Sem grupo" traz também quem já foi revisado (os não revisados vêm antes).
2. [ ] **Nome:** tocar no nome vira campo; Enter confirma, Esc desfaz.
3. [ ] **Grupo:** os grupos existentes são botões; um toque escolhe, outro toque tira. "+ grupo" cria um novo, que já aparece como botão nos próximos cartões.
4. [ ] **Vínculos:** relação (sugere as que você já usa), pai e mãe (digitar o nome de quem já está no Nucleus) e ligações (tipo + com quem + "Ligar"; × desfaz). O botão mostra o resumo do que já tem.
5. [ ] **Mais campos:** aniversário, cidade, Instagram, foto e notas.
6. [ ] **Salvar e seguir:** com algo editado, o botão vira "Salvar e seguir →" (arrastar para a direita e → também salvam); sem edição continua "Manter →". Abrir a ficha da pessoa depois mostra tudo gravado (inclusive ligações e foto) e a Árvore usa o pai/mãe novos.
7. [ ] **Arrastar:** arrastar pela foto ou pelo fundo do cartão continua funcionando; arrastar dentro de um campo não move o cartão. Apagar e "Desfazer" seguem como antes.
8. [ ] **Erro:** sem internet, salvar mostra "não foi salvo" e o cartão volta para o começo da fila.

## Fase 12: Revisão de 14/12 · Etapa 3: Estoque e receitas
Antes de testar: colar no Supabase (SQL Editor) o arquivo `supabase/migrations/0013_estoque_receitas.sql` e rodar **antes** de publicar (sem ele o Estoque e as Receitas dão erro).
1. [ ] **Nota por QR:** Casa > Estoque > "Nota fiscal" > QR code: a câmera abre (no iPhone, permitir); apontar para o QR de um cupom de São Paulo traz a lista de itens. Se a Fazenda não responder, aparece o aviso para usar "Colar texto" ou "Foto da nota". "Foto do QR code" também funciona sem câmera ao vivo.
2. [ ] **Nota por texto:** abrir o QR no Safari, "Selecionar tudo", copiar, colar em "Colar texto" > "Ler itens".
3. [ ] **Nota por foto:** "Foto da nota" com 1 a 4 fotos do cupom: vêm só produtos e quantidades (nada de preço).
4. [ ] **Nomes limpos:** os nomes da nota viram nomes de despensa ("LT UHT ITAMBE INT 1L" → "Leite integral"), com "na nota: …" embaixo. Corrigir um nome e guardar; na próxima nota com o mesmo item, ele vem como "lembrado" com o seu nome.
5. [ ] **Revisão:** cada item com quantidade, tipo (Comida/Limpeza/Higiene/Casa), lugar (comida) e validade presumida com +3d, +1 sem, +1 mês; lixeira tira o item. "Tirar da lista do mercado o que bater" apaga da lista o que você comprou.
6. [ ] **Segundo estoque:** Estoque > "Limpeza e casa" mostra o armário de limpeza, higiene e casa (sem validade). Detergente, sabão, papel higiênico etc. caem lá sozinhos. No Mercado, "Guardar no estoque" também manda limpeza e higiene para lá.
7. [ ] **Validade rápida:** tocar num item de comida no estoque mostra "Validade +3d / +1 sem / +1 mês".
8. [ ] **Inventário:** "Inventário" > abas Geladeira, Congelador, Armário, Limpeza, Higiene; tocar no que tem (o que já está no estoque aparece "já tem"), "Outro item aqui" para o que faltar; "Conferir" leva à mesma revisão.
9. [ ] **Foto da prateleira:** escolher o lugar, fotografar; vem a lista do que o Gemini reconheceu para conferir e guardar.
10. [ ] **Mercado:** botão "Ler nota fiscal" ao lado de "Corredores".
11. [ ] **Adaptar pela quantidade:** numa receita, "Adaptar" > "Pela quantidade": "Tenho 300 g de frango" mostra as porções (ex.: 2,4) e tudo recalculado; "Usar agora" ajusta a página (com "×0,6" para voltar); "Salvar como minha versão" cria a receita nova com as quantidades.
12. [ ] **Trocar ingrediente:** tocar em um ou mais ingredientes (e/ou escrever um pedido, como "sem lactose") > "Adaptar": mostra o que mudou, a lista nova (itens novos marcados) e os passos; "Salvar como minha versão" abre a revisão.
13. [ ] **Minha versão:** a versão salva aparece no caderno, com "versão de …" no topo; a original mostra o link para a versão e não mudou. A foto da original vem junto se você não escolher outra.
14. [ ] **Capa do Instagram:** importar um reel/post de receita: a capa vira a foto. Se o Instagram bloquear (plano B), "Colar print" na revisão põe a foto copiada.

## Fase 13: Revisão de 14/12 · Etapa 4: Casa em 3D
Antes de testar: colar no Supabase (SQL Editor) o arquivo `supabase/migrations/0014_planta_moveis.sql` e rodar **antes** de publicar (sem ele as pendências não carregam).
1. [ ] **3D no PC:** Casa abre com o apartamento em 3D: paredes nas cores reais (sala verde-escura, escritório terracota, quarto azul, cozinha verde-sálvia com armário amarelo), móveis e Varanda/Quintal com mureta. Arrastar gira; roda do mouse dá zoom.
2. [ ] **2D no iPhone:** no celular abre a planta 2D (a mesma); o botão "3D" mostra o apartamento em 3D, girando com o dedo.
3. [ ] **Chão das rotinas:** cômodo com rotina atrasada fica com o chão vermelho, vencendo logo amarelo, em dia verde; sem rotina, sem cor.
4. [ ] **Alfinetes:** pendência aberta mostra um alfinete com o número sobre o cômodo (vermelho "A fazer", amarelo só "Aguardando"); tocar no alfinete filtra a lista.
5. [ ] **Pendência no móvel:** "Nova pendência" tem o campo "Móvel" (só os do cômodo escolhido); salvar com um móvel põe o alfinete em cima dele, e a lista mostra "Cômodo › Móvel".
6. [ ] **Móvel abre módulo:** tocar na geladeira mostra o cartão "Geladeira" com "Abrir Estoque de comida"; armário de limpeza abre o estoque de limpeza; guarda-roupa, arara e sapateira abrem o Guarda-roupa; aparador com vitrola abre Música; rack abre Filmes; estante abre Livros. "Pendência aqui" já vem com o móvel.
7. [ ] **Editar planta:** "Editar planta" abre o editor em tela cheia: arrastar cômodo, móvel, porta e janela; a alça amarela no canto do cômodo estica; painel com nome, medidas em cm, cor da parede e do piso, área externa; móvel com medidas, cor, altura do chão, "Ao tocar, abre", Girar, Duplicar, Apagar. "Desfazer" volta passos; "3D" mostra o rascunho em 3D.
8. [ ] **Planta certa:** a casa nasce do desenho que você fez no editor avulso (escritório, quarto e quintal colados no corredor; banheiro no fim do corredor; cooktop sobre a bancada). Ajustar o que faltar no "Editar planta" e "Salvar"; ao recarregar, continua igual.
9. [ ] **Cômodo novo/apagado:** "+ Cômodo" cria um retângulo; salvar faz ele aparecer no campo "Cômodo" das rotinas e pendências. Apagar um cômodo leva as rotinas e pendências dele para "Casa toda".
10. [ ] **Wishlist na planta:** "Da Wishlist" > escolher o item > medidas em cm > "Pôr na planta": aparece roxo e translúcido; arrastar para ver se cabe. Fora do editor, tocar nele mostra "Ver na Wishlist".

## Fase 14: Revisão de 14/12 · Etapa 5: Treino
Antes de testar: colar no Supabase (SQL Editor) o arquivo `supabase/migrations/0015_treino_rotinas_peso.sql` e rodar **antes** de publicar. Depois, "Sincronizar" uma vez para trazer as rotinas do Hevy.
1. [ ] **Rotinas do Hevy:** a aba "Rotinas" mostra as rotinas do Hevy agrupadas por pasta, com a letra A, B ou C ao lado.
2. [ ] **Plano ABC:** em "Rotinas", o cartão "Plano ABC" tem os dias (seg, ter, qui, sex), qual rotina é A, B e C e o horário na Agenda. "Salvar plano" guarda; se as letras foram adivinhadas pelo título, a aba Hoje avisa.
3. [ ] **Treino de hoje:** a aba "Hoje" abre com o treino do dia em destaque, a faixa dos próximos 7 dias (A, B, C girando, pulando os dias já feitos) e a lista de exercícios com a última vez.
4. [ ] **Progressão:** cada exercício mostra a carga sugerida (subir 2,5 kg, ou 2 kg em halter, quando bateu as repetições em todas as séries; senão manter).
5. [ ] **Trocar só hoje:** o botão de troca lista substitutos do mesmo músculo, só com os aparelhos marcados, os já feitos primeiro; "Sugira outros (IA)" traz mais; a busca procura no catálogo. Trocado, aparece "no lugar de X · só hoje"; desfazer volta. No dia seguinte, some.
6. [ ] **Academia 3D:** os aparelhos aparecem em 3D; os do treino de hoje acendem em laranja com o número de exercícios; tocar num aparelho mostra histórico, recorde e evolução dos exercícios dele.
7. [ ] **Aparelhos:** em "Rotinas", desmarcar um aparelho e "Salvar aparelhos": some da academia 3D e dos substitutos.
8. [ ] **Editar rotina:** abrir uma rotina, mudar nome, ordem, séries (tipo, kg, reps ou faixa "8-10"), descanso, trocar/tirar/adicionar exercício e "Salvar no Hevy": no app do Hevy a rotina aparece igual.
9. [ ] **Metas por músculo:** na aba "Semana", "Meta de séries por músculo" mostra feito/meta e avisa o que falta; "editar" muda as metas.
10. [ ] **Peso:** na aba "Semana", anotar o peso (kg e data); aparece o número grande, a diferença e o gráfico; "Registros" permite apagar.
11. [ ] **Na Agenda:** os próximos treinos planejados aparecem na Agenda no horário do plano (ou dia todo), e tocar abre o Treino.
12. [ ] **Montar o ABC:** sem rotinas A/B/C, a aba Hoje mostra "Monte seu ABC"; "Montar o ABC com IA" abre o Novo treino com a divisão ABC já escolhida. "Montar treino" traz 3 rotinas (Treino A, B e C) só com exercícios dos aparelhos marcados; "Mandar pro Hevy" cria a pasta e já liga A, B e C no plano (a aba Hoje passa a mostrar o treino do dia).

## Fase 15: Revisão de 14/12 · Etapa 6a: Livros e Filmes
Antes de testar: colar no Supabase (SQL Editor) o arquivo `supabase/migrations/0016_estante_cinema.sql` e rodar **antes** de publicar.
1. [ ] **Estante 3D no PC:** Livros > Estante > "Lombadas" mostra uma estante de madeira com uma prateleira por estado (Lendo, Quero ler, Lido, Abandonei, com plaquinha e total). Livros de lombada para fora, mais grossos quanto mais páginas; os "Lendo" têm uma fitinha laranja.
2. [ ] **Cor da lombada:** a lombada pega a cor da capa real (pode levar um instante na primeira vez); o título vai deitado e o sobrenome do autor embaixo, em cor que se lê.
3. [ ] **Puxar o livro:** tocar num livro puxa ele da estante e vira a capa para você; o cartão ao lado mostra capa, estado, progresso e "Abrir". Tocar de novo no livro (ou "Abrir") abre o livro. Arrastar gira um pouco a estante.
4. [ ] **iPhone:** a mesma estante em 2D (lombadas coloridas em prateleiras de madeira); tocar levanta a lombada e mostra o cartão; tocar de novo abre.
5. [ ] **Capas:** "Capas" volta para a vista de capas por estado. A busca filtra as duas vistas.
6. [ ] **Capa desenhada:** livro sem capa mostra, ao abrir, "Capa desenhada" com 8 cores (e outra cor qualquer) e 3 estilos (Clássica, Faixa, Minimal); escolher muda a capa e a lombada na hora.
7. [ ] **Cinema no PC:** Filmes e séries abre com a sala de cinema: letreiro com lâmpadas piscando com o nome da aba, cortinas vermelhas, poltronas e, na tela, a imagem de fundo do TMDB do primeiro da lista.
8. [ ] **Bilheteria:** ao lado, a lista da aba (próximo episódio, ano ou temporada/episódio, FIL/SÉR). Tocar numa linha fecha a cortina, troca a imagem e abre de novo; o cartão mostra o título e "Abrir".
9. [ ] **Fundos antigos:** títulos já cadastrados (e os do Letterboxd) ganham a imagem de fundo sozinhos ao abrir Filmes (20 por visita). Sem fundo no TMDB, a tela mostra o pôster sobre ele mesmo desfocado.
10. [ ] **Cinema no iPhone:** a mesma sala em 2D (cortinas que fecham e abrem, letreiro, poltronas), com a bilheteria embaixo. A parede de pôsteres continua embaixo, como antes.

## Fase 16: Revisão de 14/12 · Etapa 6b: Música
Antes de testar: em Música, "Conectar de novo" (a permissão nova é a de tocar: `streaming`, que o app do Spotify já oferece; se o painel do Spotify tiver a opção "APIs used", marcar também "Web Playback SDK").
1. [ ] **Vitrola 3D no PC:** Música > Prateleira mostra um aparador com toca-discos e caixa de som e, na parede, duas prateleiras com até 8 capas (primeiro as "Ouvindo", depois "Para ouvir", depois as melhores notas). O selo do disco é a capa do álbum escolhido.
2. [ ] **Trocar o disco:** tocar numa capa da parede puxa ela para a frente e põe o disco na vitrola; o cartão ao lado mostra o álbum. A prateleira de capas embaixo continua escolhendo também.
3. [ ] **Tocar aqui:** "Tocar aqui" (ou tocar na vitrola) toca o álbum pelo Spotify dentro do Nucleus: a agulha desce, o disco gira e aparece a música atual com tempo, voltar, pausar, próxima e volume. No app do Spotify, o aparelho aparece como "Nucleus".
4. [ ] **Pausar e continuar:** tocar na vitrola de novo pausa (o disco para devagar e a agulha sobe); de novo, continua.
5. [ ] **Ouvindo:** tocar um álbum "Para ouvir" passa ele para "Ouvindo".
6. [ ] **Conexão antiga:** se o Spotify foi conectado antes desta etapa, ao tocar aparece "Conecte de novo para tocar aqui" com o link; depois de reconectar, toca.
7. [ ] **Músicas avulsas no PC:** cada música do Spotify tem "Tocar"; a que estiver tocando aparece embaixo da lista com os controles.
8. [ ] **iPhone:** continua o toca-discos 2D com "Abrir no Spotify" (o player do Spotify não funciona no navegador do iPhone).

## Fase 17: Revisão de 14/12 · Etapa 6c: Jogos
Antes de testar: rodar `supabase/migrations/0017_jogos.sql` no SQL Editor do Supabase. Na Vercel, TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET (já feito).
1. [ ] **Busca no IGDB:** Cultura > Jogos > "+ Jogo", escrever um nome (ex.: Hollow Knight) e Buscar: aparecem capa, ano, estúdio e plataformas. Escolher "Onde vai jogar" (Epic Games) e tocar "Jogando".
2. [ ] **TV de tubo no PC:** a aba Jogando mostra a TV com a arte do jogo, "CH 01" e o nome embaixo. O guia de canais ao lado lista os jogos da aba.
3. [ ] **Trocar de canal:** clicar nas setas do controle (ou ← → no teclado) chia a tela, gira o botão de canal e entra o jogo seguinte. B sorteia um canal.
4. [ ] **Abrir:** o botão A do controle (ou Enter, ou tocar de novo no canal do guia) abre o jogo.
5. [ ] **Detalhe:** estado, nota, onde jogo, horas jogadas, comentário, gêneros e resumo. Mudar para "Zerei" marca a data de hoje (dá para trocar).
6. [ ] **Filtros:** com jogos em mais de um lugar (Epic, Steam, Riot), aparecem os filtros; a busca na lista filtra a TV e as capas.
7. [ ] **iPhone:** TV 2D com chiado ao trocar e o controle de botões de verdade embaixo.
8. [ ] **Sem IGDB:** "Cadastrar à mão" funciona (TV mostra barras coloridas quando não há imagem).
9. [ ] **Casa:** a escrivaninha nova da planta abre Jogos (numa já existente, "Ao tocar, abre" > Jogos).

## Fase 18: Visual novo (cabeçalho único, Compras, Treino e Finanças)
Antes de testar: nada para rodar no Supabase.
1. [ ] **Cabeçalho único:** abrir Casa, Compras, Receitas, Guarda-roupa, Finanças, Wishlist, Diário, Notas, Treino, Filmes, Música, Livros, Jogos, Pessoas e Lugares. Todas têm o quadradinho colorido com ícone, o título em uma linha, o resumo cinza embaixo e as abas com número sublinhadas na cor da área.
2. [ ] **Menu = título:** o nome no menu é o mesmo do título da página (Casa, Compras, Receitas, Guarda-roupa, Notas).
3. [ ] **Compras:** no menu e na barra do iPhone, "Compras" abre a lista de mercado com as abas Mercado e Estoque. Um link antigo (`/casa?aba=mercado`) leva para Compras. Sem internet, Compras ainda abre a lista.
4. [ ] **Casa:** só planta, rotinas e pendências, sem abas; o "+ Pendência" fica em cima.
5. [ ] **Livros:** a página abre direto na estante (3D no PC, igual a antes: puxar o livro, arrastar para olhar de lado). Embaixo, "Lendo agora" e os livros por estado (Quero ler, Lido, Abandonei) em capas. Citações é a outra aba.
6. [ ] **Menu "⋯":** em Pessoas tem "Revisar contatos" e "Importar contatos"; em Lugares, "Importar do Google Maps"; em Filmes, "Importar do Letterboxd"; em Música (com Spotify ligado), "Trazer da biblioteca do Spotify". Cada um tem "← Voltar" quando abre uma tela.
7. [ ] **Treino:** só 4 abas (Hoje, Semana, Rotinas, Histórico). O cartão preto de hoje mostra a letra grande. "Novo treino com IA" é o botão de cima; "Recordes e cargas" fica no "⋯"; tocar num exercício ainda abre a carga dele. O ↻ busca treinos novos no Hevy.
8. [ ] **Finanças:** só 4 abas (Painel, Transações, Planejar, Relatórios). Transações tem "Todas" e "Fatura do cartão"; Planejar tem Orçamento, Contas fixas, Metas e dívidas, A receber e a pagar, e Simulador. Contas e cartões e Importar ficam no "⋯". As setas do mês ficam no resumo cinza.
9. [ ] **iPhone:** o "+" vira só o ícone ao lado do título, o "⋯" cabe na mesma linha e as abas rolam de lado sem cortar.
10. [ ] **Sem texto de programador:** nenhuma tela fala de TESTES.md, chaves ou migrações.

## Fase 19: Pedidos de 15/12 · Lote 1 (consertos, Casa, Estoque, Documentos fora)
Antes de testar: rodar `supabase/migrations/0018_sem_documentos.sql` no SQL Editor do Supabase (apaga a tabela de Documentos). Ainda NÃO rodar `supabase/avulsos/zerar-financas.sql`: ele espera as categorias novas.
1. [ ] **Tarefa sem data:** na Agenda, painel da direita, tocar numa tarefa "sem data" abre o balão com "Sem data" (antes dava "Não consegui carregar esta tela").
2. [ ] **Menu recolhido no PC:** recolher o menu; o "N", o botão de abrir e a lupa ficam um embaixo do outro, sem nada por cima de nada (com a janela baixa também).
3. [ ] **Cinema:** em Filmes, aba "Vi", o letreiro diz "Já vi" (não mais "Parede").
4. [ ] **Documentos saiu:** não aparece no menu, na busca, no "+", na Agenda (camada e avisos) nem no roteiro de testes. `/documentos` dá página não encontrada.
5. [ ] **Casa · Para fazer:** em cima, "Hoje", "Esta semana" e "Quando der", juntando rotinas e pendências. O círculo marca como feito hoje (fica amarelo e riscado na hora); "Ontem" marca como ontem; o calendário abre "Quando você fez?" (Hoje, Ontem, Anteontem ou outro dia).
6. [ ] **Casa · Como está a casa:** cada rotina é um cartão com uma barra que esvazia (vermelha e hachurada quando atrasa). Tocar = fiz hoje (a barra enche); segurar (ou botão direito no PC) = escolher o dia. O lápis edita.
7. [ ] **Casa · ordem:** no PC a lista fica à esquerda e a planta à direita, parada enquanto a lista rola; no iPhone, a lista vem antes da planta. Tocar num cômodo da planta filtra as duas listas.
8. [ ] **Pendência marcada ontem:** marcar "Ontem" numa pendência; em "Pendências feitas", ela aparece com a data de ontem.
9. [ ] **Estoque:** filtros Tudo, Geladeira, Congelador, Armário e Limpeza e casa, com número. Cada item é um cartão com ícone do lugar, validade colorida (amarelo perto, vermelho vencido), − e + no próprio cartão e "Acabando" (manda para a lista de compras; vira "Na lista").
10. [ ] **Estoque · busca e entrada:** "Procurar no estoque" filtra na hora; Nota fiscal, Foto e Inventário continuam. "Adicionar" dentro de Geladeira já abre com Geladeira escolhida.
11. [ ] **Use logo:** com algo vencendo em até 3 dias, aparece a faixa amarela no alto com os itens e "O que cozinhar" (abre Receitas com o que dá pra fazer).

## Fase 20: Trocas de música (link secreto)
Antes de testar: rodar `supabase/migrations/0019_trocas_musica.sql` no SQL Editor do Supabase.
1. [ ] **Criar o link:** Música > aba Trocas > escrever o nome da pessoa > "Criar link". Aparece o cartão "Você ⇄ Nome" com "Copiar link" (e "Mandar" no iPhone).
2. [ ] **Ela abre:** o link (`/r/...`) abre sem pedir login, numa tela só de trocas, com o disco girando no alto. Nada do resto do Nucleus aparece nem é alcançável por ali.
3. [ ] **Instalar no iPhone dela:** Compartilhar > Adicionar à Tela de Início. O ícone abre direto na troca (não no login). Dentro dele, "Ativar avisos" pede permissão.
4. [ ] **Você manda:** colar um link do YouTube Music (⋯ > Compartilhar > Copiar link) mostra capa, música e artista; o recado é opcional; "Mandar para Nome". No iPhone dela chega a notificação "Fulano te mandou uma música"; tocar abre a troca.
5. [ ] **Ela manda:** do lado dela, o mesmo. Você recebe a notificação; tocar abre Música > Trocas. A aba mostra "1 nova".
6. [ ] **Ouvir:** a capa toca o vídeo ali mesmo; "Abrir no YouTube Music" abre o app. Quem mandou passa a ver "Nome ouviu ✓".
7. [ ] **Reagir:** quem recebeu escolhe ❤️ 🔥 💃 😭 😬; quem mandou vê a reação grande e recebe notificação.
8. [ ] **Apagar:** cada um apaga só o que mandou (lixeira).
9. [ ] **Link vazou:** "↻" gera link novo; o antigo mostra "Link vencido". A lixeira do cartão apaga a troca inteira.
10. [ ] **Chat de cada música** (rodar antes `supabase/migrations/0046_trocas_comentarios.sql`): em qualquer cartão, o botão 💬 "Comentar" abre o chat embaixo da música; os dois lados escrevem (Enter manda, Shift+Enter quebra a linha). Os seus balões ficam à direita, verde-água; os dela à esquerda, lilás.
11. [ ] **Aviso de comentário:** ela comenta e você recebe "💬 Nome comentou em Música"; você comenta e chega no iPhone dela, e tocar abre a troca já com o chat daquela música aberto. Vários comentários na mesma música viram uma notificação só.
12. [ ] **Não lidos:** comentário novo mostra a bolinha no 💬 do cartão, a última fala embaixo do cartão, o número na aba Trocas (e no nome da pessoa, se houver mais de uma) e "comentário novo" no topo da página dela. Abrir o chat zera; quem escreveu vê "Nome viu" embaixo do seu último balão.
13. [ ] **Ao vivo:** com o chat aberto dos dois lados, o que um escreve aparece no outro em até ~8 s. Cada um apaga só o próprio comentário (lixeirinha no balão). Apagar a música apaga o chat dela.

## Fase 21: Receitas e cardápio com visual novo
Antes de testar: nada para rodar no Supabase.
1. [ ] **Fichário:** em Receitas, no alto, uma caixa de madeira com até 7 fichas (favoritas primeiro, depois as feitas por último) em leque. Passar o mouse puxa a ficha; tocar abre a receita.
2. [ ] **Cartões:** embaixo, as receitas em cartões com foto (sem foto: cor da receita com o nome), tempo, estrelas e "Tem tudo em casa" ou "Faltam N ingredientes", agrupadas por coleção.
3. [ ] **Coração:** o coração do cartão favorita e desfavorita na hora; a ficha aparece/some do fichário.
4. [ ] **Filtros:** busca, Todas, Favoritas, Quero testar, Já fiz e Para revisar; com 2+ coleções, aparece a linha de coleções.
5. [ ] **Cardápio no PC:** um dia por linha, com as quatro refeições lado a lado; hoje é o bloco amarelo, maior; dias passados ficam apagados. Cada prato mostra a foto da receita ou um quadrado colorido (sobra verde, delivery laranja, fora azul); comido fica riscado com ✓. O alto diz quantas refeições já estão planejadas.
6. [ ] **Cardápio no iPhone:** seletor de dias no alto (pontinhos = refeições planejadas) e o dia escolhido num bloco amarelo, abrindo em hoje.
7. [ ] **Continua igual:** "+" num espaço vazio, extras, "Faltantes para a lista" e "Montar minha semana" funcionam como antes.

8. [ ] **Vários pratos (23/12):** com a migração 0060 rodada, tocar no + do almoço, buscar por parte do nome, marcar duas comidas e escrever uma que não está no caderno ("Usar ..."); "Salvar 3 pratos" põe todas. Arrastar uma receita para uma refeição cheia acrescenta, sem trocar. Na Agenda, os pratos aparecem juntos numa linha só.

## Fase 22: Wishlist mais clara
Antes de testar: nada para rodar no Supabase.
1. [ ] **Resumo:** no alto, o cartão verde com o total da lista (e quanto é "Quero muito"), a caixinha com a barra de quanto ela cobre (sem caixinha: link "Ligar uma caixinha") e, se houver, quantos itens baixaram de preço.
2. [ ] **Por prioridade:** "Quero muito" continua no varal de etiquetas; "Quero" e "Um dia" viram cartões com foto em fundo branco, preço grande, preço antigo riscado e o selo verde "-N%" quando baixou.
3. [ ] **Ainda quer?:** itens parados aparecem embaixo com "Sim" (continua) e "Não quero mais" (vai para o Arquivo), sem precisar abrir o item.
4. [ ] **Continua igual:** tocar num item abre a ficha com lojas, histórico, "Comprei"; filtros por categoria; aba Arquivo.

## Fase 23: Finanças pelo Meu Pluggy
Antes de testar: rodar `supabase/migrations/0020_pluggy.sql` no Supabase. Chaves `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET` na Vercel.
1. [ ] **Cartão novo:** Finanças › ⋯ › Contas e cartões mostra "Bancos pelo Meu Pluggy".
2. [ ] **Conectar:** no painel do Pluggy (Applications › seu app › Demo › Connect Account › MeuPluggy), copiar o ID de uma conexão e colar → "Conectado · N transações novas".
3. [ ] **Contas sozinhas:** as contas do banco aparecem (corrente com saldo; cartão com fechamento, vencimento e limite).
4. [ ] **Transações:** os últimos 90 dias entram, categorizados pelas regras; os sem categoria vão para Revisar.
5. [ ] **Parcelas:** compra parcelada no cartão mostra as parcelas futuras nas próximas faturas, sem duplicar.
6. [ ] **Sem duplicar:** "Sincronizar agora" de novo responde "Nada novo por enquanto".
7. [ ] **Seu nome fica:** renomear a conta no Nucleus; a próxima sincronização mantém o nome.
8. [ ] **Erros:** ID errado dá aviso; ID repetido dá "Essa conexão já está aqui".
9. [ ] **Tirar:** a lixeira tira a conexão; contas e transações ficam.
10. [ ] **Todo dia:** no dia seguinte (cron das 9h UTC), "última vez" muda sozinho.

## Fase 24: Finanças com carteira e papel
Antes de testar: nada para rodar no Supabase.
1. [ ] **Carteira:** no Painel, as contas viram cartões na cor do banco (chip, saldo, nome) saindo de uma carteira de couro; passar o mouse levanta o cartão; tocar abre a fatura (cartão) ou Contas.
2. [ ] **Cofre:** ao lado do "R$ X por dia", um pote de vidro mostra quanto ainda sobra do mês (fica laranja quando está quase vazio).
3. [ ] **Cupom:** Transações aparece como um cupom fiscal (cabeçalho, dias separados por tracejado, "Entrou" e "Saiu" no fim, borda serrilhada). Tocar numa linha ainda abre a edição.
4. [ ] **Boleto:** a fatura do cartão vira um boleto (faixa na cor do banco, vencimento, valor do documento, itens e código de barras).
5. [ ] **Potes:** em Planejar › Orçamento, cada categoria é um pote com tampa que enche com o gasto; passou do limite, contorno laranja.
6. [ ] **Contas e cartões:** a lista vira uma grade de cartões; tocar abre a edição.
7. [ ] **Celular e tema escuro:** tudo legível, cartões rolam de lado na carteira.

## Fase 25: Diário em livro (Notas e Artigos saíram)
Antes de testar: nada para rodar no Supabase. Opcional: `supabase/avulsos/apagar-notas-artigos.sql` apaga de vez as tabelas de Notas e Artigos.
1. [ ] **Pluggy pelo app:** Finanças › ⋯ › Contas e cartões › "Conectar banco" abre a janela do Pluggy; escolher **MeuPluggy**, entrar e autorizar; a conexão aparece sozinha. "Já tenho o ID" continua funcionando.
2. [ ] **Sem Notas:** o menu não tem mais Notas; a busca não mostra notas nem artigos.
3. [ ] **Livro:** Diário › aba Livro mostra a estante com um volume por ano; tocar abre o livro, a capa de couro gira e abre.
4. [ ] **Folhear:** setas, teclado (← →) ou arrastar viram a página em 3D; no celular, uma página por vez. Os meses embaixo pulam direto.
5. [ ] **Abrir o dia:** tocar numa página leva ao dia, onde se escreve; trocar de dia na aba Dia tem um leve efeito de folhear.

## Fase 26: Montar treino com IA (interativo)
Antes de testar: nada para rodar no Supabase. Hevy ligado e sincronizado.
1. [ ] **Abrir:** Treino › "Montar o ABC com IA" (ou em Rotinas) abre os 3 passos no alto: Sua semana · Você · A IA monta.
2. [ ] **Semana:** arrastar um bloco colorido (Peito e tríceps, Pernas…) para um dia; ou tocar no bloco e depois no dia. Arrastar um dia sobre outro troca os dois. O X volta a descanso; o coração liga cardio no fim do dia.
3. [ ] **Modelos:** ABC, ABCD, Superior/Inferior, Empurrar/Puxar/Pernas e Corpo todo preenchem a semana; as letras A, B, C aparecem nos dias e no resumo.
4. [ ] **Réguas:** minutos por treino e minutos de cardio.
5. [ ] **Você:** escolher objetivo (cartões) e onde treina; no mapa do corpo, tocar num músculo gira entre priorizar (cor), poupar (azul) e dor (vermelho); a legenda lista.
6. [ ] **Exercícios:** "Seus mais feitos" ou a busca; arrastar para Gosto ou Não gosto, ou usar 👍/👎; arrastar de volta tira.
7. [ ] **Como a IA monta:** o passo 3 mostra os 5 passos com os seus números (divisão, histórico, aparelhos, o que vai ao Gemini).
8. [ ] **Montar:** o quadro mostra uma coluna por rotina; arrastar um exercício pela alça ⋮⋮ muda a ordem ou leva para outra rotina; −/+ em séries, reps e kg; Trocar abre os substitutos; lixeira tira; "+ Exercício" adiciona.
9. [ ] **Hevy:** "Mandar pro Hevy" cria a pasta com as rotinas já arrumadas. "Copiar prompt" e "Ler resposta" continuam para quando o Gemini falha.
10. [ ] **Volta como estava:** sair e voltar: a semana, os músculos e os exercícios escolhidos continuam lá.

## Fase 27: Pluggy traz o histórico
Antes de testar: nada para rodar no Supabase.
1. [ ] **Diagnóstico:** em Contas e cartões, cada conexão mostra "Última: N contas · N lançamentos lidos · N novos" e o erro, se houver (antes o erro ficava escondido).
2. [ ] **Histórico:** "Buscar histórico (12 meses)" traz as transações do último ano; elas aparecem em Transações, na fatura do cartão e no Painel.
3. [ ] **Enquanto o banco atualiza:** se a conexão foi feita com o Meu Pluggy ainda atualizando, as próximas sincronizações (inclusive a automática do dia) continuam buscando 12 meses até o histórico vir inteiro.
4. [ ] **Total:** no bolso da carteira, "Em conta" (soma de corrente e poupança) e "Faturas abertas".

## Fase 28: Pluggy na rota nova, Diário guardando e visual de Pessoas, Lugares e Ajustes
Antes de testar: nada para rodar no Supabase.
1. [ ] **Pluggy sem 410:** em Contas e cartões, "Buscar histórico (12 meses)" não mostra mais "Pluggy respondeu 410"; a linha "Última:" mostra os lançamentos lidos e novos.
2. [ ] **Nome da conexão:** cada conexão do Meu Pluggy aparece como "MeuPluggy · nome do banco".
3. [ ] **Diário:** abrir o Diário não mostra mais "Este navegador não deixou guardar no aparelho."; escrever, recarregar a página e o texto continua lá.
4. [ ] **Pessoas:** o mural vira um quadro de cortiça com moldura de madeira, polaroids presas por tachinhas coloridas; "Próximos aniversários" é uma folhinha com argolas e "Faz tempo" um post-it amarelo; o aniversário em destaque tem confete; na ficha, o retrato fica preso com fita.
5. [ ] **Lugares:** o mapa parece um mapa de papel dobrado (com vincos); a lista ao lado é uma caderneta pautada; o Sorteio é um bilhete picotado; o Passaporte tem capa azul com brasão dourado e páginas com fundo de guilhoché e número da página.
6. [ ] **Ajustes:** no topo, um crachá com a inicial e o e-mail; cada seção é uma ficha de arquivo com aba colorida e ícone redondo; Tema é um interruptor arredondado; o passo a passo do Atalho tem números em bolinhas. Em tela larga, as fichas ficam em duas colunas.

## Fase 29: Atalhos do iPhone para Mercado e Diário
Antes de testar: nada para rodar no Supabase. Monte os atalhos seguindo Ajustes › Atalho do iPhone (mesma chave do "Gasto").
1. [ ] **Mercado:** "E aí Siri, Mercado" → "2 leite, banana e café" → aparece "Na lista: 2 leite, Banana, Café" e os três estão em Compras, cada um no seu corredor, com origem "iPhone".
2. [ ] **O que falta comprar:** o atalho com GET lê os itens ainda não marcados, um por linha; com a lista vazia diz "Lista vazia.".
3. [ ] **Diário:** "E aí Siri, Diário" → ditar um texto → aparece "Guardado no diário às HH:MM" e, ao abrir o Diário, o registro está no dia de hoje, na hora certa.
4. [ ] **Chave errada:** sem a chave ou com uma chave velha, os atalhos respondem "Chave ausente/inválida" e nada é gravado.

## Fase 30: Finanças com o dinheiro de verdade
Antes de testar: nada para rodar no Supabase. Em Finanças › Contas e cartões, toque em "Buscar histórico (12 meses)" uma vez.
1. [ ] **Entre contas:** um Pix do Bradesco para o Nubank (sai de uma, entra na outra, mesmo valor, até 2 dias) aparece nas Transações como "Entre contas" dos dois lados e não entra no gasto do dia.
2. [ ] **Categorias do banco:** pagamento de fatura, aplicação/resgate (Caixinha), rendimento e salário entram já categorizados; com a categoria do Pluggy, mercado, delivery, Uber etc. também. O que já tinha entrado sem categoria ganha a sugestão (o que você escolheu à mão fica como está).
3. [ ] **Sem salário cadastrado:** o Painel mostra "R$ X por dia" calculado pelo saldo: "R$ 1.195 em conta − R$ Y a pagar = R$ Z até dd/mm", com o aviso para cadastrar o salário em Fixas. Não aparece mais "Passou R$ 2.987".
4. [ ] **Com salário cadastrado** (Fixas › renda): volta o cálculo do mês inteiro, e embaixo aparece "Em conta hoje: R$ X · a pagar até dd/mm: R$ Y".

## Fase 31: Fatura sem compra repetida e Finanças mais clara
Antes de testar: nada para rodar no Supabase. Em Bancos, toque em "Buscar histórico (12 meses)" uma vez.
1. [ ] **Fatura sem repetidas:** em Cartões, a compra que aparecia duas vezes (mesmo nome e valor) aparece uma só; se uma das duas tinha categoria, ela ficou na que sobrou. Duas compras iguais de verdade no mesmo dia continuam as duas.
2. [ ] **Cinco abas:** Resumo, Gastos, Cartões, Planejar, Bancos. Cada aba tem uma frase dizendo para que serve. Relatórios fica dentro de Planejar.
3. [ ] **Primeiros passos:** no Resumo, "Para os números ficarem certos" mostra Conectar os bancos, Cadastrar o salário e Revisar sem categoria; cada um leva à aba certa e fica riscado quando feito; o bloco some quando tudo estiver feito.
4. [ ] **Como chego nesse número?:** abre a conta do "por dia" com os valores do mês.

## Fase 32: Parcela repetida com centavos de diferença
Antes de testar: nada para rodar no Supabase. Em Bancos, toque em "Buscar histórico (12 meses)" uma vez.
1. [ ] **Parcela única:** "Mp *Emimports 3 de 10" aparece uma vez só na fatura (fica o valor que o banco mandou), e as próximas parcelas que chegarem do banco substituem as previstas em vez de duplicar.

## Fase 33: Finanças no visual novo
Antes de testar: nada para rodar no Supabase.
1. [ ] **Três áreas:** no alto aparecem só Hoje, Gastos e Planejar. Gastos tem Lista e Faturas; Planejar tem Salário e fixas, Limites, Metas, A receber, E se…, Relatórios e Bancos.
2. [ ] **Hoje:** a faixa verde mostra a sobra do mês, "Em conta hoje" e "Por dia". Sem salário cadastrado, a sobra sai do saldo e aparece o botão "Cadastrar salário".
3. [ ] **O mês até aqui:** uma barra por dia; os dias acima do "por dia" ficam laranja; tocar num dia mostra os gastos dele.
4. [ ] **Próximos 7 dias e contas:** os vencimentos da semana aparecem em faixas, e cada conta é um cartão de uma cor só; tocar num cartão de crédito abre a fatura dele.
5. [ ] **Sem textos de ajuda:** nenhuma aba mostra mais a frase explicativa embaixo das abas.

## Fase 34: Pessoas com grupos e parentes
Antes de testar: rodar `supabase/migrations/0024_pessoas_grupos.sql` no Supabase (cria os 8 grupos e apaga foto, notas, relação e ligações).
1. [ ] **Grupos iniciais:** em Pessoas > ⋯ > Grupos e encontros aparecem Amigos, Trabalho, Vida amorosa, Conhecidos, Família, Escola, Faculdade e Outros, cada um com cor.
2. [ ] **Criar, renomear, apagar:** criar "Vôlei", renomear, mudar a cor e apagar; ao apagar, ninguém some, só o grupo sai das pessoas.
3. [ ] **Vários grupos:** no "+ Pessoa", tocar em Amigos e Faculdade; a pessoa aparece nas duas seções do mural, com a cor do primeiro grupo marcado.
4. [ ] **Cadastro rápido:** "Ana, amiga da faculdade, 12/03, Campinas" mostra grupo Amigos, grupo Faculdade, Ela, aniversário e cidade antes de salvar.
5. [ ] **Vida amorosa discreta:** quem está em Vida amorosa não aparece em "Todos"; aparece ao tocar no filtro Vida amorosa. Desmarcar "discreto" no grupo faz voltar ao mural.
6. [ ] **Lembrete por grupo:** pôr 60 dias em Amigos; um amigo sem encontro há mais de 60 dias aparece em "Faz tempo" e a ficha diz "(pelo grupo)".
7. [ ] **Parentes:** na ficha, "Adicionar parente" → Mãe; a mãe vira "Ela" e as duas entram em Família. Adicionar um irmão copia os pais; avós, tios, primos, sobrinhos, sogros e cunhados aparecem sozinhos.
8. [ ] **Filho sem Ele/Ela:** adicionar um filho a quem não tem Ele/Ela pede "é pai / mãe" antes de ligar.
9. [ ] **Desfazer:** o "×" aparece só em pai, mãe, filho e par; os deduzidos não têm "×".
10. [ ] **Árvore:** os pares e os filhos aparecem juntos na Árvore.
11. [ ] **Sem foto e notas:** nenhuma tela de Pessoas (ficha, editar, Revisar) tem foto ou notas; o mural e a árvore mostram as iniciais coloridas.
12. [ ] **Revisar:** o cartão tem Grupos (vários) e Ele/Ela; salvar e seguir grava os dois.
13. [ ] **Revisar com tudo:** "Todos os campos" tem apelido, aniversário, telefone, e-mail, Instagram, cidade, lembrete, como conheci, gostos e outras datas, e salvar e seguir grava tudo. "Família" liga parentes na hora; ligar uma mãe e depois salvar o cartão não desfaz o Família nem o Ele/Ela.
14. [ ] **+ grupo na hora:** no cartão do Revisar e no "+ Pessoa"/Editar, "+ grupo" abre um campo; escrever "Vôlei" e Enter cria o grupo e já deixa marcado. Escrever o nome de um grupo que já existe só marca esse.

## Fase 35: Estúdio com a estrutura do Lyra e aula de teclado
Antes de testar: rodar `supabase/migrations/0056_estudio_lyra_aula.sql` no Supabase.
1. [ ] **Estúdio:** o menu lateral tem Estúdio e Teclado; dentro do Estúdio, o menu do alto troca entre Biblioteca, Projetos e Mural.
2. [ ] **Biblioteca:** buscar por título ou letra, filtrar por status e projeto, trocar grade por lista e tocar uma música pela capa.
3. [ ] **Letra:** arrastar, duplicar e apagar blocos; as rimas aparecem ao lado; não há métrica nem sílabas. No iPhone, escrever e gravar em um toque.
4. [ ] **Mural antigo:** as imagens, frases e cores que já existiam continuam lá.
5. [ ] **Mural:** criar nota, lista, imagem, link e seção, ligar duas peças com seta e mover uma peça para uma música; ela sai do geral e aparece na aba Mural da música.
6. [ ] **Projeto:** arrastar as faixas, tocar tudo, escrever o conceito.
7. [ ] **Aula por link:** em Teclado, colar `https://www.youtube.com/watch?v=622dGp2a76k` e Montar aula; as partes aparecem uma a uma e "Começar já" abre a primeira.
8. [ ] **Notas certas:** comparar os acordes e a melodia da primeira parte com o vídeo; as teclas acendem no tempo dele. Corrigir uma nota tocando na tecla certa.
9. [ ] **Ouvir com precisão (PC, Chrome ou Edge):** compartilhar esta aba com o áudio; no fim a parte mostra "Notas conferidas pelo som".
10. [ ] **Aula por nome:** escrever o nome de uma música, escolher o vídeo e montar.
11. [ ] **Perguntar:** escrever uma dúvida sobre o trecho; "Mostrar nas teclas" acende a resposta.
12. [ ] **Músicas antigas:** abrir uma música que já existia no Teclado; cifra, melodia e progresso continuam.

## Fase 36: Receitas dos salvos do Instagram
1. [ ] **Importar:** em Receitas, + > Salvos do Instagram, enviar o .zip, escolher a coleção Receitas e importar.
2. [ ] **Continuar:** ir para outra página e voltar; a barra continua andando. Fechar o Nucleus e abrir de novo; "Continuar" segue de onde parou.
3. [ ] **Revisar:** "Revisar" abre a primeira; ao salvar, vem a próxima. "Deixar para depois" pula sem apagar.
4. [ ] **Sem receita lida:** os posts que não deram aparecem numa lista com o link.

## Fase 37: Currículo
1. [ ] **Migração:** rodar `supabase/migrations/0059_curriculo.sql` no SQL Editor do Supabase e abrir Currículo (menu Eu, ou `g` e `x`).
2. [ ] **Base:** Mais > Importar currículo, escolher o arquivo .json (ou um PDF ou Word), conferir e salvar. Mudar uma frase, sair e voltar: ficou salva.
3. [ ] **Pasta:** em Certificados, Autorizar no Google (Avançado > continuar), colar o link da pasta e Ler a pasta. As subpastas entram.
4. [ ] **Conferir:** comparar cinco certificados com o arquivo original; corrigir, aceitar e tirar um. Pôr um arquivo novo no Drive e tocar em Procurar novos.
5. [ ] **Vaga:** colar uma vaga real. Os requisitos aparecem como comprovados, em parte ou faltando, com a prova ao abrir.
6. [ ] **Perguntas:** responder duas, dizer "Não tenho" em uma e escrever outra com suas palavras; conferir na aba Base que as frases entraram no trabalho certo.
7. [ ] **Montar:** Montar currículo; tocar em três frases e abrir "De onde veio"; conferir o que está em rosa e melhorar uma frase em amarelo. Pedir uma mudança e voltar à anterior.
8. [ ] **Inglês e carta:** montar uma vaga em inglês e escrever a carta.
9. [ ] **Arquivo:** baixar PDF e Word no PC e no iPhone, com acentos certos e até duas páginas.
10. [ ] **Andamento:** marcar como Enviada; a data aparece na lista.

## Estúdio: importar conversa do WhatsApp

- [ ] Biblioteca › ícone de importar › escolher o .zip no PC (Chrome): a lista de mensagens aparece em segundos, mesmo com mais de 1 GB.
- [ ] Desmarcar uma mensagem, ler alguns itens e apertar Parar; recarregar e abrir o mesmo .zip: continua de onde parou.
- [ ] Conferir: ouvir um áudio, mover, juntar e tirar. Importar uma música só (desmarcando as outras): entra com a data original, letra em Letra, transcrição em Notas e áudio no Drive.
- [ ] Abrir o mesmo .zip de novo: o que já entrou não aparece e nada duplica.

## Jogos: LoL
Antes de testar: rodar `supabase/migrations/0058_lol.sql` no Supabase e cadastrar RIOT_API_KEY na Vercel (developer.riotgames.com).
- [ ] Jogos › LoL › escrever o Riot ID (Nome#TAG) e Ligar: aparecem ícone, nível, elo, partidas e maestrias iguais aos do cliente.
- [ ] Filtros Todas, Ranqueadas e ARAM mudam os números, os campeões e a lista.
- [ ] Jogar uma partida e tocar em Atualizar: ela entra no alto da lista. Depois de alguns dias, o elo mostra quanto mudou em 7 dias.
- [ ] Trocar conta e Desligar funcionam.
