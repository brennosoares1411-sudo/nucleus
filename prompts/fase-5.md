# Fase 5: Diário e Anotações

Vamos construir a fase 5 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/diario-anotacoes.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (05/12/2026)
- Fases 0 a 4 concluídas e publicadas (`brennosoares1411-sudo/nucleus`, `main`). App em `https://nucleus-sv1r.vercel.app`.
- **Visual já escolhido: caderno** (encadernado, capa escura, fita). Faça **somente o protótipo do caderno**; nada de polaroids.
- **Testes ficam para o fim.** Não peça para eu testar a cada leva: acrescente ao `TESTES.md` uma seção "Fase 5", numerada, no mesmo formato das outras.
- Diário e Anotações são da área **Eu**. Rotas e menu em `lib/areas.ts` (marcar `pronto: true`).
- Reaproveitar, não refazer:
  - **Casco** (`app/(app)/casco.tsx`), busca Ctrl K (`app/(app)/acoes-busca.ts`) e o "+" (`app/(app)/itens.tsx`, `useItens().abrir`).
  - **Início** (`app/(app)/page.tsx`).
  - **Agenda** (`lib/agenda.ts`, `carregarPeriodo`) para a linha do dia; look do dia em `lib/guarda-roupa-dados.ts` (`looks_usados`); refeições do cardápio (fase 3).
  - **Fotos**: Supabase Storage em bucket privado, comprimidas no aparelho, como no Guarda-roupa.
  - **Backup** (`lib/backup.ts`, `lib/drive.ts`): toda tabela nova entra em `TABELAS`; fotos copiadas para o Drive como as das peças.
  - **Banco**: a nova migração é `0008_diario.sql`, com RLS em toda tabela (mesmo loop de políticas).
  - **Teste rodável** `node lib/x.check.ts` (sem imports com alias) para a lógica com regra.
- Treino (fase seguinte ou depois), lugares, pessoas e mídia ainda não existem: a linha do dia mostra só o que já existe. Não construa esses módulos agora.

## Regras do módulo
- **Sem IA.** Diário e anotações nunca vão ao Gemini nem a outro serviço externo.
- **Funciona offline** (Diário, Anotações, consulta e captura rápida). Veja o que o app já tem de service worker antes de propor qualquer coisa, e me diga como resolve conflito ao sincronizar.

## Escopo, em levas
- **(a) Diário:** uma página por dia, vários registros com hora, fotos, ditado do teclado, só humor (opcional), linha do dia em colagem (ocultável), "Há um ano", calendário por humor, busca, retrospectiva anual.
- **(b) Anotações:** editor de blocos bonito e fluido, sem bancos de dados; cadernos, fixadas, links com @, busca no texto. Sem etiquetas e sem grafo.
- **(c) Artigos:** ideia, rascunho, revisão, finalizado; modo foco, contagem, referências, versões; exportar Word, PDF e Markdown.

## Confirmar na documentação atual antes de decidir
- Offline em Next.js no iPhone (service worker, IndexedDB, limites do Safari).
- Editor de blocos: se há biblioteca leve que valha a dependência, ou se `contenteditable`/textarea por bloco resolve. Diga o peso e a recomendação antes de instalar.
- Exportar Word e PDF com o mínimo de dependência (impressão do navegador resolve o PDF?).

## Ordem de trabalho
**Etapa A: protótipo do caderno. Pare aqui e espere minha aprovação.**
- HTML estático em `prototipos/fase-5/`, com dados fictícios, no padrão do `DESIGN.md`, claro e escuro, com botão que alterna para a visualização iPhone.
- Telas: dia (com registros e linha do dia), calendário por humor, retrospectiva, cadernos, editor, artigos.
- Não abra o Chrome: eu abro o HTML e comento.

**Etapa B: implementação**, só depois que eu aprovar. Levas (a), (b) e (c) em sequência. Pare só quando precisar de algo que só eu posso fazer (SQL, publicar).
- Me guie um passo por vez, esperando confirmação, com caminhos exatos, como para um leigo. Segredos nunca no chat nem no código.
- **SQL:** não use o Claude in Chrome. Copie a migração para a área de transferência (`Get-Content -Raw <arquivo> | Set-Clipboard`) e passe o link `https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`. A migração roda antes de publicar. O upsert do Supabase não funciona com índice único parcial.
- Peça autorização antes de cada envio ao GitHub.
- Não teste o app pelo Claude in Chrome. Rode typecheck, os testes `*.check.ts` e `npx next build` antes de pedir para publicar.

## Pronto quando
- O diário parece um caderno; escrevo vários registros no dia, com fotos e humor.
- A linha do dia reúne o que já existe no app; o calendário por humor, "Há um ano" e a retrospectiva funcionam.
- Anotações com blocos, cadernos, fixadas, @ e busca; artigos com versões e exportação.
- Escrevo sem internet e sincroniza depois sem perder nada.
- Tabelas e fotos novas entram no backup.

No fim, diga o que você conferiu e o que não, marque as pendências no `ROADMAP.md` e acrescente a seção "Fase 5" ao `TESTES.md`.
