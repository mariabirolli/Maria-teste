# Desafoga

Organizador semanal vendável. A cliente escreve tudo de uma vez, de qualquer jeito, e a IA separa por setor, dia, hora e valor. Ela vê por semana, mês ou setor e marca o que cumpriu.

| Endereço | O que é |
|---|---|
| `/` | Página de vendas |
| `/demo` | Demonstração sem login (organizador simples, sem IA) |
| `/entrar` | Login e criação de senha |
| `/app` | A ferramenta |
| `/admin` | Painel da dona: liberar, bloquear e gerar links de acesso |

## Colocar no ar

O projeto já vem pronto para o [Render](https://render.com). Outra hospedagem serve, desde que rode Node 22.13 ou mais novo e tenha **disco permanente**: é nele que ficam os dados das clientes.

1. Crie uma conta no Render e ligue ao seu GitHub.
2. Clique em **New > Blueprint** e escolha este repositório.
3. Preencha o que ele pedir: `ADMIN_EMAIL` e `ADMIN_PASSWORD` (seu login de dona, 8 caracteres ou mais) e `ANTHROPIC_API_KEY`, criada em [platform.claude.com](https://platform.claude.com).
4. Quando terminar, abra o endereço que o Render mostrar, entre com seu login e vá em `/admin`.

O plano com disco no Render é pago, e o uso da IA é cobrado pela Anthropic conforme o volume. Coloque um limite de gastos na sua conta da Anthropic.

As outras opções estão em `.env.example` e entram em **Environment** no Render. Com domínio próprio, preencha também `BASE_URL`.

## Liberar as compradoras

**Na mão:** em `/admin`, digite o e-mail e mande o link gerado para ela criar a senha.

**Sozinho:** cadastre o endereço de aviso (webhook) na plataforma de venda.

| Plataforma | Endereço | Preencher |
|---|---|---|
| Hotmart (versão 2.0) | `https://SEU-SITE/webhooks/hotmart` | `HOTMART_HOTTOK` |
| Kiwify | `https://SEU-SITE/webhooks/kiwify` | `KIWIFY_TOKEN` |

- Se você vende outros produtos na mesma conta, preencha `HOTMART_PRODUCT_ID` ou `KIWIFY_PRODUCT_ID`. Sem isso, a compra de qualquer produto libera o acesso.
- Compra aprovada libera. Reembolso, contestação e cancelamento de assinatura bloqueiam na hora; os itens ficam guardados caso ela volte.
- Para o link chegar por e-mail, preencha `RESEND_API_KEY` e `EMAIL_FROM`. Sem isso, copie o link no painel.
- Faça uma compra de teste em cada plataforma antes de divulgar.

## Celulares

Funciona no navegador, sem loja de aplicativos, em iPhone e Android. O alvo é iOS 11.3 e Chrome 64 (2018) para cima; em algo mais antigo aparece um aviso para atualizar o navegador. Para virar um ícone na tela inicial:

- **iPhone:** abrir no Safari, Compartilhar, Adicionar à Tela de Início.
- **Android:** abrir no Chrome, menu de três pontos, Adicionar à tela inicial.

## Antes de vender

- Escreva a política de privacidade e os termos de uso. O app guarda dados pessoais, inclusive consultas médicas (LGPD), e o texto digitado passa pela API da Anthropic.
- Faça cópias do arquivo do banco (`DB_PATH`) com regularidade.

## Para quem for mexer no código

```
npm install
cp .env.example .env
npm start        # http://localhost:3000
npm test
npm run demo     # gera data/demo.html, a demonstração em um arquivo só
```

Node, Express e SQLite (`node:sqlite`). Edite sempre `public/`: `scripts/montar.js` converte para navegadores antigos e grava em `dist/`, que é o que o servidor entrega (`npm start` já faz isso). As regras de datas e o organizador sem IA ficam em `public/organizar.js`, usado pelo servidor e pelo navegador. As instruções da IA ficam em `src/ia.js`. O modelo padrão é trocado por `AI_MODEL`.
