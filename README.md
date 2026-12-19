# Work Girl

O meu app de planejamento de trabalho, com dois espaços:

- **Escritório**: processos, prazos do CPC, agenda, clientes e honorários.
- **Amoratta**: encomendas, produção, cardápio com precificação, insumos e clientes da doceria.

As telas comuns aos dois espaços são Hoje, Tarefas, Diário, Planejamento, Financeiro e Metas. A **Visão geral** junta tudo, com uma etiqueta colorida para cada espaço.

O app é feito só com HTML, CSS e JavaScript. Não precisa de internet (a não ser para as fontes), de servidor, de login nem de instalação.

---

## Como abrir

1. Abra a pasta `app-workgirl`.
2. Dê **dois cliques** no arquivo `index.html`. Ele abre no navegador.
3. Para achar fácil depois, salve a página nos favoritos.

**Use sempre o mesmo navegador, no mesmo computador.** Os dados ficam guardados no navegador. O Chrome e o Edge são os mais indicados. Se abrir no Firefox, o app vai aparecer vazio, porque cada navegador tem a sua própria gaveta.

**Não mude a pasta de lugar** depois de começar a usar. Para o navegador, outro caminho é outro site, e os dados "somem". Eles não são apagados, mas ficam presos ao caminho antigo. Se precisar mudar, faça um backup antes e restaure depois.

### No celular

O app funciona no navegador do celular, mas os dados do celular são **separados** dos do computador. Para levar os dados de um para o outro:

1. No computador, faça um backup (veja abaixo).
2. Mande o arquivo para o celular (WhatsApp para você mesma, e-mail ou Google Drive).
3. No celular, abra o app e restaure o backup.

Abrir um arquivo `.html` direto do armazenamento do celular nem sempre funciona bem. O jeito mais garantido de usar no celular é publicar o app num site gratuito (veja a próxima seção).

---

## Publicar na internet (GitHub Pages, de graça)

Assim o app ganha um endereço, como `https://seu-usuario.github.io/workgirl/`, que abre em qualquer computador ou celular e pode ser enviado para outras pessoas.

### O que fica público e o que não fica

- **Fica público:** só os arquivos do app (o código). Neles não há nenhum dado seu nem de clientes.
- **Não fica público:** os seus dados. Eles continuam guardados só no navegador de quem usa.
- **Quem abrir o link** recebe o app **vazio** e guarda os próprios dados no próprio aparelho. Ninguém vê os dados de ninguém.
- **Buscadores:** o app pede para não aparecer no Google (`noindex`). Mesmo assim, trate o link como "de quem você enviar".

### Passo a passo (uma vez só)

1. **Crie uma conta** em [github.com](https://github.com) (é grátis). O nome de usuário vai aparecer no endereço do site.
2. **Crie o repositório:**
   - Clique em **+** (canto superior direito) → **New repository**.
   - Em **Repository name**, escreva `workgirl`.
   - Marque **Public**. O GitHub Pages gratuito só funciona com repositório público; lembre que só o código fica público.
   - Clique em **Create repository**.
3. **Envie os arquivos:**
   - Na página do repositório, clique em **uploading an existing file**.
   - Abra a pasta `app-workgirl` no computador, selecione **tudo o que está dentro dela** (`index.html`, `style.css`, a pasta `js`, `README.md`, `PLANO.md` e `.nojekyll`) e arraste para a página.
   - Confira se a pasta `js` subiu com os arquivos dentro. O `index.html` precisa ficar na **raiz** do repositório, não dentro de outra pasta.
   - O arquivo `.nojekyll` começa com ponto e às vezes fica escondido. Se ele não aparecer, tudo bem: ele só deixa a publicação mais rápida.
   - Clique em **Commit changes**.
4. **Ligue o site:**
   - Vá em **Settings** → **Pages** (menu da esquerda).
   - Em **Build and deployment** → **Source**, escolha **Deploy from a branch**.
   - Em **Branch**, escolha **main** e a pasta **/ (root)**, e clique em **Save**.
5. **Espere de 1 a 3 minutos** e recarregue a página **Settings → Pages**. Vai aparecer "Your site is live at…" com o endereço. Abra, confira e salve nos favoritos, no computador e no celular.

> **No celular:** abra o endereço no Chrome e toque em **⋮ → Adicionar à tela inicial**. O app ganha um ícone, como se fosse um aplicativo.

### Atenção: o site e o arquivo no computador têm dados separados

Para o navegador, `index.html` aberto com dois cliques e o endereço do site são **lugares diferentes**, cada um com a sua gaveta de dados. Escolha um para usar no dia a dia (o site é o mais prático). Se já tiver dados no outro, faça um backup lá e restaure no site.

### Como atualizar o site depois de uma mudança no app

1. Faça um backup completo no app, por segurança.
2. No repositório do GitHub, clique em **Add file → Upload files** e arraste os arquivos alterados. Arquivos com o mesmo nome são substituídos.
3. Clique em **Commit changes** e espere de 1 a 3 minutos.
4. No navegador, aperte **Ctrl + F5** para buscar a versão nova. No celular, feche e abra a aba de novo.

Os dados **não são apagados** quando o site é atualizado: eles ficam no navegador, não no GitHub. O endereço precisa continuar o mesmo: não renomeie o repositório nem mude o nome de usuário, porque endereço novo é gaveta nova.

---

## Backup e restauração

Fica em **Configurações → Backup e restauração**.

| Botão | O que faz |
|---|---|
| **Backup completo** | Baixa um arquivo `.json` com todos os dados e todos os anexos (prints, fotos, PDFs). |
| **Sem anexos (mais leve)** | Baixa só os textos e números. Os anexos ficam de fora. |
| **Proteger o backup com senha** | Criptografa o arquivo com a criptografia do próprio navegador (AES-256). **Se esquecer a senha, o backup não abre de jeito nenhum.** Anote a senha num lugar seguro. |
| **Restaurar um backup…** | Escolhe um arquivo de backup. O app mostra o que tem nele e pergunta antes de substituir os dados atuais. |

- Faça um backup **toda semana**. A tela Hoje lembra quando o último tiver mais de 7 dias.
- Guarde os arquivos fora do computador: Google Drive, e-mail ou pendrive.
- O backup tem dados de clientes. Prefira a versão **com senha** se o arquivo for sair do seu computador.
- Antes de restaurar, o app guarda uma cópia dos dados atuais no navegador, na chave `workgirl-dados-antes-da-restauracao`.

---

## Onde os dados ficam (e o que pode fazê-los "sumir")

- **Textos e números**: no `localStorage` do navegador, numa chave chamada `workgirl-dados`.
- **Arquivos anexados**: no `IndexedDB` do navegador, num banco chamado `workgirl-anexos`.
- **Nada vai para a internet** nem para nenhum servidor.
- O app não tem senha de acesso: quem usar o seu computador consegue ver os dados. Use o **modo discreto** (botão do olho no topo) para esconder nomes e valores quando for compartilhar a tela.

Os dados podem "sumir" se você:

- limpar os dados de navegação ("cookies e dados de sites");
- trocar de navegador;
- mover ou renomear a pasta do app.

Em todos esses casos, **restaure o último backup**.

---

## O que cada arquivo faz

| Arquivo | O que faz |
|---|---|
| `index.html` | O esqueleto da página: menu, barra do topo, barra do celular e a ordem dos scripts. |
| `style.css` | Todo o visual: cores, modo escuro, celular e cada tela, separado em seções numeradas. |
| `js/utilidades.js` | Funções de apoio: datas, dinheiro, dias úteis, número CNJ, ícones e calendário. É carregado **primeiro**. |
| `js/dados.js` | Salvar, carregar e migrar os dados, anexos no IndexedDB, backup e criptografia. |
| `js/hoje.js` | Tela Hoje: resumo, agenda do dia, Top 3, alertas, registro rápido e metas. |
| `js/tarefas.js` | Quadro de tarefas (A fazer, Em andamento, Concluída). |
| `js/diario.js` | Diário com provas (prints, arquivos, mensagens e links) e o relatório do mês. |
| `js/escritorio.js` | Processos, Clientes, Agenda e Honorários. |
| `js/prazos.js` | Cálculo dos prazos do CPC (com o passo a passo) e a tela Prazos. |
| `js/amoratta.js` | Insumos, Cardápio (precificação), Encomendas, Produção e Clientes da doceria. |
| `js/planejamento.js` | Planejamento: semana, mês, ano e revisão semanal. |
| `js/financeiro.js` | Financeiro e o gráfico em SVG. |
| `js/metas.js` | Metas do ano, com marcos. |
| `js/configuracoes.js` | Configurações, feriados, backup e dados de exemplo. |
| `js/app.js` | Menu, navegação, avisos e janelas. É carregado **por último**. |
| `PLANO.md` | O plano do projeto: etapas, regras e a estrutura completa dos dados. |

Cada tela se "registra" com `registrarTela('nome', { titulo, renderizar })`. O `app.js` lê o endereço (por exemplo, `index.html#/prazos`) e desenha a tela certa.

---

## Dados de exemplo

Em **Configurações → Dados de exemplo** (ou no convite da tela Hoje, quando o app está vazio), dá para carregar nomes e valores fictícios em todas as telas. Todos esses itens ficam marcados com `exemplo: true`. O botão **Apagar exemplos** tira só eles: o que você cadastrou fica.

---

## Como pedir mudanças sem perder dados

Ao pedir uma mudança (para mim ou para outra pessoa), cole este trecho junto:

> O app guarda tudo no localStorage, na chave `workgirl-dados`, e os anexos no IndexedDB `workgirl-anexos`. Leia o `PLANO.md` antes de mexer. Se a estrutura dos dados mudar, aumente `VERSAO_DOS_DADOS` em `js/dados.js` e escreva a migração em `MIGRACOES`, convertendo os dados antigos sem apagar nada. Não troque o nome da chave nem do banco. Mantenha HTML, CSS e JS puros, sem módulos, para o app continuar abrindo com dois cliques.

E siga estes passos:

1. **Faça um backup completo antes** de trocar qualquer arquivo.
2. Troque os arquivos **dentro da mesma pasta**, sem mudar a pasta de lugar.
3. Abra o app e confira se está tudo lá. Se algo der errado, restaure o backup.

**Como o app protege os dados nas atualizações:**

- **Versão dos dados:** tudo fica guardado com uma versão (`versaoDados`).
- **Atualizando para uma versão nova:** o app guarda uma cópia de segurança e só depois converte os dados antigos.
- **Abrindo uma versão antiga:** se os dados forem de uma versão **mais nova** do app, ele não salva por cima, para não estragar nada.
- **Campos novos:** listas e configurações novas são criadas vazias, sem apagar o que já existe.
- **Dados ilegíveis:** se não conseguir ler o que está salvo, o app guarda o texto original à parte e avisa.

---

## Regras que o app segue

- **Datas:** guardadas como `"aaaa-mm-dd"` e mostradas como dd/mm/aaaa.
- **Valores:** guardados como número (`1250.5`) e mostrados como R$ 1.250,50.
- **Prazos:**
  - O cálculo segue o CPC: DJE, portal com ciência automática em 10 dias, dias úteis ou corridos, prazo em dobro e recesso de 20/12 a 20/01.
  - Usa os feriados e os dias sem expediente que você cadastrar.
  - **Sempre confira no sistema do tribunal.**
- **Prazo interno:** volta N dias úteis a partir do prazo fatal, sem pular o recesso.
- **Precificação:** preço sugerido = custo total ÷ (1 − taxa − margem). A taxa e a margem são porcentagens do preço de venda.
- **Financeiro:** honorários contam no mês em que foram recebidos; encomendas, no dia da entrega (só as entregues). Compras de insumos feitas pelo botão "Comprei" viram despesa sozinhas.
