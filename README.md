# Rafaella.Leitão · Comissões

Controle de comissões do salão. Os funcionários lançam os atendimentos no tablet e a comissão entra na hora; a administração acompanha e paga.

- `/` tela do tablet: escolhe o nome, digita o PIN, lança cliente e serviços (só aparecem os serviços liberados para ele). Depois de 10 s sem toque, mostra a tela de descanso (vídeo de cabelo loiro com a marca do salão); um toque volta.
- `/admin` painel (senha `ADMIN_PASSWORD`): **Comissões**, **Funcionários** e **Serviços**.

## Rodar

```sh
npm install
cp .env.example .env.local   # defina DATABASE_URL, ADMIN_PASSWORD e SESSION_SECRET
npm run dev                  # http://localhost:3000
```

O banco é o Postgres do Supabase, em `DATABASE_URL` (Supabase > Project > Connect > **Transaction pooler**, porta 6543, com a senha do banco). Desenvolvimento e produção usam o mesmo banco: o que se faz em `npm run dev` vale para o salão. As tabelas e o catálogo de serviços (`src/lib/catalogo.json`) são criados no primeiro acesso, se não existirem.

Só o servidor do app acessa os dados. As tabelas têm RLS ligado e nenhuma política: a chave pública do Supabase (publishable/anon) não lê nem grava nada. Não crie políticas nem use a chave pública no navegador sem pensar nisso: os dados dos clientes ficariam expostos.

- `npm run db:salao` cadastra a equipe real (Henrique, Thayna, Ray, Edsangela, Elly, Nice, Tarcila, Suenia, Micaelly, Bárbara, Amanda) com PINs sorteados (mostrados no terminal e anotados como comentário no fim do `.env.local`, que não vai para o git) e libera todos os serviços para todos. Só roda se ainda não houver funcionários.
- `npm run db:recriar -- --sim` **apaga tudo** (inclusive clientes, lançamentos e pagamentos) e roda o anterior.

## Como a comissão é calculada

- O app controla só comissão, não preço: o funcionário escolhe o serviço e a comissão vem do catálogo.
- Cada serviço tem uma **comissão fixa em reais** que só cai nos **dias da semana marcados** para ele. Por enquanto todos estão em **sexta e sábado** (padrão também para serviços novos). Nos outros dias o atendimento é registrado normalmente, mas não gera comissão.
- Vale o dia em que o atendimento é lançado. O valor é copiado para o lançamento: mudar o catálogo não altera o passado.
- A comissão não é dividida: fica inteira com quem começou o atendimento, que é quem lança no tablet.
- Cada funcionário só vê no tablet os serviços marcados para ele. Por padrão todos fazem tudo (funcionário novo vem com todos os serviços marcados, serviço novo vem com toda a equipe). Para restringir quem tem função específica, desmarque em **Funcionários** (serviços que a pessoa faz) ou em **Serviços** (quem faz o serviço). O botão "Liberar todos os serviços para todos", em Funcionários, volta a marcar tudo para todo mundo.
- Não há conferência: o lançamento já conta como comissão a pagar. Para corrigir erros, o funcionário apaga um lançamento seu do mesmo dia em "Meus lançamentos", e a administração pode apagar qualquer lançamento ainda não pago em Comissões > Ver lançamentos.
- Pagar registra o pagamento de tudo o que está em aberto para aquele funcionário; dá para desfazer.
- Para pagar todo mundo de uma vez: escolha o período e clique em **Baixar planilha**. Depois do download aparece "Confirmar o pagamento das comissões de X a Y?", com a lista de quem recebe e o total. Confirmar registra um pagamento por funcionário, só dos atendimentos daquele período (o que for de outras datas continua em aberto). Cada pagamento pode ser desfeito em "Pagamentos registrados".

## Convites de retorno (WhatsApp)

Em **Convites**, a lista de clientes que não voltam há 30 a 60 dias (editável), com telefone válido, que não pediram para sair e não foram convidados nos últimos 30 dias nem desde a última visita. A regra fica em `src/lib/elegibilidade.ts` e vale para a lista e para o aviso do topo de Comissões.

- "Enviar no WhatsApp" abre `wa.me` com a mensagem pronta no WhatsApp do salão: quem envia é a pessoa, apertando enviar. O app não usa API do WhatsApp nem envia nada sozinho.
- O convite fica registrado em `return_invites` e o cliente sai da lista. "Desfazer" aparece por 8 s.
- "Ignorar" tira o cliente da lista e do aviso sem enviar nada (fica em `return_invites` com `ignorado = 1`). Ele volta depois de uma nova visita, como quem foi convidado. "Desfazer" aparece por 8 s.
- "Pediu para não receber" marca `opt_out_whatsapp` (para quem responder SAIR).
- Mensagem e prazos em **Convites > Configurações e mensagem**. A frase de descadastro é obrigatória.
- Última visita = lançamento mais recente no app ou, para quem veio da lista antiga, o último agendamento de lá (`ultima_visita_importada`).
- Telefones ficam em E.164 sem "+" (`5581999998888`). No tablet, o WhatsApp do cliente novo é obrigatório.

Importar a lista de clientes do sistema antigo (CSV "clientesEstabelecimento"):

```sh
npm run clientes:importar -- ~/Downloads/arquivo.csv --simular   # mostra o que faria
npm run clientes:importar -- ~/Downloads/arquivo.csv             # grava no Supabase
```

Pode repetir com uma lista mais nova: não duplica clientes.

Testes: `npm test`.

## Planilha

Em **Comissões**, "Baixar planilha" gera um Excel (`.xlsx`) do período escolhido com três abas:

- **Resumo:** por funcionário, atendimentos, comissão gerada, pago no período e saldo a pagar hoje.
- **Comissões:** uma linha por funcionário em cada atendimento (data, dia, hora, cliente, serviços, comissão e se já foi paga).
- **Serviços:** cada serviço feito, com a comissão.

Em "Ver lançamentos" de um funcionário há o link para a planilha só dele.

## Publicar (Vercel + Supabase)

1. Na Vercel, em **Settings > Environment Variables**, defina `DATABASE_URL` com a mesma connection string do `.env.local` (Transaction pooler, porta 6543). Sem ela, a página mostra "Banco não configurado".
2. Defina também `ADMIN_PASSWORD` e `SESSION_SECRET` (gere um novo com `openssl rand -hex 32`).
3. Faça um novo deploy.

## Antes de usar de verdade

- O catálogo já vem com as comissões da Lista de Serviços de 20/11/2026. Serviços da Tabela de Comissões sem valor definido (Luzes no silicone, Mechas papel, Morena iluminada, Maquiagem, Teste de mecha, Avaliação) ainda não estão cadastrados: crie em **Serviços** quando houver valor.
- Rode `npm run db:salao` (ou cadastre em **Funcionários**) e entregue os PINs em particular. Desmarque os serviços de quem tem função específica.

## Vídeo da tela de descanso

`public/video/descanso.mp4` (e a capa `descanso.jpg`) vem do vídeo "Air moving a girl's hair on the roof of a building", do Mixkit: https://mixkit.co/free-stock-video/air-moving-a-girls-hair-on-the-roof-of-a-36468/. Licença Mixkit Stock Video Free License: uso comercial livre, sem crédito obrigatório. Foi editado para emendar o fim no começo com uma transição de 1 s (loop sem corte), 1280×720, sem som, cerca de 1 MB. Para trocar, substitua os dois arquivos mantendo os nomes.

## Fotos da equipe

Cada pessoa pode pôr a própria foto no tablet: toque no ícone de câmera ao lado do nome e confirme com o PIN. A administração também troca ou tira a foto em **Funcionários**. A foto é reduzida no aparelho (quadrada, 320 px) e guardada no banco.
