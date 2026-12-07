# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 (App Router, Server Actions) + React 19 + TypeScript, CSS puro, banco Postgres no Supabase (acessado só pelo servidor, com o driver `postgres`), deploy na Vercel. Escolha confirmada pelo usuário em 16/11/2026; banco trocado de Turso para Supabase em 07/12/2026.

## Users

- **Colaboradores do salão** (cabeleireiras, manicures, auxiliares): lançam os serviços que fizeram em um tablet compartilhado no salão, entre um atendimento e outro, em pé, com pouca paciência para telas. Não digitam preço.
- **Administração** (Rafaella Leitão, dona): mantém funcionários e serviços (preço e comissão) e paga as comissões.

## Product Purpose

Controlar as comissões do salão Rafaella.Leitão. O funcionário registra o atendimento no tablet (cliente e serviços, só entre os serviços que a administração liberou para ele) e a comissão entra na hora; a administração paga. Sucesso: fechamento de comissões sem planilha e sem conta à mão. Mudança de 18/11/2026: o usuário tirou caixa, conferência, visão geral, clientes e despesas.

## Positioning

Comissão fixa em reais por serviço, que só cai nos dias da semana marcados, lançada pelo próprio funcionário com PIN e sem etapa de aprovação.

## Operating Context

- Tablet fixo no salão, usado por várias pessoas no mesmo dia: cada lançamento começa escolhendo o nome e digitando o PIN, e a sessão se encerra sozinha.
- Salão claro e iluminado; mãos ocupadas ou com produto. Alvos de toque grandes, poucos passos.
- Funcionamento: terça a domingo (confirmado pelo usuário em 18/11/2026). Horários do site: terça a sexta 8h–18h, sábado 8h–17h; horário de domingo não informado. Fuso America/Recife.
- A administração usa computador ou celular, normalmente no fechamento (pagamento de comissões).

## Capabilities and Constraints

- Serviços e comissões vêm do catálogo cadastrado no admin. Desde 20/11/2026 o app controla só comissão, sem preço nem tamanho (decisão do usuário): o colaborador só escolhe o serviço.
- Comissão é um valor fixo em reais por serviço que só cai nos dias da semana marcados para ele (por ora sexta e sábado para todos, decisão de 20/11/2026); nos outros dias o serviço é registrado sem comissão (esclarecido pelo usuário em 19/11/2026). Vale o dia do lançamento. A comissão não é dividida: fica inteira com o funcionário que começou o atendimento, que é quem lança. Cada funcionário só faz os serviços que a administração marcou para ele (esclarecido em 19/11/2026); por padrão todos fazem todos, e a administração restringe quem tem função específica (20/11/2026).
- Sem validação (decisão do usuário em 18/11/2026): o lançamento já conta como comissão a pagar. Erros se corrigem apagando o lançamento (o próprio funcionário no mesmo dia, ou a administração antes de pagar).
- Tablet: depois de 10 s sem toque, mostra uma tela de descanso com um vídeo real de cabelo loiro ao vento (Mixkit, licença de uso comercial livre; trocado a pedido do usuário em 20/11/2026) e a marca; um toque volta. Na escolha do nome, cada pessoa pode pôr a própria foto (ícone de câmera + PIN); o admin também troca.
- Valores em reais, armazenados em centavos.
- Em aberto: comissão de Luzes no silicone, Mechas papel, Morena iluminada, Maquiagem, Teste de mecha e Avaliação (estão na Tabela de Comissões sem valor; ficaram fora do catálogo).

## Brand Commitments

Nome do salão no sistema: **Rafaella.Leitão** (antes Cor & Corte by Rafaella Leitão; renomeado a pedido do usuário em 18/11/2026), Olinda/PE. Paleta do site: carvão quente `#1d1a17`, caramelo `#8b5a2b`, mel `#e2b96f`, areia `#d4d0c8`. Tipografia Hanken Grotesk. Voz direta, em português do Brasil.

## Evidence on Hand

- Catálogo real de serviços e preços em `../cor-e-corte-site/src/data/categories.json` e `combos.json` (copiado para `src/lib/catalogo.json`).
- Horários em `../cor-e-corte-site/src/data/hours.json`.
- Equipe e comissões reais recebidas em 20/11/2026 (Lista de Serviços e Tabela de Comissões, imagens de WhatsApp): catálogo em `src/lib/catalogo.json`, equipe em `scripts/seed-salao.mjs`.

## Product Principles

1. Lançar um atendimento leva menos de um minuto e nenhum campo de texto obrigatório além do cliente.
2. Corrigir um erro é apagar o lançamento antes de pagar; nada exige aprovação.
3. Todo número do admin fecha com as linhas que o compõem.
4. O colaborador vê o que lançou e em que estado está: transparência reduz disputa.
