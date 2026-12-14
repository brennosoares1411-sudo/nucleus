# Nucleus: plano geral

Sistema pessoal de controle da vida. Decisões fechadas no grilling de 02/12/2026.
Recomeço do zero; projetos antigos servem só de aprendizado.
Nas sessões de construção: ler este arquivo + o arquivo do módulo da fase.

"Telas" e "Dados" nos arquivos de módulo são proposta derivada das decisões; ajustam-se nos protótipos.

## Base
- Usuário único (mora sozinho; trabalha). Nada de trabalho no sistema: só vida pessoal.
- PC Windows e iPhone. Web app instalável (PWA), online.
- Next.js + Supabase + Vercel, tudo no plano grátis. Custo zero.
- Login com Google. Sem PIN ou trava extra.

## Módulos
| Área | Módulos | Arquivo |
|---|---|---|
| Hoje | Início, Agenda, Tarefas | [inicio](modulos/inicio.md), [agenda-tarefas](modulos/agenda-tarefas.md) |
| Casa | Pendências, Cardápio e Receitas, Guarda-roupa, Documentos | [casa](modulos/casa.md), [receitas](modulos/receitas.md), [guarda-roupa](modulos/guarda-roupa.md), [documentos](modulos/documentos.md) |
| Dinheiro | Finanças, Wishlist | [financas](modulos/financas.md), [wishlist](modulos/wishlist.md) |
| Eu | Diário, Anotações, Treino | [diario-anotacoes](modulos/diario-anotacoes.md), [treino](modulos/treino.md) |
| Cultura | Filmes e Séries, Música, Livros | [cultura](modulos/cultura.md) |
| Mundo | Pessoas, Lugares | [pessoas](modulos/pessoas.md), [lugares](modulos/lugares.md) |

Fora: Hábitos, Saúde, Caixa de entrada, Metas/Projetos, Estudos, Viagens, Produção musical.

## Design
- Identidade nova: base Apple (claro e escuro pelo sistema, respiro, movimento suave), títulos com atitude Adidas (grandes, condensados, alto contraste).
- Base neutra; uma cor viva para cada uma das 6 áreas.
- Uma metáfora visual por módulo, escolhida em protótipo. Mostrar, não só descrever.
- PC: sidebar moderna e minimizável. iPhone: barra inferior (Início, Agenda, +, Finanças, Tudo). "+" é criação rápida.
- Busca global.

## Protótipos
- Cada fase começa com protótipos navegáveis; o usuário escolhe; só então implementa.
- Todos são vistos no PC, com botão para alternar para a visualização iPhone.

## Conexões (lista fechada)
1. Agenda mostra tarefas, casa, contas, documentos, refeições, treinos e aniversários.
2. Receitas alimentam cardápio, lista de mercado e estoque.
3. Wishlist liga ao simulador, à caixinha e ao Guarda-roupa.
4. Pessoas liga a eventos, tarefas, a receber/pagar, indicações, lugares e diário.
5. Diário reúne eventos, tarefas, look, refeições, treino, lugares, pessoas e mídia.
6. Lugares liga a eventos, looks e "comer fora".
7. Anotações citam qualquer item com @.

Nenhum registro é duplicado entre módulos.

## Regras gerais
- IA só em ações disparadas pelo usuário, com revisão antes de salvar. Apenas Gemini grátis.
- O Gemini grátis pode usar o conteúdo enviado. Pode receber: links/fotos de receita, fotos de roupa, indicações de mídia, descrição de gasto (sem valor, saldo ou nome). Nunca: diário, anotações, documentos, pessoas.
- iPhone: Atalho do iOS no menu Compartilhar manda o link ao Nucleus, que pergunta o destino.
- Notificações (cada tipo desligável): compromissos e tarefas com hora, contas e documentos, aniversários, resumo matinal e alertas de Finanças.
- Offline: lista de mercado, treino (consulta), Diário, Anotações, consulta e captura rápida.
- Imagens comprimidas; documentos e arquivos grandes no Google Drive.
- Backup: exportar tudo por botão e cópia semanal automática no Drive.
- Uma tarefa diária no servidor (preços, avisos) também evita a pausa do Supabase.

## Riscos a validar
- Supabase grátis: cerca de 500 MB de banco, 1 GB de arquivos, pausa após 1 semana parado.
- Google Agenda: app OAuth em modo "teste" expira o acesso a cada 7 dias; publicar o app. Confirmar na documentação na fase 1.
- Notificações no iPhone só com o web app instalado na tela de início.
- Meu Pluggy: opcional, usuário desconfia da segurança. Finanças deve funcionar só com OFX/CSV e manual. Exportação da fatura de cartão em arquivo não confirmada nos 3 bancos.
- Instagram: extração automática provavelmente bloqueada; não confirmado. Há plano B.
- Stremio: integração não verificada.

## Revisão de 14/12/2026 (grilling, em andamento)
Lista do usuário: 11 mudanças grandes, feitas aos poucos. Ordem: (1) Agenda, Tarefas, fim do Início e agenda do trabalho; (2) revisão de Pessoas; (3) estoque e receitas; (4) Pendências com o Alcove; (5) Treino com Hevy; (6) Cultura; (7) Finanças com Pluggy.
Referências (artifacts do usuário, cópias): Alcove Apartment Planner (planta 3D), My Bookshelf (estante 3D), Office Designer & Seating Planner (base para a "academia").

Bloco 1, decidido:
- Início sai. A Agenda vira a página `/`. Contas, casa, treinos e aniversários seguem como camadas; look e clima vão para o cabeçalho do dia; o resto sai.
- iPhone: a barra fica Lista de compras, Agenda, +, Finanças, Tudo (Lista de compras no lugar do Início).
- Tarefas dentro da Agenda, como no Google: com data na grade (com caixinha), painel lateral recolhível com sem data, atrasadas e listas; "Criar" pergunta Evento ou Tarefa. `/tarefas` deixa de existir.
- Visual do Google só na Agenda (opção a); o resto do Nucleus segue a identidade atual.
- Funções do Google: todas (arrastar para criar, mover e esticar; criação rápida em janela; mini calendário; 3/4 dias; programação; atalhos C T D W M; mostrar/esconder agendas; duplicar; convidados e presença; busca).
- Agenda do trabalho: sai de vez.
- Semana começa no domingo; camadas com a paleta do Google; look e clima no cartão "Hoje".

Bloco 2 (revisão de Pessoas), decidido:
- O cartão da revisão vira editável: tocar no nome edita; grupos existentes como botões de um toque; "mais campos" abre aniversário, cidade, Instagram, relação, notas e foto.
- "Vínculo" = grupo, relação e ligações da árvore (pai, mãe, parceiro etc.), todos editáveis no cartão.
- Editar conta como manter: salva e passa para a próxima.
- Sem "pular" nem "juntar".
- Rever quem já foi revisado: filtro por grupo e "sem grupo".

Bloco 3 (estoque e receitas), decidido:
- Nota fiscal: QR code da NFC-e (site da Fazenda) primeiro; foto lida pelo Gemini como plano B. Só nome e quantidade são guardados; preços ignorados.
- Nomes da nota limpos pelo Gemini (só o nome do item vai para ele); o Nucleus lembra a tradução para as próximas compras.
- Itens que não são comida vão para um segundo estoque (limpeza, higiene e casa).
- Validade e lugar presumidos por tipo, corrigíveis com toques (+3d, +1 sem, +1 mês). Sem campos novos ("aberto em", mínimo).
- Estoque inicial: modo inventário por lugar (lista de itens comuns para marcar) e fotos das prateleiras lidas pelo Gemini; as duas opções.
- Adaptar receita: trocar ingredientes (Gemini), ajustar a partir de um ingrediente (proporção) e salvar versão própria sem perder a original.
- Foto da receita: capa do reel/post do Instagram guardada automaticamente; se bloquear, botão para colar print.
- Regra alterada: o Gemini passa a receber nomes de itens da nota (sem preço) e fotos de prateleiras.

Bloco 4 (Pendências com o Alcove), decidido:
- Apartamento em 3D no estilo Alcove, com os móveis reais, montado a partir da planta atual; editável depois (arrastar móveis, mudar paredes). Revoga o "fixo no código, sem editor" de 05/12.
- Pendência ligada a cômodo ou a móvel, com alfinete flutuante; rotinas pintam o chão do cômodo (verde, amarelo, vermelho).
- Móveis abrem módulos: geladeira → estoque de comida; armário da área de serviço → estoque de limpeza; guarda-roupa → Guarda-roupa.
- Móvel da Wishlist pode ser posto na planta para ver se cabe, com medidas.
- 3D no PC; no iPhone, planta 2D do mesmo desenho com botão para ver em 3D.
- Material: vídeo do apartamento enviado pelo usuário (frames extraídos com ffmpeg).

Bloco 5 (Treino), decidido:
- Academia 3D (inspiração: Office Designer): cada aparelho representa seus exercícios; os do treino de hoje acendem; clicar mostra histórico, recordes e evolução. Usa os aparelhos da academia real (inventário) para os substitutos.
- Rotinas editadas no Nucleus e gravadas no Hevy (Hevy é a fonte da verdade; o Nucleus lê as rotinas a cada sincronização).
- Substitutos sem IA: mesmo músculo principal, equipamento disponível, primeiro os já feitos (com a carga usada); Gemini como "sugira outros".
- Padrão: ABC (troca o AABB).
- Extras: progressão de carga sugerida; peso corporal e medidas (revoga "Saúde fora" só para isso); meta de séries por músculo com aviso; troca de exercício só no treino do dia.
- Fora: deload.

Bloco 6 (Cultura), decidido:
- Livros: estante 3D (inspiração: My Bookshelf). Capa real (Google Books/Open Library) na frente; cor e texto da lombada tirados da capa, sem IA; editor de capa desenhada só quando não houver capa real.
- Nova aba Jogos: base IGDB (conta de desenvolvedor da Twitch, grátis). Joga no PC, a maioria na Epic Games, e LoL. Estados como os filmes (quero jogar, jogando, zerei, abandonei). Steam: importar biblioteca e horas (se houver conta). Epic não tem API pública.
- Jogos: TV de tubo com estática ao trocar de "canal"; controle antigo clicável (setas trocam, A abre); teclado no PC.
- Filmes e séries: sala de cinema, tela com a imagem de fundo do TMDB, cortina ao trocar, letreiro/bilheteria com a lista.
- Música: vitrola com disco girando e prateleira ao lado; tocar no PC pelo Spotify (Web Playback, Premium); no iPhone abre o app.
- 3D no PC, 2D leve no iPhone, nas quatro telas.

Bloco 7 (Finanças com Meu Pluggy), decidido:
- Meu Pluggy (grátis para uso pessoal, até 5 conexões, Open Finance só leitura) via conta de desenvolvedor Pluggy com o conector "MeuPluggy". Revoga o "não usar" de 05/12.
- Bancos: Nubank, Bradesco e Santander (nenhum outro).
- Ainda não há dados cadastrados: o Pluggy é a fonte principal de transações e saldos reais desde o início. OFX/CSV fica como plano B. A automação da Carteira ainda não funciona.
- Categorias e regras do Nucleus mandam; a categoria do Pluggy é só sugestão.
- Extra: faturas do cartão vindas do banco. Ver se as caixinhas do Nubank vêm (provavelmente como investimento).
- Só dados; nada das funções de IA do Meu Pluggy.

Pendências fechadas:
- Agenda do trabalho: sai de vez (continua "nada de trabalho no sistema").
- Academia: Panobianco Vila Prudente (Gympass).
- Treino: ABC em 4 dias por semana; foco no superior sem largar perna. Treinos planejados aparecem na Agenda.

Casa: 4 vídeos do apartamento no Drive (pasta do usuário, 14/12); faltam banheiro e quintais.

Casa, detalhes (14/12):
- ~44 a 48 m². Guarda-roupa marrom, arara e sapateira ficam dentro do Escritório. Aparador branco com a vitrola e o bar ao lado da porta de entrada.
- Espaços externos: só os dois da planta (Varanda e Quintal); um fica atrás da cortina da sala e é visto da janela da cozinha.
- Banheiro: espelho e bancada de pia grandes, vaso, box com chuveiro. Sem vídeo do banheiro e dos quintais.
- Cores reais das paredes no 3D: quarto azul, escritório terracota, sala verde-escura, lavanderia verde-sálvia, armários da cozinha amarelos.

Finanças, detalhes: VR é Ticket (fora do Open Finance: Atalho ou manual). Automação da Carteira abandonada; fica o Atalho "Gasto".

Assumido sem resposta (corrigir se preciso): ABC girando nos 4 dias (A B C A, B C A B, ...), A = peito/ombro/tríceps, B = costas/bíceps/ombro posterior, C = perna completa e abdômen. LoL com estatísticas pela API oficial da Riot (chave pessoal "Personal API Key", aprovada pela Riot): elo, partidas recentes (campeão, KDA, vitória), campeões mais jogados e taxa de vitória. Riot ID e região BR na etapa 6.
