# Fase 3: Casa, Receitas e estoque

Vamos construir a fase 3 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/casa.md`, `modulos/receitas.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (05/12/2026)
- Fases 0, 1 e 2 concluídas e publicadas. Último commit em `brennosoares1411-sudo/nucleus` (`main`). App em `https://nucleus-sv1r.vercel.app`, funções em `gru1` (São Paulo).
- **Testes ficam para o fim.** Não peça para eu testar ao fim de cada leva: acrescente ao `TESTES.md` uma seção "Fase 3" com o que eu devo conferir, numerada, no mesmo formato das outras.
- Já existe e deve ser reaproveitado, não refeito:
  - **Casco** (`app/(app)/casco.tsx`): menu, barra do iPhone, busca Ctrl K (`app/(app)/acoes-busca.ts`; incluir receitas e pendências) e o "+" (`app/(app)/itens.tsx`, `useItens().abrir`). Pendência e item de mercado entram no "+" como mais tipos.
  - **Início** (`app/(app)/page.tsx`): ganha pendências da casa vencendo hoje e as refeições do dia.
  - **Agenda e camadas** (`lib/agenda.ts`, `app/(app)/agenda/calendario.tsx`): as camadas "Casa" e "Refeições" estão em `CAMADAS_FUTURAS`. Siga o modelo da camada "Contas" (`contasDoPeriodo` em `lib/agenda.ts`): item com `tipo` próprio, ligável em `preferencias.camadas`, sem cadastro duplo.
  - **Notificações**: `lib/avisos.ts` e `app/api/cron/minuto` (trava em `avisos_enviados`, tipo desligável em `preferencias.avisos`). Use isso para rotina atrasada e validade do estoque.
  - **Gemini** (`lib/gemini.ts`, chave já em `.env.local` e na Vercel, alias em `GEMINI_MODELO`): importar receita de site, YouTube, Instagram e foto; "montar minha semana". Sempre com revisão antes de salvar. Pode receber link, foto e texto de receita. Nunca dados pessoais.
  - **Atalho do iOS** (`app/api/compartilhar/route.ts`, `lib/atalho.ts` `donoDaChave`): hoje pergunta "Tarefa ou Evento?". Acrescente o destino "Receita" (importa e deixa na revisão).
  - **Service worker** (`public/sw.js`): hoje só notificações. Esta fase traz o primeiro offline: lista de mercado (consultar e marcar sem rede, sincroniza depois).
  - **Backup** (`lib/backup.ts`): toda tabela nova entra em `TABELAS`.
  - **Banco**: migrações `0001` a `0005`. A nova é `0006_casa.sql`, com RLS em toda tabela (mesmo loop de políticas da `0002`).
  - **Teste rodável** no estilo de `lib/financas.check.ts` para a lógica que tem regra: frescor das rotinas, porções recalculadas, baixa do estoque ao cozinhar, lote preenchendo dias e validade sugerida.
- Prestador da pendência e pessoas ligadas: texto livre até Pessoas chegar (fase 6).

## Pendências que dependem de mim (perguntar no começo)
- Desenhar a planta da casa no editor (depois que ele existir).
- Lista das rotinas (inclusive lavar roupa) e de quanto em quanto tempo.
- 2 ou 3 links de Instagram, YouTube e site para testar a importação.

## Escopo, em levas
- **(a) Casa:** planta (editor de cômodos), rotinas periódicas com frescor (prazo conta de quando foi feita), pendências avulsas (a fazer, aguardando, feito), camada "Casa" na Agenda, cartão no Início, avisos.
- **(b) Mercado e estoque:** lista de mercado única por corredor (offline), estoque com quantidade e validade (armário e geladeira abertos); acabando vai para a lista, comprado entra no estoque.
- **(c) Receitas e cardápio:** caderno (folhear e busca), receita, importar e revisar (site, YouTube, Instagram com plano B de colar legenda ou print, foto, manual), modo cozinha (tela cheia, tela acesa, timers), semana como quadro de cozinha, lote, "o que dá para fazer com o que tenho" (sem IA), "montar minha semana" (Gemini, só receitas próprias), "cozinhei" baixando o estoque com confirmação, camada "Refeições" na Agenda.

Fora: tudo o que `modulos/casa.md` e `modulos/receitas.md` listam como fora (custo, calorias, nota fiscal, código de barras, restrições alimentares).

## Confirmar na documentação atual antes de decidir
- Gemini lendo vídeo do YouTube por link (limite grátis atual, vídeo público) e lendo foto.
- Instagram: se dá para obter a legenda de um post público pelo link; se não, plano B (colar legenda ou print).
- Wake Lock API no Safari do iPhone com o app instalado (tela acesa no modo cozinha).
- Offline no iPhone (PWA instalado): o que o service worker consegue guardar e sincronizar.

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- 2 ou 3 direções realmente diferentes, no padrão do Nucleus (`DESIGN.md`, cor da área Casa). A metáfora do módulo já está decidida (planta vista de cima com cômodo acendendo; armário e geladeira abertos; caderno de receitas; cardápio como quadro de cozinha). As direções variam em como realizá-la, não em trocá-la.
- Cada direção com:
  - planta mais lista;
  - editor de cômodos;
  - rotina e pendência;
  - mercado e estoque;
  - caderno, receita e modo cozinha;
  - semana;
  - importar e revisar.

  Claro e escuro.
- HTML estático em `prototipos/fase-3/`, com dados fictícios e botão que alterna para a visualização iPhone. Confira cada um no Chrome com captura de tela antes de me mostrar (protótipo pode; o app real não).

**Etapa B: implementação**, só depois que eu escolher. Faça as levas (a), (b) e (c) em sequência, sem parar para teste entre elas. Pare só quando precisar de algo que só eu posso fazer (SQL, chave, publicar).
- Sem dependência nova se o que já existe resolver.
- Me guie passo a passo no que só eu posso fazer, um passo por vez, esperando minha confirmação, com caminhos exatos de cada tela, explicado como para um leigo. Segredos nunca no chat nem no código; gere-os direto para a área de transferência ou para `.env.local`.
- **SQL:** não use o Claude in Chrome. Copie a migração para a minha área de transferência (`Get-Content -Raw <arquivo> | Set-Clipboard`) e me passe o link do SQL Editor (`https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`). Eu rodo e conto o resultado. A migração roda antes de publicar o código que depende dela.
- Peça autorização antes de cada envio ao GitHub (publicar).
- Não teste o app pelo Claude in Chrome. Rode typecheck, os testes `*.check.ts` e `npx next build` antes de pedir para publicar.

## Pronto quando
- Desenho a planta; um cômodo acende quando tem rotina atrasada ou pendência.
- Marco uma rotina como feita e o prazo recomeça a partir de hoje.
- A lista de mercado abre e marca sem internet no iPhone.
- Um item acabando vai para a lista; marcado como comprado, entra no estoque.
- Importo uma receita de um link e reviso antes de salvar; o modo cozinha mantém a tela acesa.
- Monto a semana; "cozinhei" baixa o estoque depois de eu confirmar.
- Pendências e refeições aparecem na Agenda e no Início.
- As tabelas novas entram no backup.

No fim, diga o que você conferiu (typecheck, testes, build) e o que não, marque as pendências no `ROADMAP.md` e acrescente a seção "Fase 3" ao `TESTES.md`.
