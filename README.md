# Rafaella.Leitão · Comissões

Aplicativo de controle de comissões do salão. Os funcionários registram no tablet cada atendimento que fazem, e a comissão é calculada na hora. A administração acompanha tudo pelo painel, paga as comissões, cuida do cadastro da equipe e dos serviços e manda convites de retorno pelo WhatsApp para clientes que estão sumidas.

Este documento explica como usar cada parte, passo a passo. A parte técnica (instalação, banco de dados, publicação) fica no fim, na seção [Parte técnica](#parte-técnica).

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Primeiros passos](#2-primeiros-passos)
3. [Tablet: o dia a dia dos funcionários](#3-tablet-o-dia-a-dia-dos-funcionários)
4. [Painel da administração](#4-painel-da-administração)
5. [Como a comissão é calculada](#5-como-a-comissão-é-calculada)
6. [Dúvidas comuns e problemas](#6-dúvidas-comuns-e-problemas)
7. [Parte técnica](#parte-técnica)

---

## 1. Visão geral

O aplicativo tem duas partes, abertas no navegador (Chrome, Safari etc.) pelo mesmo endereço do site:

| Parte | Endereço | Quem usa | Para quê |
| --- | --- | --- | --- |
| **Tablet** | a página inicial do site (`/`) | Funcionários | Registrar os atendimentos e ver as próprias comissões |
| **Painel da administração** | o endereço do site com `/admin` no fim | Dona do salão / gerência | Pagar comissões, cadastrar equipe e serviços, mandar convites |

Algumas palavras que aparecem no app:

- **Lançamento** (ou atendimento): o registro de um atendimento feito, com a cliente, os serviços e a comissão.
- **Comissão**: o valor em reais que o funcionário ganha por serviço. Cada serviço tem o seu valor, que só vale em alguns dias da semana (veja a [seção 5](#5-como-a-comissão-é-calculada)).
- **A pagar** / **em aberto**: comissão já gerada que ainda não foi paga ao funcionário.
- **PIN**: senha de 4 números de cada funcionário. É como a assinatura dele no tablet.

Tudo o que é feito no tablet aparece no painel na hora, e vice-versa: os dois usam o mesmo banco de dados.

---

## 2. Primeiros passos

Antes de a equipe começar a usar, a administração confere:

1. **Entrar no painel**: abra o endereço do site com `/admin` no fim e digite a senha do painel.
2. **Serviços**: em **Serviços**, confira se a lista está completa e se a comissão (em reais) e os dias de comissão de cada serviço estão certos. Serviços que ainda não têm valor definido (Luzes no silicone, Mechas papel, Morena iluminada, Maquiagem, Teste de mecha, Avaliação) não estão cadastrados: crie quando houver valor. Veja [4.6](#46-serviços).
3. **Equipe**: em **Funcionários**, confira se todo mundo está cadastrado, com um PIN. Desmarque os serviços que cada pessoa *não* faz (por padrão todo mundo faz tudo). Veja [4.5](#45-funcionários).
4. **Entregar os PINs**: passe a cada funcionário o seu PIN **em particular**. Quem souber o PIN de outra pessoa pode lançar no nome dela.
5. **Deixar o tablet pronto**: abra a página inicial do site no tablet do salão e deixe-o ligado na tomada. Dica: no Safari ou Chrome, use "Adicionar à tela de início" para abrir o app como um aplicativo.

---

## 3. Tablet: o dia a dia dos funcionários

### 3.1 Entrar

1. Na tela **"Quem está lançando?"**, toque no **seu nome**.
2. Digite o seu **PIN de 4 números** no teclado da tela. Ao completar os 4 números, ele confere sozinho.
3. Se o PIN estiver certo, abre a tela de lançamento.

Detalhes:

- No topo aparecem a data e a hora. Quando o dia de hoje paga comissão em algum serviço, aparece também o aviso **"Hoje tem comissão"**.
- Errou um número? Toque na tecla de apagar (a seta com um X). Para voltar à lista de nomes, toque em **Voltar** (ou na tecla Esc, se houver teclado).
- **PIN errado 5 vezes seguidas bloqueia o acesso daquela pessoa por 5 minutos.** Depois disso dá para tentar de novo. Se a pessoa esqueceu o PIN, a administração cria um novo em **Funcionários**, e isso também desbloqueia na hora.
- Quem estiver marcado como inativo no painel não aparece na lista de nomes.

### 3.2 Lançar um atendimento

A tela de lançamento tem duas abas no topo: **Novo lançamento** (aberta ao entrar) e **Meus lançamentos**. À direita fica um resumo, a "comanda", com a cliente, os serviços escolhidos e a sua comissão.

**Passo 1: escolher a cliente**

- No campo **"Nome ou telefone do cliente"**, digite pelo menos 2 letras do nome (ou 4 números do telefone). Aparecem até 8 clientes parecidas. O telefone aparece escondido, só com o final (ex.: "final 5277"), para ninguém ver o número inteiro.
- Toque na cliente certa.
- **Cliente nova?** Toque em **"Cadastrar cliente novo"** e preencha:
  - **Nome do cliente** (obrigatório);
  - **WhatsApp** com DDD (obrigatório), ex.: (81) 9 9999-8888. O número é usado depois para os convites de retorno;
  - **Data de nascimento** (opcional), no formato DD/MM/AAAA.
- Escolheu a pessoa errada? Toque em **Trocar** e escolha de novo.

Se você cadastrar como nova uma cliente que já existe, com o mesmo nome e o mesmo WhatsApp, o app reconhece e não cria cliente repetida.

**Passo 2: escolher os serviços**

- Os serviços aparecem separados por categoria. Toque na categoria (os botões arredondados) para ver os serviços dela, ou use **"Buscar serviço"** para procurar pelo nome.
- **Toque no serviço para adicionar** à comanda. Fez o mesmo serviço duas vezes? Toque duas vezes: um numerozinho mostra quantos estão na comanda.
- Para tirar um serviço, toque no **X** ao lado dele, na comanda.
- Só aparecem os serviços liberados para você pela administração. Se faltar algum, peça para marcarem em **Funcionários**.
- Embaixo de alguns serviços aparece em que dias eles pagam comissão (ex.: "comissão: sex e sáb"). Num dia sem comissão, a comanda mostra "sem comissão hoje" ao lado do serviço.

**Passo 3 (opcional): observação**

- Toque em **"Adicionar observação"** para escrever algo que a administração precisa saber (até 300 letras).

**Passo 4: registrar**

- Confira a comanda: cliente, serviços e **Sua comissão**.
- Toque em **"Registrar atendimento"**. Se o botão não funcionar, a tela diz o que falta: "Escolha o cliente para registrar." ou "Adicione pelo menos um serviço.".

### 3.3 Depois de registrar

Aparece a tela **"Atendimento registrado"**, com a cliente e a sua comissão. A comissão já entrou na sua conta: não precisa de aprovação de ninguém.

- **"Lançar outro atendimento"**: começa um novo lançamento sem precisar do PIN de novo.
- **"Sair agora"**: volta para a lista de nomes. Se você não tocar em nada, o app sai sozinho depois de 12 segundos (a contagem aparece no botão). Assim o próximo funcionário não lança no seu nome por engano.

### 3.4 Meus lançamentos

Na aba **Meus lançamentos** você vê:

- **A receber**: toda a comissão que você já gerou e ainda não recebeu.
- **Comissão no mês**: quanto você gerou no mês atual.
- **Hoje**: cada lançamento seu de hoje, com a hora, a cliente, os serviços e a comissão de cada um.

**Errou um lançamento?** Toque em **"Apagar lançamento"** e lance de novo, do jeito certo. Só dá para apagar lançamentos **de hoje**, **feitos por você** e **que ainda não foram pagos**. Para corrigir um lançamento de outro dia, peça à administração (veja [4.2](#42-comissões)).

### 3.5 Sair

- Toque em **Sair** (no canto de cima, ao lado do seu nome) quando terminar.
- Por segurança, o app sai sozinho depois de **4 minutos sem nenhum toque**. Se isso acontecer no meio de um lançamento, é só entrar de novo com o PIN.

### 3.6 Pôr ou trocar a sua foto

A foto aparece na lista de nomes e ajuda cada pessoa a se achar mais rápido.

1. Na tela "Quem está lançando?", toque no **ícone de câmera** ao lado do seu nome.
2. Digite o seu PIN.
3. Toque em **"Tirar ou escolher foto"**: dá para tirar na hora ou escolher uma da galeria. Rosto centralizado, de frente e com boa luz.
4. Ficou boa? Toque em **"Salvar foto"**. Se não, escolha outra.

A administração também pode trocar ou tirar a foto pelo painel.

### 3.7 Tela de descanso

Depois de **10 segundos sem ninguém tocar no tablet**, aparece uma tela de descanso com um vídeo, o logo do salão e a hora. É só **tocar em qualquer lugar** para voltar exatamente para onde estava. Nada se perde.

---

## 4. Painel da administração

### 4.1 Entrar e sair

- Abra o endereço do site com **`/admin`** no fim (ou toque em **Administração**, no rodapé da tela do tablet).
- Digite a **senha do painel** e toque em **Entrar**. O painel fica aberto naquele aparelho por 7 dias.
- Para sair, use **Sair** no menu. Faça isso sempre que usar o painel em um aparelho que outras pessoas usam, como o tablet do salão.

O menu tem quatro telas: **Comissões**, **Convites**, **Funcionários** e **Serviços**. No computador ele fica à esquerda; em telas menores, no topo. Há também o atalho **Tela do tablet**, que abre a tela dos funcionários.

### 4.2 Comissões

É a tela principal: mostra quanto cada pessoa tem a receber e é onde as comissões são pagas.

**Escolher o período**

No topo, escolha o período que quer ver: **Hoje**, **7 dias**, **Este mês** (o padrão), **Mês passado** ou **30 dias**. Para outras datas, preencha **De** e **Até** e toque em **Ver**.

O período muda os números de "gerado" e "pago". O valor **"A pagar"** é sempre o total em aberto **de qualquer data**, porque é o que a pessoa tem para receber hoje.

**Os números do topo**

- **A pagar agora**: soma de tudo o que ainda não foi pago, de toda a equipe.
- **Gerado no período**: comissão gerada pelos atendimentos do período escolhido.
- **Pago no período**: o que foi pago dentro do período.

**Tabela "Por funcionário"**

Uma linha por pessoa, com: quanto tem **a pagar**, quantos **atendimentos** fez no período, a comissão **gerada** e **paga** no período e a data do **último pagamento**.

**Ver os lançamentos de uma pessoa (e apagar um lançamento errado)**

1. Na linha do funcionário, toque em **"Ver lançamentos"**. Aparece a lista dos lançamentos dele **ainda não pagos**: quando, cliente, serviços e comissão.
2. Para apagar um lançamento errado, toque em **Apagar** e depois em **Confirmar**. A comissão dele sai do valor a pagar. Lançamentos já pagos não podem ser apagados (desfaça o pagamento antes, se precisar).
3. Nessa lista há também o link para baixar **a planilha só daquela pessoa**.
4. Toque em **Fechar** para esconder a lista.

**Pagar uma pessoa**

1. Na linha do funcionário, toque em **Pagar**.
2. Se quiser, escreva como pagou (ex.: "Pix", "dinheiro").
3. Toque em **"Registrar R$ …"**. Todo o valor em aberto daquela pessoa, de qualquer data, fica marcado como pago.

Importante: o app **não transfere dinheiro**. Ele só anota que você pagou. Faça o Pix ou o pagamento em dinheiro normalmente e registre aqui.

**Pagar todo mundo de uma vez (fechamento do período)**

É o jeito mais prático de fechar a semana ou o mês:

1. Escolha o período (ex.: **Mês passado**).
2. Toque em **"Baixar planilha"**. O arquivo Excel com o período é baixado (veja [4.3](#43-planilha)).
3. Logo depois aparece a pergunta **"Confirmar o pagamento das comissões de … ?"**, com a lista de quem recebe quanto e o total.
4. Se você já pagou (ou vai pagar agora), escreva como pagou (opcional) e toque em **"Confirmar pagamento de R$ …"**. Se ainda não pagou, toque em **"Agora não"**: a planilha fica baixada e nada é registrado.

Aqui só entram os atendimentos **daquele período**. O que for de outras datas continua em aberto. O app registra um pagamento separado para cada pessoa, e cada um pode ser desfeito sozinho.

**Pagamentos registrados (e desfazer)**

No fim da tela fica a lista dos pagamentos do período: data, funcionário, valor, quantos atendimentos e a observação. Registrou um pagamento por engano? Toque em **Desfazer** na linha dele: os atendimentos voltam a ficar "a pagar".

**Aviso de convites**

Quando há clientes para convidar a voltar, aparece no topo da tela um aviso como "Existem 12 clientes que não retornam há 30 dias.", com o botão **"Ver e enviar"**, que leva à tela [Convites](#44-convites).

### 4.3 Planilha

O botão **"Baixar planilha"** gera um arquivo do Excel (`.xlsx`) do período escolhido. Abre no Excel, no Google Planilhas ou no Numbers. Ele tem três abas:

- **Resumo**: uma linha por funcionário, com atendimentos, comissão gerada no período, quanto foi pago no período, quanto tem a pagar hoje e a data do último pagamento. Na última linha, os totais.
- **Comissões**: uma linha por atendimento, com data, dia da semana, hora, funcionário, cliente, serviços, comissão e se já foi paga ("Pago em …" ou "A pagar").
- **Serviços**: cada serviço feito, um por linha, com a comissão. Mostra R$ 0,00 quando o serviço não pagava comissão naquele dia.

A planilha de uma só pessoa fica em **Ver lançamentos** daquela pessoa.

### 4.4 Convites

Serve para chamar de volta clientes que estão há um tempo sem vir ao salão, com uma mensagem pronta no WhatsApp.

**A lista "Para convidar hoje"**

Aparecem as clientes que:

- não voltam há um certo tempo (padrão: **de 30 a 60 dias**);
- têm um celular válido cadastrado;
- não pediram para não receber mensagens;
- não receberam (nem tiveram ignorado) um convite nos últimos 30 dias, nem desde a última visita.

Quem está há mais tempo sem voltar aparece primeiro. Cada linha mostra o nome, o telefone, a data da última visita, há quantos dias foi e o último serviço feito (com quem), quando ele foi lançado no app.

**Enviar um convite**

1. Toque em **"Enviar no WhatsApp"**. O WhatsApp abre com a conversa da cliente e a mensagem já escrita.
2. Confira a mensagem e **aperte enviar no WhatsApp**. O app **nunca envia nada sozinho**: quem envia é você.
3. A cliente sai da lista e o convite fica registrado. Tocou na cliente errada? Use **Desfazer** no aviso que aparece por alguns segundos.

O WhatsApp abre no aparelho em que você está. Use o aparelho (ou o WhatsApp Web) com o número do salão.

**Ignorar**

Toque em **Ignorar** quando não quiser convidar aquela cliente agora. Ela sai da lista e do aviso da tela Comissões **sem receber nada**. Ela só volta a aparecer depois de uma **nova visita** (se de novo ficar o tempo mínimo sem voltar). Também dá para desfazer logo depois.

**Pediu para não receber**

Se a cliente responder **SAIR**, ou pedir para não receber mensagens, toque em **"Pediu para não receber"** e depois em **"Confirmar: não enviar mais"**. Ela **nunca mais** aparece na lista de convites. Marcou por engano? Use **Desfazer** no aviso que aparece logo em seguida.

**Configurações e mensagem**

No fim da tela, toque em **Editar**, em "Configurações e mensagem", para mudar:

- **Mínimo de dias sem voltar** e **Máximo de dias sem voltar**: quem entra na lista. Ex.: 30 e 60 = clientes cuja última visita foi há 30 a 60 dias.
- **Dias entre convites**: a mesma cliente não recebe dois convites nesse intervalo.
- **Mensagem**: o texto do convite. Ao lado aparece **"Como o cliente vai ler"**, uma prévia com um exemplo. Dá para usar estas palavras entre chaves, que o app troca pelos dados da cliente:
  - `{nome}`: o primeiro nome da cliente;
  - `{dias}`: há quantos dias ela não vem;
  - `{ultimo_servico}`: o último serviço que ela fez (ex.: "escova e hidratação");
  - `{salao}`: o nome do salão.
- A frase **"Se não quiser mais receber mensagens assim, é só responder SAIR."** é obrigatória: sem ela não dá para salvar. É o que permite à cliente sair da lista.
- **"Usar a mensagem padrão"** volta para o texto original.

Toque em **"Salvar configurações"**. A área fecha sozinha e aparece o aviso de que foi salvo. **Cancelar** (ou **Fechar**) fecha sem salvar.

### 4.5 Funcionários

Aqui ficam quem pode lançar no tablet e os serviços que cada um faz.

**A lista "Equipe"**

Uma linha por pessoa, com a função, quantos serviços ela faz ("todos", um número ou "nenhum", em vermelho) e a situação (**Ativo** ou **Inativo**).

**Cadastrar um funcionário novo**

1. Toque em **"+ Novo funcionário"**.
2. Preencha:
   - **Nome**;
   - **Função** (opcional), ex.: cabeleireira, manicure, auxiliar;
   - **PIN de 4 números**. Não vale 1234 nem números repetidos como 1111. Anote e entregue à pessoa em particular;
   - **Serviços que faz**: vêm todos marcados; desmarque os que a pessoa não faz. **"Marcar tudo"** e **"Desmarcar tudo"** valem para a lista inteira; o botão **"Todos"**, ao lado do nome de cada categoria, marca ou desmarca só aquela categoria.
3. Toque em **Cadastrar**. O formulário fecha e a pessoa já aparece no tablet.

**Editar um funcionário**

1. Toque na linha da pessoa (ou em **Editar**, no fim da linha). A linha fica destacada e abre o formulário logo abaixo.
2. Mude o que precisar:
   - **Foto**: **"Pôr foto"** ou **"Trocar foto"**, e **"Tirar foto"** para remover;
   - **Nome** e **Função**;
   - **Novo PIN**: deixe vazio para manter o atual. Trocar o PIN também **desbloqueia** quem errou o PIN 5 vezes;
   - **Serviços que faz**: só estes aparecem no tablet para a pessoa;
   - **Ativo (aparece no tablet)**: desmarque para quem saiu do salão ou está afastado. A pessoa some do tablet, mas o histórico de lançamentos e pagamentos continua guardado. Para voltar, é só marcar de novo.
3. Toque em **"Salvar alterações"**. O formulário fecha, aparece o aviso "Salvo." e a linha brilha por um instante.

Não existe "excluir funcionário": use o **Ativo** desmarcado. Assim nada do histórico se perde.

**Liberar todos os serviços para todos**

O botão **"Liberar todos os serviços para todos"**, no topo da lista, marca todos os serviços para toda a equipe. Ele **não desmarca nada**. Use quando quiser voltar ao padrão e depois restringir pessoa por pessoa.

### 4.6 Serviços

Aqui fica o catálogo de serviços, com a comissão de cada um.

**A lista "Catálogo"**

Os serviços aparecem separados por categoria. Cada linha mostra a **comissão** em reais e, embaixo, os **dias** em que ela cai (ex.: "sex e sáb"), **quem faz** ("todos", um número ou "ninguém", em vermelho) e a situação (**Ativo** ou **Inativo**).

**Cadastrar um serviço novo**

1. Toque em **"+ Novo serviço"**.
2. Preencha:
   - **Nome do serviço**;
   - **Categoria**: comece a digitar e escolha uma que já existe, ou escreva uma nova para criar outra categoria;
   - **Comissão (R$)**: o valor fixo que o funcionário ganha, ex.: 15,00. Use 0 para serviços sem comissão;
   - **Dias em que a comissão cai**: marque os dias (terça a domingo). Vêm marcados **sexta e sábado**. Nos outros dias o serviço é lançado normalmente, mas **não gera comissão**;
   - **Quem faz**: vêm todos marcados; desmarque quem não faz.
3. Toque em **Cadastrar**.

**Editar um serviço**

Toque na linha (ou em **Editar**), mude o que precisar e toque em **"Salvar alterações"**. Também há a opção **Ativo (aparece no tablet)**: desmarque para tirar um serviço do tablet sem perder o histórico.

**Mudar a comissão não altera o passado.** O valor vale para os próximos lançamentos. O que já foi lançado continua com o valor da época.

### 4.7 Como funciona a edição (em qualquer tela)

Funcionários, Serviços e as configurações dos Convites seguem o mesmo padrão:

- **Abrir**: toque na linha ou em **Editar ›**. A parte aberta fica marcada com uma faixa marrom à esquerda.
- **Salvar**: **"Salvar alterações"** (ou **Cadastrar**, no caso de um novo). Ao dar certo, a edição **fecha sozinha** e aparece um aviso no topo da tela. Se faltar alguma informação, a mensagem de erro aparece em vermelho ao lado do botão e nada se perde.
- **Fechar sem salvar**: **Fechar ✕** (no lugar do "Editar"), **Cancelar** (ao lado do botão de salvar) ou a tecla **Esc**. O que foi mudado e não salvo é descartado.
- Só uma linha fica aberta por vez: abrir outra fecha a anterior (sem salvar).
- Em formulários compridos, os botões **Salvar alterações** e **Cancelar** ficam presos no rodapé da tela, sem precisar rolar até o fim.

---

## 5. Como a comissão é calculada

- O app controla **só a comissão, não o preço** do serviço. O funcionário escolhe o serviço e a comissão vem do catálogo.
- Cada serviço tem uma **comissão fixa em reais**, que só cai nos **dias da semana marcados** para ele. Hoje, todos estão marcados para **sexta e sábado**. Nos outros dias o atendimento é registrado normalmente, mas a comissão é R$ 0,00.
- Vale o **dia em que o atendimento é lançado**. Lance no mesmo dia em que fez o serviço.
- O valor fica **guardado no lançamento**: se a comissão do serviço mudar depois, os lançamentos antigos não mudam.
- A comissão **não é dividida**: fica inteira com quem lançou o atendimento no tablet.
- **Não há conferência**: o lançamento já conta como comissão a pagar na hora. Os erros são corrigidos apagando o lançamento: o funcionário apaga os seus de hoje ([3.4](#34-meus-lançamentos)), e a administração apaga qualquer lançamento ainda não pago ([4.2](#42-comissões)).

**Exemplo:** a Escova paga R$ 5,00 de comissão na sexta e no sábado. Se a Thayna fizer uma escova na sexta e lançar, ganha R$ 5,00. Se fizer na terça, o atendimento fica registrado (a cliente conta como visita), mas a comissão é R$ 0,00.

---

## 6. Dúvidas comuns e problemas

**O funcionário esqueceu o PIN ou o acesso dele ficou bloqueado.**
Em **Funcionários**, abra a pessoa, digite um **Novo PIN** e salve. O novo PIN vale na hora e desbloqueia o acesso.

**Um serviço não aparece no tablet para um funcionário.**
Confira três coisas: o serviço está **Ativo** (em Serviços); o funcionário tem o serviço marcado em **Serviços que faz** (em Funcionários); e o funcionário está **Ativo**.

**O funcionário lançou errado.**
Se foi hoje e ainda não foi pago, ele mesmo apaga em **Meus lançamentos** e lança de novo. Se não, a administração apaga em **Comissões > Ver lançamentos** daquela pessoa.

**Registrei um pagamento por engano.**
Em **Comissões**, no fim da tela, em **Pagamentos registrados**, toque em **Desfazer**. Se não achar o pagamento, escolha um período que inclua o dia em que ele foi registrado.

**Quero apagar um lançamento que já foi pago.**
Primeiro desfaça o pagamento (veja acima), depois apague o lançamento e, se for o caso, registre o pagamento de novo.

**O "A pagar" não bate com o período que escolhi.**
É de propósito: "A pagar" soma tudo o que está em aberto, de qualquer data. O período só muda as colunas "gerado" e "pago".

**Mandei o convite para a cliente errada.**
Toque em **Desfazer** no aviso que aparece logo depois. Passado esse tempo, a cliente fica como convidada e volta à lista no próximo ciclo.

**A cliente respondeu SAIR.**
Em **Convites**, toque em **"Pediu para não receber"** na linha dela (se ela ainda estiver na lista). Ela não recebe mais convites.

**A tela mostra "Banco não configurado".**
É um problema de configuração do servidor, não do uso. Veja [Publicar](#publicar-vercel--supabase).

**O tablet está mostrando um vídeo.**
É a tela de descanso. Toque na tela para voltar.

---

## Parte técnica

Esta parte é para quem cuida da instalação e da manutenção do app.

### Rodar no computador

```sh
npm install
cp .env.example .env.local   # defina DATABASE_URL, ADMIN_PASSWORD e SESSION_SECRET
npm run dev                  # http://localhost:3000
```

O banco é o Postgres do Supabase, em `DATABASE_URL` (Supabase > Project > Connect > **Transaction pooler**, porta 6543, com a senha do banco). Desenvolvimento e produção usam o mesmo banco: o que se faz em `npm run dev` vale para o salão. As tabelas e o catálogo de serviços (`src/lib/catalogo.json`) são criados no primeiro acesso, se não existirem.

Só o servidor do app acessa os dados. As tabelas têm RLS ligado e nenhuma política: a chave pública do Supabase (publishable/anon) não lê nem grava nada. Não crie políticas nem use a chave pública no navegador sem pensar nisso: os dados dos clientes ficariam expostos.

- `npm run db:salao` cadastra a equipe real (Henrique, Thayna, Ray, Edsangela, Elly, Nice, Tarcila, Suenia, Micaelly, Bárbara, Amanda) com PINs sorteados (mostrados no terminal e anotados como comentário no fim do `.env.local`, que não vai para o git) e libera todos os serviços para todos. Só roda se ainda não houver funcionários.
- `npm run db:recriar -- --sim` **apaga tudo** (inclusive clientes, lançamentos e pagamentos) e roda o anterior.

### Convites: como a regra funciona por dentro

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

### Publicar (Vercel + Supabase)

1. Na Vercel, em **Settings > Environment Variables**, defina `DATABASE_URL` com a mesma connection string do `.env.local` (Transaction pooler, porta 6543). Sem ela, a página mostra "Banco não configurado".
2. Defina também `ADMIN_PASSWORD` e `SESSION_SECRET` (gere um novo com `openssl rand -hex 32`).
3. Faça um novo deploy.

### Vídeo da tela de descanso

`public/video/descanso.mp4` (e a capa `descanso.jpg`) vem do vídeo "Air moving a girl's hair on the roof of a building", do Mixkit: https://mixkit.co/free-stock-video/air-moving-a-girls-hair-on-the-roof-of-a-36468/. Licença Mixkit Stock Video Free License: uso comercial livre, sem crédito obrigatório. Foi editado para emendar o fim no começo com uma transição de 1 s (loop sem corte), 1280×720, sem som, cerca de 1 MB. Para trocar, substitua os dois arquivos mantendo os nomes.

