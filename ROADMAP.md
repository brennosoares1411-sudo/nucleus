# Roadmap

Cada fase: protótipos > escolha > implementação > algo usável.
Testes do usuário: todos no fim, módulo a módulo, pelo [TESTES.md](TESTES.md) (decisão de 05/12).

## Fase 0: Base e design
Identidade, sidebar, barra do iPhone, login, banco, PWA, Início simples, backup.

Pendências do usuário:
- [x] Contas Supabase, Vercel e GitHub criadas; projeto Supabase com o banco rodado; app em nucleus-sv1r.vercel.app.
- [x] Google Cloud: cliente OAuth publicado "Em produção" + Google ligado no Supabase (04/12).
- [x] 2 variáveis do Google na Vercel + Redeploy (04/12).
- [x] Testar login no PC e no iPhone (app instalado), tema, backup manual, isolamento, cron (04/12, relatado pelo usuário).
- [x] Autorizar o Google Drive (backup semanal) (04/12).
- [x] Barra inferior encostada embaixo no iPhone (corrigida e conferida em 04/12).

Pendências técnicas (deixadas para depois):
- [x] Busca no menu recolhido fica apertada sob o botão de recolher (corrigida na fase 2, 05/12).
- Service worker criado na fase 1 (só notificações); offline chega nas fases que precisarem.
- Backups antigos no Drive não são apagados; decidir retenção.

## Fase 1: Agenda e Tarefas
Google Agenda em dois sentidos, notificações, Atalho do iOS. Visual escolhido: protótipo A · Grade (`prototipos/fase-1/a-grade.html`).

Pendências do usuário (passo a passo na sessão):
- [x] Rodar `supabase/migrations/0002_agenda.sql` no Supabase.
- [x] Google Cloud: ativar a Google Calendar API e adicionar os escopos `calendar.events` e `calendar.calendarlist.readonly`.
- [x] Vercel: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` (gerar com `node scripts/vapid.mjs`).
- [x] Publicar (push no GitHub).
- [x] Guardar o `CRON_SECRET` no Vault do Supabase e rodar `supabase/migrations/0003_relogio.sql` (relógio de 1 minuto).
- [x] Autorizar o Google Agenda (Ajustes ou Agenda) e escolher as agendas.
- [x] Ligar as notificações no iPhone (app instalado) e testar.
- [x] Gerar a chave do Atalho em Ajustes e criar o Atalho de compartilhar.
- [x] Técnica: app OAuth publicado "Em produção", sem expiração de 7 dias.

Pendências técnicas:
- Conferir no uso: lembrete de evento/tarefa chegando na hora, edição de evento recorrente (este/todos), convites, arrastar tarefa na grade, NL em casos reais.
- Conferir se a troca de página no iPhone ficou rápida (funções movidas para São Paulo).
- Evento com hora que atravessa a meia-noite aparece só no dia em que começa.
- No iPhone não dá para arrastar (sem data → abra a tarefa e escolha o dia).
- Pessoa/lugar da tarefa é texto até Pessoas e Lugares chegarem; anexo é um link.
- [x] Busca (Ctrl K) procura tarefas, eventos e transações (fase 2, 05/12).

## Fase 2: Finanças
Concluída em 05/12 (levas a, b e c). Levas: (a) contas, importação, transações, categorias, cartão; (b) orçamento, fixas, fluxo, metas, pessoas; (c) relatórios, alertas, simulador.

Pendências:
- [x] Meu Pluggy: não usar (05/12). Em troca, captura fácil: Atalho "Gasto", automação da Carteira e lembrete às 21h.
- [x] Categorias iniciais aprovadas (05/12).
- [x] Direção escolhida: D · Pista + Recibo (`prototipos/fase-2/d-mistura.html`), sem o "rio" (05/12).
- [x] Rodar `supabase/migrations/0004_financas.sql` no Supabase (05/12).
- [x] Chave grátis do Gemini em `.env.local` e na Vercel (05/12; responde como `gemini-3.5-flash-lite`).
- [x] Publicar a leva (a) (05/12).
- [x] Atalho "Gasto" criado e testado (05/12).
- [x] Automação da Carteira criada (manda a "Entrada do Atalho" inteira como `texto`); conferir no TESTES.md.

Pendências técnicas (leva a):
- Formato dos arquivos: OFX (SGML ou XML, Windows-1252 ou UTF-8) e CSV do Nubank (`date,title,amount` no cartão; `Data,Valor,Identificador,Descrição` na conta) seguem o que se conhece; conferir com os arquivos reais.
- Parcela na fatura do Nubank: a data da linha é tomada como a data da compra; o vencimento vem do nome do arquivo (`Nubank_AAAA-MM-DD.csv`). Conferir com um arquivo real.
- Feriados: só os nacionais no cálculo do 5º dia útil; a confirmação do salário corrige.
- Gemini: limites da camada grátis não são publicados por modelo; usa o alias `gemini-flash-lite-latest` (trocável em `GEMINI_MODELO`).

Levas (b) e (c), feitas juntas em 05/12 (pedido do usuário):
- [x] Rodar `supabase/migrations/0005_financas_b.sql` no Supabase (05/12).
- [x] Publicar (05/12).
- Cadastros e testes de Finanças: em [TESTES.md](TESTES.md), fase 2.

Pendências técnicas (levas b e c):
- Sankey ("rio do dinheiro") fora, a pedido (05/12).
- Simulador "a partir de item da Wishlist" fica para quando a Wishlist existir.
- Saldo das contas = último saldo informado + transações depois dele (sem Pluggy). Caixinha idem.
- Alertas às 9h; gasto fora do padrão só com 5+ gastos da categoria nos últimos 90 dias.

## Fase 3: Casa, Receitas e estoque
Planta, rotinas, mercado, receitas, cardápio. Visual: Casa, Mercado e Estoque da direção A (Traço); Receitas e Semana da B (Bloco).
Levas (a), (b) e (c) feitas juntas em 05/12/2026. Verificado: typecheck, `node lib/casa.check.ts` (e os outros checks) e `npx next build`. Não testado no navegador (testes no fim: [TESTES.md](TESTES.md), fase 3).

- [x] Rodar `supabase/migrations/0006_casa.sql` no Supabase (05/12).
- [x] Publicar (05/12).
- [x] Atalho do iOS "Receita no Nucleus" (separado do de tarefa/evento) criado e testado (05/12).

Pendências:
- [x] Planta desenhada (05/12) e depois fixada no código, sem editor, a pedido.
- [x] Rotinas combinadas criadas e ligadas aos cômodos (05/12).
- [x] Chave gratuita do Gemini (já existe desde a fase 2).
- [x] Links para testar a importação: 2 reels do Instagram, 1 vídeo do YouTube e 1 site (em TESTES.md, item 13).

Pendências técnicas:
- Instagram: a legenda do post só vem se a Meta deixar (oEmbed/descrição); se não, colar a legenda ou mandar prints (plano B, já na tela).
- Tela acesa no modo cozinha: Wake Lock só no iOS 18.4+; antes disso aparece o aviso.
- Offline: só Casa (mercado) e Início. A fila de marcações sobe quando a página volta a ter internet (Safari não tem Background Sync).
- Horários das refeições ficam nos padrões combinados (8h, 12h, 19h30, 21h); sem tela para mudar ainda.
- Casamento ingrediente ↔ estoque por nome (palavra inteira); se errar muito, guardar o item do estoque no ingrediente.

## Fase 4: Guarda-roupa
Levas (a), (b) e (c) feitas juntas em 05/12/2026. Visual: A · Portas (`prototipos/fase-4/a-portas.html`), com o look do dia num boneco na página do armário.
Verificado: typecheck, `node lib/guarda-roupa.check.ts` (e os outros checks) e `npx next build`. Não testado no navegador (testes no fim: [TESTES.md](TESTES.md), fase 4).

Pendências:
- [x] Escolher entre os protótipos A (2D) e B (3D): A (05/12).
- [x] Descrever ou fotografar o armário real (foto, 05/12); armário fixo no código, sem editor.
- [x] Fotos de teste: da internet, no fim (TESTES.md).
- [x] Cidade do clima: São Paulo (Open-Meteo, sem chave).
- [x] Armário fixo (montado da foto), não editor.
- [x] Rodar `supabase/migrations/0007_guarda_roupa.sql` no Supabase (tabelas + bucket privado "guarda-roupa").
- [x] Publicar.
- [x] Criar o Atalho do iOS "Peças no Nucleus" (Remover Fundo + redimensionar + enviar).

Pendências técnicas:
- Fotos: uma imagem só por peça, até 600 px (WebP no PC; PNG no iPhone, que não grava WebP). Sem miniatura separada; se o armário ficar lento com centenas de peças, gerar miniatura de 200 px.
- O que vai em cada compartimento é o palpite aprovado (05/12); muda em `lib/guarda-roupa.ts` (COMPARTIMENTOS e compartimentoDoTipo).
- Ocasião pela agenda por palavras (plantão, jantar, academia…); sem evento = Casual. Clima num ponto só de São Paulo (entre Vila Prudente e Paulista).
- Travar/"outra" valem só na tela (não ficam salvos); o Início e o aviso das 7h mostram a sugestão base do dia.
- Fotos no Drive: 40 por dia pela tarefa diária; foto trocada vai de novo (a antiga continua no Drive).

## Fase 5: Diário e Anotações
Levas (a), (b) e (c) feitas juntas em 05/12/2026. Visual: caderno (`prototipos/fase-5/caderno.html`), com "O que aconteceu" por hora no lugar da colagem.
Verificado: typecheck, `node lib/diario.check.ts` (com sincronização entre dois aparelhos simulados), os outros checks e `npx next build`. Não testado no navegador (testes no fim: [TESTES.md](TESTES.md), fase 5).

Pendências:
- [x] Escolher entre caderno e polaroids: caderno (05/12).
- [x] Rodar `supabase/migrations/0008_diario.sql` no Supabase (05/12).
- [x] Publicar (05/12).

Pendências técnicas:
- Offline: Diário e Notas gravam no aparelho (IndexedDB) e sincronizam ao abrir, ao voltar a internet e ao voltar para o app (o Safari não sincroniza em segundo plano). Conflito: ficam as duas versões; humor e nome de caderno, vale o último.
- Primeira vez sem internet depois de publicar: precisa abrir o app uma vez com internet.
- Sair da conta não apaga a cópia do aparelho.
- Foto de outro aparelho só aparece offline depois de vista uma vez. Foto tirada de uma nota (não de um registro) continua guardada no Storage.
- Editor: formatação aparece ao sair do bloco; desfazer é o do próprio teclado, dentro do bloco.
- Word: listas saem com o marcador escrito (não como lista automática); artigo não tem foto.
- PDF pela impressão do navegador: conferir no iPhone instalado.
- Linha do dia: treino, lugares, pessoas e mídia entram com os módulos.

## Fase 6: Pessoas, Lugares e Wishlist
Levas (a), (b) e (c) feitas juntas em 05/12/2026. Visual: Pessoas em polaroids (`prototipos/fase-6/pessoas-a-polaroids.html`, aniversários refeitos a pedido), Wishlist em etiquetas penduradas, Lugares em mapa de selos. Wishlist liga ao simulador da fase 2.
Verificado: typecheck, `node lib/mundo.check.ts` (e os outros checks) e `npx next build`. Não testado no navegador (testes no fim: [TESTES.md](TESTES.md), fase 6).

Pendências:
- [x] Escolher os visuais (05/12).
- [x] Rodar `supabase/migrations/0009_mundo.sql` no Supabase (05/12).
- [x] Publicar (05/12).
- [x] Arquivos de dados (Instagram, Facebook, contatos .vcf) e lugares do Google Takeout: ficam para os testes no fim (TESTES.md, fase 6, item 1), a pedido (05/12).

Pendências técnicas:
- Importação (vCard, Instagram, Facebook, Takeout) escrita pelo formato documentado em fontes de terceiros; conferir com os arquivos reais.
- Preço automático (testado em 05/12 do PC, não do servidor): Electrolux preenche (a geladeira do teste está sem estoque e mostra R$ 3.999); Mercado Livre barra com verificação de conta; Shopee não traz o preço na página. Conferir no servidor depois de publicar.
- Preços: 1x por dia (~6h), até 40 s por rodada; o que faltar fica para o dia seguinte.
- Mapa e busca de endereço: servidores públicos do OpenStreetMap; busca só por toque, até 20 lugares por vez em "Localizar".
- Pessoas, Lugares e Wishlist precisam de internet (a captura offline ficou de fora).
- Link curto do Maps: depende do redirecionamento do Google; se falhar, escrever o nome.
- Cartão de Pessoas no Início mostra o próximo aniversário; "faz tempo" fica só no mural.
- Indicações de mídia ligadas a pessoas entram com a Cultura (fase 7).

## Fase 7: Cultura, Treino e Documentos
Levas (a), (b) e (c) feitas juntas em 06/12/2026. Visuais escolhidos: Filmes A (parede de pôsteres), Música A (prateleira e toca-discos), Livros A (estante, capas de frente), Treino = mistura (mapa do corpo + calendário e gráficos), Documentos = mistura (carteira com cartões que inclinam + fichário + vencimentos). Protótipos em `prototipos/fase-7/`. Pedido do usuário: mais cor e hierarquia em tudo (faixa de cor forte no alto de cada tela; ver DESIGN.md).
Verificado: typecheck, `node lib/cultura.check.ts` (CSV, Letterboxd, zip, par com o TMDB, episódio novo), `node lib/treino.check.ts` (zonas, volume, recordes, evolução, eventos do Hevy), `node lib/documentos.check.ts` (faixas 60/30/7), os checks antigos e `npx next build`. Não testado no navegador nem com as chaves reais (testes no fim: [TESTES.md](TESTES.md), fase 7).

Pendências:
- [x] Escolher os visuais (06/12).
- [x] Stremio: sem API oficial estável; fica fora (06/12).
- [x] Spotify: OAuth com Premium, reconexão a cada 6 meses (06/12). Drive: acesso já existente (drive.file). Digitalização: Atalho + botão de arquivo.
- [ ] Rodar `supabase/migrations/0010_cultura_treino_docs.sql` no Supabase, antes de publicar.
- [ ] Publicar.
- [ ] Chaves no servidor: `TMDB_TOKEN`, `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET`, `HEVY_API_KEY` (passo a passo em TESTES.md, "Fase 7", itens 2 a 4). Cada integração desliga sozinha sem a chave.
- [ ] Exportar o histórico do Letterboxd, conectar o Spotify e separar os documentos reais (TESTES.md).

Pendências técnicas:
- Documentação conferida em 06/12, mas sem as chaves reais: nomes dos campos do Hevy (`/workouts`, `/workouts/events`, `/exercise_templates`, cabeçalho `api-key`), colunas dos CSVs do Letterboxd e o campo `next_episode_to_air` do TMDB vieram de fontes de terceiros e da memória; conferir com os dados reais. Limite de requisições do TMDB não confirmado (o código reduz o uso com lotes de 15).
- Spotify (modo de desenvolvimento): busca devolve até 10 por tipo; `/me/albums` segue liberado; se o Premium vencer, o app para. O acesso expira em 6 meses (aviso na tela).
- TMDB: falta o logotipo oficial (hoje só o texto de crédito exigido); JustWatch creditado onde aparece "onde assistir".
- Treino: a primeira sincronização lê até 1000 treinos; o resto vem nas seguintes. A sincronização diária roda dentro da tarefa diária (limite de 60 s da Vercel grátis); se faltar tempo, o botão "Sincronizar" completa. Treino ainda não funciona offline (o plano previa consulta).
- Documentos: arquivos até 4 MB pelo app e pelo Atalho; acima disso, guardar no Drive e colar o link. "Compartilhar" envia o arquivo (cópia) e não o link. Como o acesso do Drive é o `drive.file`, só os arquivos criados pelo app podem ser abertos dentro dele; links colados abrem no Drive.
- Letterboxd: só filmes (a lista do Letterboxd não separa séries); quem não casa por título e ano exatos fica de fora (sem tela de pareamento manual).
- Música: não há data de "ouvi" além do dia em que o estado muda (vai para o Diário nesse dia). YouTube Music só abre a busca (não há API).
- A hierarquia de cor (faixa colorida no alto) está só nas telas novas; Finanças, Casa e as outras ainda estão no estilo anterior.

## Fase 8: Início completo e acabamento
Feita em 06/12/2026. Visual: A2 (`prototipos/fase-8/inicio-a2.html`): coluna "Hoje" à esquerda e um painel por área à direita, cada um com formato próprio e rótulo de cor (os cartões todos iguais foram rejeitados; sem separação ficava confuso). Telas antigas ganham a faixa de cor da área (`main[data-faixa]`, só CSS), a partir de `prototipos/fase-8/financas.html`.
Verificado: typecheck, todos os `node lib/*.check.ts` (Finanças ganhou a soma do gasto por dia) e `npx next build`. Não testado no navegador (testes no fim: [TESTES.md](TESTES.md), fase 8).

Extras (06/12): roteiro de testes em /testes (migração 0011, temporário; apagar depois da fase 9) e atalhos em /programas para Lyra e Trilha de Dados (links nucleus-lyra:// e nucleus-trilha:// via scripts/atalhos-programas.reg; só PC). Reconstruir Lyra ou Trilha dentro do Nucleus ficou para depois dos testes.

Pendências técnicas:
- Início: cada bloco falha sozinho (consultas protegidas); o clima só traz mínima, máxima e chuva (sem temperatura de agora nem por hora).
- Faixas das telas antigas: só cor e título grande; os 2 a 3 números esportivos de cada tela não entraram (pediriam consulta própria por tela).
- Fora desta leva: logotipo oficial do TMDB (precisa do arquivo oficial), Treino offline (exige fila e cache próprios), alvos de toque e contraste revisados tela a tela.

O Início ganha cartões a cada fase. Ligações com módulos ainda não construídos entram quando o segundo módulo chegar.

## Fase 9: Revisão de 14/12 (decisões em PLANO.md, "Revisão de 14/12/2026")
Uma etapa por vez, cada uma publicada e testada antes da próxima.

1. [feito, 14/12] Agenda como página inicial: Início sai; tarefas dentro da agenda (painel lateral, "Criar" Evento/Tarefa); visual e funções do Google Agenda; barra do iPhone com Lista de compras.
2. [feito, 14/12] Revisão de Pessoas editável (nome, grupo, relação, árvore, mais campos); rever por grupo.
3. [feito, 14/12] Estoque e receitas: NFC-e por QR (foto como plano B), nomes limpos pelo Gemini com memória, estoque de limpeza, validade/lugar presumidos, modo inventário e fotos de prateleira; adaptar receita (trocar ingrediente, ajustar por ingrediente, versão própria); capa do Instagram.
4. [feito, 14/12] Pendências em 3D (Alcove): apartamento com móveis e cores reais, editor, alfinetes, rotinas no chão, móveis que abrem módulos, Wishlist na planta; 2D no iPhone.
5. [feito, 14/12] Treino: rotinas lidas e editadas (Hevy), ABC em 4 dias, substitutos, progressão, peso corporal, meta por músculo, troca no dia, treinos na Agenda; academia 3D simples (só os aparelhos).
6. Cultura: [feito, 14/12] Livros (estante 3D, lombada na cor da capa, capa desenhada) e Filmes (sala de cinema, cortina, letreiro, bilheteria); [feito, 14/12] Música (vitrola 3D, tocando pelo Spotify no PC); [feito, 14/12] Jogos (IGDB, TV de tubo com controle).
7. Finanças com Meu Pluggy: contas, saldos, transações e faturas; caixinhas do Nubank.
- [feito, 15/12] Visual novo (fora das etapas, ver ANALISE.md): cabeçalho único em todas as páginas menos a Agenda, Compras separada da Casa, menu com os nomes das páginas, Treino e Finanças com 4 abas cada.

Pendências do usuário (no momento de cada etapa):
- Etapa 4: vídeo ou descrição dos quintais; posição da porta de entrada e janelas (ou corrigir no editor).
- Etapa 6: conta de desenvolvedor na Twitch (IGDB); chave da Steam (opcional); reconectar o Spotify (permissão de tocar); pedir a chave pessoal da Riot (developer.riotgames.com) e informar o Riot ID.
- Etapa 7: conta no Meu Pluggy com os 3 bancos e conta de desenvolvedor Pluggy (conector MeuPluggy).

## Fase 12: Revisão de 16/12 (decisões em PLANO.md, "Revisão de 16/12/2026")
Protótipos em `prototipos/fase-12/` (abrir `index.html`; cada um tem variantes, tema e visualização iPhone). O usuário escolhe; depois implementa um módulo por vez, cada um publicado e testado antes do próximo.

1. [x] Finanças do zero (protótipo da 4ª rodada). Início (tenho agora, fatura em cupom, gastei hoje, limites, próximas, para onde foi), Extrato (entrou/saiu/sobrou, gasto por dia, "Para revisar" em cartões, filtros, rosca, maiores, o que repete), Planejar (E se com a conta aberta + saldo até o salário + cenários de 12 meses; salário e fixas, faturas, limites, metas, bancos) e Relatórios. Nomes limpos automáticos e editáveis, "lembrar" guarda nome e categoria (migração 0022). Conexão Meu Pluggy mantida; "A receber" sai do menu (a rota continua).
2. [x] Música: sala como fundo (3D no PC, sala 2D no celular), painel do Spotify (playlists, álbuns, fila, aparelhos), disco na vitrola, coleção ao lado, busca com melhor resultado e rolagem sem fim, player global com mini-player e janela flutuante em todas as páginas (tocar no navegador só no PC com Premium; no celular controla o app). Sugestões na sala ficam para o passo 6. Pendente: Jogos e Livros com a sala como fundo.
3. [x] Diário: Dias (uma página por dia, rolando para trás: frase do dia montada sem IA, linha das horas, fichas com treino, refeições, lugares, pessoas, cultura e gasto do dia, fotos, humor, texto) e Linha do tempo (Neste dia, faixa dos meses pelo humor, um capítulo por mês com texto dos números, melhores fotos, calendário e destaques). Rolo, Retrospectiva e Livro no menu "…".
4. [x] Receita aberta, Mercado e Estoque.
5. [x] Treino: treino de hoje em lista aberta (série com um toque, carga sugerida, descanso com cronômetro, termina e grava no Hevy). Semana, rotinas, histórico, recordes e IA no menu "⋯"; academia 3D, água e anilhas no botão do cubo.
6. [x] Cultura: sugestões dentro de cada sala (Filmes, Jogos e Livros pelo botão Sugestões; Música como modo da sala), com fontes reais (TMDB, IGDB, Open Library, Spotify), destaque no alto com o porquê, pedido em texto livre (IA vê só títulos e notas), filtros, fileiras e rolagem sem fim. Guardar manda para Quero ver/jogar/ler ou Ouvir; "Não quero" some.
7. [x] Pessoas e Lugares: lista, ficha completa e cadastro rápido. Precisa da migração 0023 (categorias e casas).
8. [x] Wishlist: Atalho no Compartilhar, print lido pela IA e comparação em buscadores de preço (Zoom e Buscapé, a pedido; falta testar do servidor da Vercel).
9. [x] Pessoas com grupos e parentes: vários grupos por pessoa (8 iniciais, editáveis, com cor, lembrete e discreto), só parentes como vínculo (pai, mãe, filho, irmão e par; o resto deduzido), campo Ele/Ela, sem foto e sem notas. Precisa da migração 0024 (apaga foto, notas, relação e ligações).
10. [x] M24 Guia gastronômico dentro de Lugares (aba "Onde comer"): talheres (1 a 3), ocasião, cozinha, preço por pessoa, horário (com busca no OpenStreetMap a pedido), link da indicação; pratos por lugar com veredito (sempre peço, bom, nunca mais); onde comer agora (perto, aberto, preço, ocasião, vontade); ranking por categoria; quero ir com a origem; gasto de comer fora casado com o extrato. Precisa da migração 0025. Fica para depois: maquete 3D, ler print do Instagram com IA, Atalho "estou comendo aqui".
11. [x] M29 Presentes como aba de Pessoas: armário com uma prateleira por mês (ideia = caixa aberta, comprado/embrulhado = caixa com papel e fita, entregue = selo), "ideia para…" com a pessoa do próximo aniversário, o que vem aí (aniversários e Natal), andamento, ocasião, data, preço, link, histórico do que já deu, orçamento por ocasião no ano, recebidos com "agradeci" e amigo secreto com um link por participante (/amigo/<token>, sem login; quem tirou quem só o servidor lê). Precisa da migração 0026. Fica para depois: Atalho "ideia de presente" e leitor de print.
12. [x] M38 Rádio (/radio, em Cultura; atalho "g o"): podcasts (busca no iTunes ou o endereço do feed), rádios ao vivo do mundo (Radio Browser) e audiolivros do LibriVox numa estante de fitas. Rádio de válvula: o dial gira entre os programas e as válvulas acendem quando toca. Player global (o som segue ao trocar de página, com barrinha própria), tela de bloqueio do iPhone com voltar 15 s / avançar 30 s, velocidade, posição salva no banco (continua entre PC e iPhone), fila que toca sozinha, capítulos em ordem, recortes de 30 s com nota e horas ouvidas por programa. Precisa da migração 0027. Fica para depois: subir arquivos de áudio próprios, Podcast Index (pede chave) e resumo de episódio pela IA.
13. [x] M39 Banca (/banca, em Mundo; atalho "g n"): cada assunto vira um jornal pendurado na banca, com as fontes que você escolhe: o endereço de um site ou portal (o Nucleus acha o feed RSS/Atom sozinho) ou uma busca no Google Notícias. Aberto, o jornal é uma primeira página: manchete com foto, três destaques e o resto em colunas, sem repetir a mesma notícia de fontes diferentes. A notícia abre no site de origem e fica marcada como lida; dá para guardar para depois. Abas Tudo (com busca e filtro) e Guardadas; as fontes mostram erro e última leitura. Os feeds são relidos ao abrir (a cada 20 min) e as manchetes ficam 14 dias. Precisa da migração 0028. Fica para depois: resumo do dia pela IA (a pedido) e aviso de notícia nova de um assunto.
14. [x] M43 Bilheteria (/bilheteria, em Cultura; atalho "g h"): shows, teatro, stand-up, festivais e exposições, de "quero ir" a "fui". Letreiro de teatro com a próxima atração e a contagem; ingressos em forma de bilhete com picote; o print do ingresso guardado com o QR lido no aparelho (jsQR) e mostrado grande na porta, com a rota até o Lugar. No dia, o ingresso aparece no topo de qualquer página; os eventos entram na Agenda (camada "Bilheteria"). Depois: nota, como foi, foto, com quem e setlist (digitada ou do setlist.fm, com SETLISTFM_API_KEY). Mural de canhotos picotados na parede, com o total do ano. Turnês: artistas acompanhados (sugeridos pela sua Música) com as datas do Bandsintown (BANDSINTOWN_APP_ID), Brasil primeiro, e "quero ir" num toque. Precisa da migração 0029. Fica para depois: ler o ingresso pela IA (a pedido) e lançar o gasto em Finanças.
15. [x] M45 Passaporte cultural (/passaporte, em Cultura; atalho "g x"): um passaporte com uma página por continente e um carimbo por país (forma, giro e tinta próprios, com o gesto de carimbar). Carimbam sozinhos: filmes e séries vistos (país de origem no TMDB), álbuns ouvidos (país do artista no MusicBrainz), restaurantes com visita e receitas (pela cozinha no nome, tipo ou etiquetas). Livros e o resto, à mão. Mapa-múndi pela intensidade (Natural Earth, em public/mapa-paises.json), barras por continente, desafios ("um filme de cada continente", "música de 10 países"…), países que faltam com sugestões de filmes e séries do TMDB ("quero ver" vai para Filmes) e a ficha do país, onde um carimbo errado pode ser tirado. Precisa da migração 0030. M44 Multiverso foi cortado.

Fora: widget do iPhone fica como está (limite do iOS).
Riscos a validar na implementação: Google Shopping, Zoom e Buscapé podem bloquear o servidor também (testar antes; sem fonte grátis e estável, o caminho 3 cai); o Spotify em modo de desenvolvimento limita a busca a 10 por tipo; tocar no navegador só no PC.

## Notificações no iPhone (17/12)
- [x] Emoji da área no começo do título e o fato principal nele; detalhe no corpo, com quebra de linha.
- [x] Aviso da manhã às 7h30, um só, no lugar do look (7h), do resumo (8h) e da rajada das 9h. Os interruptores continuam valendo por área.
- [x] Número no ícone do app: tarefas de hoje e atrasadas + transações para revisar (vai em cada aviso e é atualizado ao abrir o app).
- [x] Aviso de tarefa abre `/aviso/tarefa/[id]` com Feito, +1h e Amanhã.
- [x] Compromissos e tarefas com prioridade alta; validade por tipo de aviso.

Pendências técnicas:
- Conferir no iPhone: número no ícone (iOS 16.4+, app instalado), quebras de linha do aviso da manhã e o +1h voltando a avisar.
- O lembrete adiado volta na hora nova menos o "avisar antes" da tarefa.

## M1 Estudos (17/12; decisões em `modulos/estudos.md`, plano em `modulos/estudos-plano.md`)
Nova área Estudos no menu (`/estudos`; atalho "g u"), com a interface do app Trilhas sem 3D (direção D).

- [x] E1 Base: cursos (videoaulas, livro, idioma), fases, módulos, aulas e fontes; curso inteiro a partir de uma playlist do YouTube (títulos, ordem, duração e professor pela YouTube Data API); Meu aprendizado (continue de onde parou, horas, sequência de dias, cursos); página do curso (O caminho, Conteúdo do curso, modo Editar com ordem, renomear e apagar); aula com player do YouTube que começa onde parou, guarda a posição e conclui sozinho aos 90%, teclas J/K/L e , . (velocidade), vídeo que não deixa incorporar abre no YouTube; pré-requisitos avisam o que falta; várias fontes por aula (YouTube, Telegram, PDF, áudio, link, livro). Precisa da migração 0031 e de YOUTUBE_API_KEY na Vercel (só para importar playlist e ler duração; sem ela, aulas à mão funcionam).
- [x] E2 Notas no minuto do vídeo (tecla N ou "Anotar aqui", o vídeo pausa; botão do polegar no iPhone), a nota leva de volta ao minuto (e troca de professor se for de outro vídeo); palavras com significado, frase, trecho do vídeo (4 s antes) e voz do aparelho nos cursos de idioma; "O que é isso?" com o resumo da Wikipedia em português (sem IA); Gemini a pedido: resumir minhas notas, explicar uma nota ou trecho, resumir o vídeo do YouTube pelo link (rascunho; só vira nota se guardar). Página Anotações com todas as notas e palavras, busca e filtro por curso. Excluir curso visível no cartão do curso e na capa em Meu aprendizado. Precisa da migração 0032.
- [x] E3 Importar do Trilhas (/estudos/importar): escolhe os arquivos da pasta do Trilhas (saude.json, curriculo.json, telegram.json, progresso.json) e a conversão roda no aparelho, sem script no PC. Fases, módulos, aulas, professores (os vídeos de um mesmo professor somam na duração), PDFs e áudios da pasta (pelo caminho, para a ponte da E5), slides, guias e créditos da Profa. Cibele em Ciência de Dados; do progresso, concluídas, notas, notas no minuto e palavras (grifos ficam para a E4). Não duplica: curso já importado fica como está, a não ser que você marque "importar de novo". Precisa da migração 0033 (caminho do PDF com até 1000 caracteres).
- [x] E4 PDF com grifos: leitor dentro da aula (pdf.js, Apache-2.0), com seta, marca-texto e área em 4 cores, comentário, última página, aba Grifos e grifos em Anotações. O Gemini explica um grifo ou gera questões (rascunho). PDF de até 50 MB enviado do aparelho direto ao bucket privado "estudos"; PDF que só está no PC pede o envio (a ponte vem na E5). Apagar curso, aula ou fonte apaga o arquivo. Precisa da migração 0034 (grifos, última página e o bucket). O progresso.json do Trilhas não tinha grifos para importar.
- [x] E5 Ponte do PC (Telegram): programa na pasta `ponte/` (Node, GramJS, MIT) que roda no PC e é alcançado pelo Tailscale (PC e iPhone). Toca dentro da aula os vídeos dos canais (com retomada no minuto e conclusão a 90%), abre PDFs e áudios da pasta de materiais (ou de um canal-depósito privado, enviado pelo subir-pasta.bat), mostra ponte ligada/desligada e lista os canais para virar curso com prévia e padrão de legenda (o Gemini pode sugerir). A sessão do Telegram fica só no PC; o Nucleus guarda só o código de ligação. Página /estudos/ponte com o "Como funciona". Precisa da migração 0035 (preferencias.estudos e estudos_canais).
- [x] E6 Hoje, Para estudar, Agenda, Diário, Tarefas, Atalho e Ctrl K: o bloco Hoje do Estudos traz continuar, blocos planejados (com hora viram aviso no push e aparecem na camada Estudos da Agenda) e "Para estudar" (links guardados pelo + ou pelo Atalho `/api/atalho/estudar`, que depois viram aula num curso). A camada Estudos mostra também o que foi concluído no dia; o Diário ganha o fato "Concluiu 3 aulas de …" (só números e o nome do curso). "Virar tarefa" na aula cria uma tarefa de hoje que fecha ao concluir a aula. Ctrl K acha aulas, notas, grifos e palavras. Precisa da migração 0036.
- [x] E7 Simulados: em cada curso (botão Simulados no Conteúdo), banco de questões de múltipla escolha, V ou F, numérica (com margem), aberta e ensaio (autoavaliação). Questões escritas por você, importadas dos quizzes do Trilhas (arquivos da pasta quizzes; as de código ficam para depois) ou geradas pelo Gemini a partir das notas e grifos do curso, como rascunho até aprovar. Simulado com número de questões, tema e tempo (entrega sozinho quando acaba), respostas guardadas no aparelho até entregar, correção no servidor, mapa de erros por tema e "refazer só as que errei". Precisa da migração 0037.
- [x] E8 Idiomas, Linha do tempo e conquistas: página Idiomas com o vocabulário dos cursos de idioma (voz do aparelho para inglês, espanhol e francês; Libras abre o trecho do vídeo 4 s antes) e "Treinar" em rodada de 10, as mais erradas primeiro. Página Linha do tempo com horas por semana (12 semanas), conquistas simples, cursos concluídos, marcos (1ª aula, 100 aulas, 10 h, curso concluído) e certificados em PDF no bucket privado "estudos". Sem migração nova.

## M2 Estúdio, com o M82 Mural (18/12; decisões em `modulos/estudio.md`, plano em `modulos/estudio-plano.md`)
Nova área Estúdio no menu (`/estudio`, atalho "g q"; Mural em `/mural`, "g y"), visual A · Console versão 3 (`prototipos/m2-estudio/a-console.html`). Áudio no Google Drive, imagens do Mural no bucket `mundo`, Gemini só a pedido.

- [x] S1 Base: área, mesa (fader = etapa), músicas, projetos, etapas com checklist e anexos. Migração 0038_estudio.sql (rodar no Supabase).
- [x] S2 Letra e estrutura: blocos com energia, folha da letra, sílabas, rascunho e versões. Migração 0039_estudio_letra.sql (rodar no Supabase).
  - Refeito (dez/2026): tela única, letra inteira num campo (`# Nome` começa um bloco), faixa com arrastar, × e ajustes na hora; checklist saiu da tela; etapa e links num toque no cabeçalho. Sem migração nova.
- [x] S3 Rimas: camada de rimas, dicionário dicts-br, lista pessoal e Gemini a pedido. Migração 0040_estudio_rimas.sql (rodar no Supabase).
- [x] S4 Cifra e Harmonia: acordes na letra, colar cifra, graus, transpor, teclado, campo harmônico e tocador (Tone.js). Sem migração.
- [x] S5 Modo palco. Sem migração.
- [x] S6 Fitas e gravação no iPhone, áudio no Drive (pasta "Nucleus Estúdio"), fila sem internet. Migração 0041_estudio_fitas.sql (rodar no Supabase).
- [x] S7 Tom e BPM no aparelho (tracejados até confirmar, toque no ritmo, sem tempo fixo), aparar, marcadores, WAV, importar vários, Atalho "Ideia musical" (guia em Ajustes), transcrever letra com Gemini a pedido. Migração 0042_estudio_fita_extra.sql (rodar no Supabase).
- [x] S8 Áudios da música (beat, voz guia, bounce, mix, master; mesma fila e envio das fitas), A/B no mesmo ponto (tecla X), marcas dos blocos, voz por cima do beat. Migração 0043_estudio_audios.sql (rodar no Supabase).
- [x] S9 Referências Spotify/YouTube com tempo, etiqueta, nota e bloco; tocar do ponto; "Virar referência" no mini-player. Migração 0044_estudio_refs.sql (rodar no Supabase).
- [x] S10 Mural (/mural, g y): paredes, cortiça no PC e mosaico no iPhone, paleta, Ctrl V, Livros e Filmes, Atalho "Salvar no mural" (guia em Ajustes). Migração 0045_mural.sql (rodar no Supabase).
- [x] S11 Camada "Estúdio" na Agenda (o que fez), Ctrl K, "+", referências na música e backup com as imagens do Mural no Drive. Sem migração nova (o no_drive do Mural está na 0045).

## M18 Sala de teclado (18/12; decisões em `modulos/teclado.md`, plano em `modulos/teclado-plano.md`)
Área Estúdio (`/teclado`, atalho "g z"). Visual: caderno, sem sala (protótipo D, `prototipos/m18-teclado/d-sala-caderno.html`, sem a parte 3D; decisão de 18/12).

- [x] T1 Base: caderno (Hoje + índice das músicas), nova música colando a cifra, exemplo "Brilha, brilha" com melodia, música aberta (cifra ou rolo, teclado acendendo com dedos, só acordes ↔ acordes + melodia, níveis 1/2/3 e arpejo, mãos, transpor, versão fácil, andamento, trecho em laço, contagem, metrônomo), editar e nível. Migração 0047_teclado.sql (rodar no Supabase).
- [x] T2 Tempo e melodia: marcar as trocas batendo no ritmo (espaço ou tela), arrastar a troca no Rolo parado, gravar a melodia de um trecho tocando o teclado da tela (com baixo e metrônomo de guia), ouvir antes de salvar. Sem migração.
- [x] T3 Modo aula: seguir o andamento ou esperar e confirmar (toque na tela, espaço ou as teclas certas na tela; ouvir o passo), "Volta limpa" com "subir aos poucos" (+5%) e estrelas por trecho pelo maior andamento limpo. Migração 0048_teclado_aula.sql (rodar no Supabase).
- [x] T4 Prática: cronômetro que conta sozinho (tocando, gravando ou na aula, e até 2 min depois do último toque), relógio na música, meta de 10 min e 25 "dia bom", sequência, semana e "corrigir os minutos" no caderno, lição do dia (trecho mais fraco + música parada) abrindo no trecho. Migração 0049_teclado_pratica.sql (rodar no Supabase).
- [x] T5 Gravação do mês no Google Drive, por música, com A/B (Ajustes → Gravação do mês; lição "Gravar <mês>" no caderno). Migração `0050_teclado_gravacoes.sql` (tabela `teclado_gravacoes` e papel `teclado` em `estudio_fitas`): rodar no Supabase.
- [x] T6 Partitura (abcjs 6.7.3, MIT) na vista "Partitura" e exercícios em /teclado/exercicios (leitura, campo harmônico, inversões, escalas).
- [x] T7 Microfone (YIN e cromas próprios, sem pacote): afinador, melodia cantada com atraso ajustável, aula pelo microfone, extensão da voz (guardada no aparelho) e tom fácil.
- [x] T8 Tocar com a original (Spotify, no PC) e rascunho de acordes pela IA (só título, artista e tom), marcado "não conferido". Migração `0051_teclado_original.sql`: rodar no Supabase.
- [x] Pedir qualquer música à IA: ela lista até 3 candidatas, você confirma; a letra vem do LRCLIB (banco aberto, lib/letra-busca.ts) e a IA encaixa os acordes sem mudar o texto ("não conferidos"). O Cifra Club recusa leitura automática: fica um link para buscar e colar. Sem migração nova.
- [x] Melodia sem site: cantar para gravar (microfone → notas), importar MIDI (leitor próprio, lib/midi.ts), e YouTube: a IA procura tutoriais (busca do Google, só vídeos que existem) e tira um rascunho da melodia de um vídeo (tutorial ou a música original), pendente para ouvir. Migração `0052_teclado_tutorial.sql`: rodar no Supabase.
- [x] Grilling da busca e da melodia (19/12/2026): busca de músicas enquanto digita (Spotify com capa + marca de letra do LRCLIB; sem Spotify, o LRCLIB), prévia antes de criar (letra? tom, BPM, compasso) e a faixa já ligada; apagar arrastando para a esquerda com "Desfazer" por 6 s; melodia pelo Basic Pitch (Apache-2.0, no aparelho) da prévia de 30 s do Deezer ou da música tocando perto do microfone; vídeo com o Gemini maior e limite de 60 s. Busca ao digitar também em Filmes e séries, Livros, Jogos, Música e Rádio. Sem migração nova.
- [x] Melodia da prévia mais certeira (19/12/2026): o áudio é ouvido no centro do estéreo (meio) e nos lados; a voz é o que está no centro e não nos lados, sem o harmônico de oitava. O painel oferece "Voz (centro)" e "Nota mais forte". Limiares menores para música mixada; o modelo fica fora do proxy. Sem migração.
- [x] Avisos da melodia visíveis (19/12/2026): erros de prévia, microfone, cantar e MIDI aparecem na seção da melodia (antes ficavam escondidos na barra de salvar), com o motivo e quantas notas ouviu; se o WebGL do aparelho não achar nenhuma nota, refaz pelo processador.
- [x] Melodia pelo tutorial (19/12/2026): a IA procura o tutorial (ou você cola o link), o aparelho ouve o tutorial tocando pelo microfone (até 4 min, Basic Pitch) e guarda a sequência da mão direita, só as notas; depois você bate qualquer tecla no ritmo do canto e cada toque põe a próxima nota (pular ±1/±5, Desfazer volta a posição). A sequência fica no aparelho. Saiu o "tirar a melodia" do Gemini. Sem migração.

## Currículo (23/12; decisões em `modulos/curriculo.md`)
- [x] /curriculo, em Eu (atalho "g x"): Base com os fatos, Certificados lidos da pasta do Drive e Vagas, cada uma com requisitos comprovados, currículo e carta em português ou inglês, em PDF e Word. Verificado: typecheck, `node lib/curriculo.check.ts`, `npx next build`, o leitor com 10 certificados reais, um PDF e um Word gerados e o fluxo inteiro no navegador com banco, Google e Gemini simulados. Não testado com o Google nem com o Gemini de verdade.
- [x] Tela da vaga em quatro etapas coloridas, com perguntas da IA antes de montar e nas frases fracas (protótipo em `prototipos/curriculo-vaga`). Mesmos testes, com Gemini simulado.
- [ ] Rodar a migração 0059, autorizar a leitura do Drive e conferir os certificados (TESTES.md, fase 37).

## Receitas e Cardápio, visual novo (29/12; `modulos/receitas.md`)
- [x] Abas Cardápio, Mês e Receitas, marmitas por partes, compras somadas por período e receita em painel (protótipo em `prototipos/receitas-nova`). Verificado: typecheck, `lib/*.check.ts` e `npx next build`; sem teste visual com dados reais.
- [ ] Rodar a migração `0062_marmitas.sql` no Supabase (marmitas e "Não comi") e a `0063_lanche_da_manha.sql` (lanche da manhã).
- [x] Aba Descobrir: mural, conversa e seleção do dia com receitas reais do TudoGostoso (30/12, migração 0064). Verificado: typecheck, `lib/*.check.ts`, build e leitura real de todas as vitrines; sem teste visual nem da IA com a chave dele.
- [x] Montar a semana refeita: receitas ao lado, arrastar copia, vários pratos por refeição e sugestões da IA sob demanda (30/12, protótipo em `prototipos/cardapio-montar`). Verificado: typecheck, `lib/*.check.ts`, build e uso no navegador com dados de exemplo (PC e iPhone simulado); faltam as sugestões com a chave do Gemini.

