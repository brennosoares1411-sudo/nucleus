# Checklist de testes (depois do app inteiro)

Decisão de 05/12/2026: os testes ficam para o fim, módulo a módulo, depois de todas as fases construídas.
Cada fase nova acrescenta aqui a sua seção. Ao testar, marque `[x]` e anote o que estranhar com o número do item.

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
6. [ ] Armário: parece o seu (6 portas em cima; porta dupla, 4 gavetas e porta dupla embaixo). Tocar nas portas abre e mostra as peças nos cabides/prateleiras; gaveta puxa e mostra a bandeja; "Abrir tudo".
7. [ ] Cada peça cai no compartimento certo sozinha; trocar o compartimento na peça e ver que ela muda de lugar.
8. [ ] Peça: editar campos, favoritar, trocar foto, apagar. Busca (Ctrl K) acha a peça pelo nome ou pela cor.

Leva (b): looks
9. [ ] Montar look: tocar nas peças para pôr, arrastar, aumentar/diminuir e girar; nome, ocasião, favorito; salvar; editar de novo; apagar.
10. [ ] "Usei" (no look e no "Vou com esse"): dia, lugar em texto e ocasião; registrar de novo no mesmo dia troca o anterior.
11. [ ] Calendário: o dia mostra as peças usadas; tocar abre para editar; dia passado vazio deixa escolher um look; trocar de mês.

Leva (c): sugestão e números
12. [ ] Armário › "Look de hoje" no boneco: clima de São Paulo certo; ocasião pela agenda (ex.: evento "Plantão" → Trabalho; "Jantar" → Sair); chuva põe a jaqueta.
13. [ ] Travar uma peça e "Outra": a travada fica, o resto muda; "trocar só esta" numa vaga.
14. [ ] Depois de registrar o de hoje, o boneco mostra o que você usou ("Desfazer" volta à sugestão).
15. [ ] Início: cartão "Look e clima" (ou "Look de hoje" depois de registrar).
16. [ ] Aviso das 7h com clima e look; desligar em Agenda › camadas › notificações ("Guarda-roupa").
17. [ ] Números: mais usadas, usa pouco, por categoria. Doar/vender: Doar/Vender separa; "Já saiu" tira do armário; "Saíram" › Voltar; "Manter" some da lista.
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
