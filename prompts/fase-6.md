# Fase 6: Pessoas, Lugares e Wishlist

Vamos construir a fase 6 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/pessoas.md`, `modulos/lugares.md`, `modulos/wishlist.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (05/12/2026)
- Fases 0 a 5 concluídas e publicadas (`brennosoares1411-sudo/nucleus`, `main`). App em `https://nucleus-sv1r.vercel.app`.
- O `ROADMAP.md` tem uma marcação da fase 5 ainda sem commit: leve junto no próximo envio.
- **Testes ficam para o fim.** Não peça para eu testar a cada leva: acrescente ao `TESTES.md` uma seção "Fase 6", numerada, no mesmo formato das outras.
- Rotas e menu em `lib/areas.ts` (marcar `pronto: true`). Wishlist é da área Dinheiro; Pessoas e Lugares, da área Mundo.
- Reaproveitar, não refazer:
  - **Casco** (`app/(app)/casco.tsx`), busca Ctrl K (`app/(app)/acoes-busca.ts`) e o "+" (`app/(app)/itens.tsx`, `useItens().abrir`).
  - **Início** (`app/(app)/page.tsx`) e **Agenda** (`lib/agenda.ts`).
  - **A tabela `pessoas` já existe** (migração 0002, aniversários da Agenda): ampliar, sem perder o que está lá.
  - **Texto livre que agora vira ligação:** pessoa/lugar das tarefas (`vinculo`), `pessoa` em `acertos` (Finanças › Pessoas) e `lugar` em `looks_usados`. Não apague o texto antigo; ligue quando der para reconhecer e me mostre o que não deu.
  - **Finanças:** o simulador (a partir de um item da Wishlist, pendente desde a fase 2) e a caixinha.
  - **Fotos:** Supabase Storage em bucket privado, comprimidas no aparelho, como no Guarda-roupa e no Diário.
  - **Diário e Notas:** "O que aconteceu" (`app/(app)/diario/aconteceu.tsx`) ganha lugares e pessoas; o `@` do editor (`app/(app)/anotacoes/editor.tsx`) passa a citar pessoas, lugares e itens da Wishlist.
  - **Backup** (`lib/backup.ts`, `lib/drive.ts`): toda tabela nova entra em `TABELAS`; fotos copiadas para o Drive.
  - **Banco:** a nova migração é `0009_mundo.sql`, com RLS em toda tabela.
  - **Teste rodável** `node lib/x.check.ts` (sem imports com alias) para a lógica com regra.
- Cultura, Treino e Documentos ainda não existem: não construa.

## Regras
- **Pessoas nunca vai ao Gemini** nem a outro serviço externo, inclusive na importação.
- **Wishlist:** só item não consumível (consumível é do mercado). "Comprei" não lança nada em Finanças. Sem presentes para outros (ficam em Pessoas). Roupa comprada pode ir para o Guarda-roupa.
- Nenhum registro duplicado entre módulos.
- Custo zero.

## Escopo, em levas
- **(a) Pessoas:** mural, ficha, grupos, ligações, árvore opcional, encontros e "há quanto tempo não vejo", aniversários, presentes, linha do tempo, importação com lista de seleção (Google Contatos, vCard, Instagram, Facebook).
- **(b) Lugares:** mapa, lugar, visitas com data/companhia/comida/nota/foto, quero ir/já fui, sorteio com filtros, passaporte, importar salvos do Google Maps, colar link.
- **(c) Wishlist:** vitrine, item com várias lojas, preço 1x/dia com histórico e aviso de queda, espera e "ainda quero?", caixinha, simular, "comprei" e arquivo.

## Confirmar na documentação atual antes de decidir
- Formato atual dos arquivos de exportação (Google Contatos, vCard do iPhone, Instagram, Facebook, lugares salvos do Google Takeout). Se eu já tiver os arquivos, peça a pasta e leia só a estrutura.
- Mapa com OpenStreetMap: biblioteca, peso, política de uso dos mapas e da busca de endereço no plano grátis.
- Preço automático: quais lojas deixam ler a página a partir do servidor; o que fazer quando não deixam.
- Limites do agendamento grátis (Vercel e pg_cron) para a conferência diária de preços.

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- HTML estático em `prototipos/fase-6/`, dados fictícios, no padrão do `DESIGN.md`, claro e escuro, com botão de visualização iPhone.
- **Pessoas, 3 direções:** mural de polaroids (preferido), constelação, aglomerados com roda de aniversários.
- **Wishlist, 3 direções:** vitrine, etiquetas penduradas, mural de colagem.
- **Lugares, 1:** mapa ilustrado que enche de selos, com passaporte como histórico.
- Prefiro formatos claros e ordenados; evite composição decorativa que confunda.
- Não abra o Chrome: eu abro os HTML (me dê os caminhos completos).

**Etapa B: implementação**, só depois que eu escolher. Levas (a), (b) e (c) em sequência. Pare só quando precisar de algo que só eu posso fazer.
- Me guie um passo por vez, esperando confirmação, com caminhos exatos, como para um leigo. Segredos nunca no chat nem no código.
- **SQL:** não use o Claude in Chrome. Copie a migração para a área de transferência (`Get-Content -Raw -Encoding UTF8 <arquivo> | Set-Clipboard`) e passe o link `https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`. A migração roda antes de publicar. O upsert do Supabase não funciona com índice único parcial.
- Peça autorização antes de cada envio ao GitHub.
- Não teste o app pelo Claude in Chrome. Rode typecheck, os testes `*.check.ts` e `npx next build` antes de pedir para publicar.

## Pronto quando
- Cadastro pessoas só com o nome, importo meus contatos escolhendo quais, e vejo aniversários e linha do tempo.
- Marco lugares no mapa, registro visitas, sorteio onde ir e o passaporte enche.
- Guardo itens com várias lojas, vejo o histórico de preço e simulo a compra.
- Tabelas e fotos novas entram no backup.

No fim, diga o que você conferiu e o que não, marque as pendências no `ROADMAP.md` e acrescente a seção "Fase 6" ao `TESTES.md`.
