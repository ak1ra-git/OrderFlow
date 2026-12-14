# OrderFlow — MVP

Sistema web de gerenciamento de pedidos para lanchonete com interface de autoatendimento para clientes em mesa (**Tablet 1**) e painel administrativo em tempo real (**Tablet 2**).

## Estrutura do Repositório

- `backend/` — Solução ASP.NET Core (.NET 10) em camadas:
  - `OrderFlow.Domain`: entidades (`DiningTable`, `Category`, `Product`, `CustomizationGroup`, `CustomizationOption`, `Order`, `OrderItem`, `OrderItemCustomization`, `Expense`), enums (`TableArea`, `OrderStatus`, `PaymentStatus`, `PaymentMethod`) e regras de negócio.
  - `OrderFlow.Application`: DTOs, serviços (`MenuService`, `OrderService`, `ReportService`, `ExpenseService`) e interfaces.
  - `OrderFlow.Infrastructure`: EF Core (`OrderFlowDbContext` com suporte a PostgreSQL/Neon e SQLite em desenvolvimento), seed inicial (6 mesas + cardápio com custos de exemplo) e autenticação JWT por senha.
  - `OrderFlow.API`: controllers REST, hub SignalR (`/hubs/orders`), rate limiting no login administrativo, CORS e middleware de exceções.
  - `OrderFlow.Tests`: testes de integração xUnit.
- `frontend/` — Aplicação Next.js + TypeScript + Tailwind CSS (com suporte PWA em `manifest.ts`):
  - `/` — Tela inicial de seleção (`Sou Cliente` ou `Administrador`).
  - `/cliente` — Seleção de mesa (Mesas configuráveis, padrão 01–04 Interna e 05–06 Externa), identificação por nome, cardápio com personalizações, observações, carrinho e revisão do pedido.
  - `/admin/login` — Login administrativo protegido apenas por senha.
  - `/admin` — Painel com atualização em tempo real via SignalR, ações rápidas (`Iniciar Preparo`, `Pedido Feito`, `Concluir Pedido`, registro de pagamento por `Pix`/`Dinheiro`/`Débito`/`Crédito`), histórico com filtros, painel financeiro completo (comparação entre períodos, horários de pico, mais/menos vendidos, cadastro de despesas, custo dos produtos e lucro líquido estimado) e configuração de cardápio e mesas.

## Executando Localmente

### 1. Backend
Em desenvolvimento (`ASPNETCORE_ENVIRONMENT=Development`), o backend usa SQLite local (`orderflow_dev.db`) automaticamente caso `DATABASE_URL` não esteja definida, criando as tabelas e populando as 6 mesas e o cardápio inicial.

```bash
cd backend
dotnet run --project OrderFlow.API
```

A API sobe por padrão em `http://localhost:5079`.
Senha administrativa padrão em desenvolvimento: `orderflow123` (configurável via `AdminAuth:Password` ou variável de ambiente `ADMIN_PASSWORD`).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:3000`.

### 3. Testes do Backend

```bash
dotnet test backend/OrderFlow.slnx
```

## Deploy (Produção, Demo de Portfólio e Novos Clientes)

O mesmo repositório serve múltiplas instâncias isoladas (por exemplo: **Mister M**, **Demo de Portfólio** e futuros clientes), bastando apontar cada instância para o seu próprio banco Neon e variáveis de ambiente:

### Banco de Dados (Neon / PostgreSQL)
- Crie um projeto/banco no Neon para cada cliente ou demo e copie a `DATABASE_URL` (`postgresql://...`).
- As migrations (`InitialCreate`, `AddStoreSettings`, `AddOrderConsumptionType`) são aplicadas automaticamente na inicialização em produção.

### Backend (Render / Railway via `backend/Dockerfile`)
- **Root Directory:** `backend`
- **Variáveis de ambiente obrigatórias em produção:**
  - `ASPNETCORE_ENVIRONMENT` = `Production`
  - `DATABASE_URL` = URL PostgreSQL do Neon daquela instância
  - `ADMIN_PASSWORD` = senha forte diferente de `orderflow123`
  - `JWT_SECRET` = segredo HMAC-SHA256 com 32+ caracteres
  - `CORS_ORIGINS` = URL do frontend correspondente (ex.: `https://misterm.vercel.app`)
  - `DEFAULT_STORE_NAME` *(opcional)* = nome inicial da loja (ex.: `Mister M` ou `OrderFlow Demo`) — também editável a qualquer momento em `/admin` → **Cardápio & Mesas** → **Loja & Backup**.

### Frontend (Vercel / Cloudflare Pages)
- **Root Directory:** `frontend`
- **Variável obrigatória:**
  - `NEXT_PUBLIC_API_URL` = URL pública da API correspondente (sem `/` no final)
- **Para instância de Demonstração (Portfólio):**
  - Crie um segundo projeto na Vercel e segundo serviço no Render + Neon exclusivo da demo.
  - Adicione na Vercel da demo:
    - `NEXT_PUBLIC_DEMO_MODE` = `true`
    - `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD` = senha de teste configurada no `ADMIN_PASSWORD` do Render da demo (ex.: `demo1234`)
  - Na instância real de um cliente (ex.: Mister M), **não** defina `NEXT_PUBLIC_DEMO_MODE`.

