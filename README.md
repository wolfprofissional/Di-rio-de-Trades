# Diário de Trades

Diário de operações com login: calendário pintado pelo resultado, régua da conta até a meta, painel com curva do resultado, lista de trades com notas, relatórios por estratégia, dia da semana e horário, e importação direta do MetaTrader 5.

Funciona no computador e no celular. Os trades ficam num banco de dados do **Supabase**, protegido por login. Cada usuário só enxerga os próprios dados, mesmo com este repositório público. Nenhum trade fica salvo aqui no GitHub.

## Páginas

- `index.html`: tela de acesso (e-mail e senha, recuperação de senha).
- `diario.html`: o diário (Painel, Calendário, Trades, Relatórios, Ajustes).

## Como ativar (uma vez só, cerca de 10 minutos)

### 1. Criar o banco no Supabase
1. Crie uma conta grátis em https://supabase.com e clique em **New project**. Escolha um nome (ex.: `diario-de-trades`), uma senha do banco e a região **South America (São Paulo)**.
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.

### 2. Criar o seu acesso e fechar o cadastro
1. Vá em **Authentication → Users → Add user → Create new user**, informe seu e-mail e uma senha forte e marque **Auto Confirm User**.
2. Vá em **Authentication → Sign In / Providers** e desligue **Allow new users to sign up**. Assim ninguém consegue criar conta no seu diário.
3. Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço do site (passo 4), por exemplo `https://wolfprofissional.github.io/Di-rio-de-Trades/`. Isso faz o link de "Esqueci a senha" voltar para o site.

### 3. Ligar o site ao banco
1. No Supabase, abra **Project Settings → API** e copie a **Project URL** e a chave **anon public**.
2. Aqui no GitHub, abra `assets/config.js`, clique no lápis e preencha:
   ```js
   SUPABASE_URL: "https://xxxxxxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi..."
   ```
   A chave *anon* pode ficar pública: quem protege os dados são as regras do banco. **Nunca** coloque aqui a chave `service_role`.
3. Salve com **Commit changes**.

### 4. Publicar no GitHub Pages
1. Em **Settings → Pages**, em *Source* escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e salve.
2. Em um ou dois minutos o site fica em `https://wolfprofissional.github.io/Di-rio-de-Trades/`.

### 5. Trazer os trades
Entre no site, clique em **Importar** e escolha um destes arquivos:
- **Backup (.json)** gerado pelo próprio diário (botão *Baixar backup* em Ajustes).
- **Robô do MT5** (`Diario_Gravador`): MT5 → Arquivo → Abrir pasta de dados → MQL5 → Files → `diario_trades.csv`.
- **Relatório do MT5**: aba Histórico → botão direito → Relatório → salvar em HTML.

Reimportar não apaga as notas, estratégias e observações que você já marcou.

## Dica para o celular
Abra o site no navegador do celular e use **Adicionar à tela inicial**: ele passa a abrir como um aplicativo.
