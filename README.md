# 💰 Meu Bolso

App de finanças pessoais que roda direto no navegador, sem servidor e sem cadastro. Funciona no computador e no celular, dá para instalar na tela inicial e continua funcionando sem internet.

## Funções

- **Painel inicial:** saldo das contas, saldo previsto para o fim do mês, receitas, despesas, pendências, gastos por categoria, cartões, orçamentos e metas.
- **Lançamentos:** receitas, despesas e transferências entre contas. Cada um pode ser marcado como pago/recebido ou pendente. Dá para buscar em todos os meses e filtrar por tipo, categoria, conta ou cartão.
- **Fixos e parcelados:**
  - Contas fixas (aluguel, internet…) se repetem todo mês automaticamente.
  - Compras parceladas geram uma parcela em cada mês.
  - Na edição, você escolhe se a alteração vale só para o lançamento atual ou também para os próximos.
- **Cartões de crédito:**
  - Cadastre limite, dia de fechamento e dia de vencimento.
  - Cada compra entra sozinha na fatura certa.
  - A tela do cartão mostra a fatura de cada mês com o status (aberta, fechada, vencida ou paga), o limite disponível e o botão para registrar o pagamento.
- **Contas:** corrente, poupança, carteira, investimento etc. Tem ajuste de saldo e opção de arquivar.
- **Orçamentos:** limite mensal por categoria, com barra de progresso e alerta quando passa do valor.
- **Metas:** valor-alvo, prazo e quanto guardar por mês. Botões para guardar ou retirar dinheiro.
- **Relatórios:**
  - Gráfico por categoria, com comparação com o mês anterior.
  - Receitas × despesas dos últimos 6 meses.
  - Evolução do saldo.
- **Categorias:** você cria e edita as suas, com ícone e cor.
- **Backup:**
  - Exporte e importe um arquivo `.json` para guardar os dados ou levá-los para outro aparelho.
  - Exporte um CSV para abrir no Excel ou no Google Planilhas.
- **Tema claro ou escuro**, que também pode seguir o sistema.

## Onde ficam os dados

O app sincroniza pelo **Firebase**, no plano gratuito do Google. Quem entra com uma conta Google autorizada vê e edita os mesmos dados no celular e no computador, em tempo real. Ele também continua funcionando sem internet e sincroniza quando a conexão volta.

- As contas autorizadas ficam em `ALLOWED_EMAILS`, no `app.js`, e nas **regras do Firestore**. A proteção de verdade está nas regras: só esses e-mails leem e escrevem.
- Para incluir alguém, coloque o e-mail nos dois lugares: no `app.js` e nas regras, em Firebase → Firestore → Regras.
- Na tela de login também existe a opção **usar só neste aparelho**. Nesse modo os dados ficam no navegador e não sincronizam.

## Publicar no GitHub Pages

1. Envie estes arquivos para um repositório no GitHub.
2. No repositório, abra **Settings → Pages**.
3. Em **Build and deployment → Source**, escolha **Deploy from a branch**. Depois selecione a branch **main** e a pasta **/ (root)** e clique em **Save**.
4. Depois de 1 ou 2 minutos o app estará em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

### Instalar no celular

Abra o endereço acima no celular.

- **Android (Chrome):** menu ⋮ → **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.

## Rodar no computador

Não precisa instalar nada, basta abrir o `index.html`. Para testar o modo offline, sirva a pasta com um servidor local:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Estrutura

| Arquivo | O que é |
| --- | --- |
| `index.html` | Página do app |
| `style.css` | Visual (claro/escuro, celular e computador) |
| `app.js` | Toda a lógica do app |
| `sw.js` | Service worker (funcionamento offline) |
| `manifest.webmanifest`, `icon*` | Instalação como app |

Gráficos feitos com [Chart.js](https://www.chartjs.org/).
