# PT Global Expor Indonesia — Enterprise Trading & Export-Import ERP

Centralized internal business management platform for **PT Global Expor Indonesia** covering International Export-Import Trading, Undername Export/Import Services, Supplier & Buyer Brokerage, International Product Sourcing, Documentation, Procurement, and Freight & Logistics Coordination.

## Key Architectural Guarantees

1. **Empty Business Database by Design**: No fictional suppliers, buyers, clients, products, HS codes, transactions, quotations, invoices, or shipments are seeded. Only system roles, permissions, service categories, approval workflows, and default company settings are initialized.
2. **Exact Monetary Arithmetic**: All financial calculations use `Decimal.js` and PostgreSQL `DECIMAL` columns (never IEEE-754 floating-point numbers).
3. **Strict Revenue Separation**: Company service revenue is strictly separated from pass-through third-party disbursements and customer funds held for disbursement.
4. **PostgreSQL Row Level Security (RLS) & RBAC**: Enforced both in Next.js Server Actions / API Routes (`requireApiEmployee`) and at the PostgreSQL layer via `supabase/migrations/001_rls_and_storage.sql`.
5. **No Hardcoded Credentials**: The initial Super Administrator is provisioned via CLI (`scripts/provision-admin.ts`).

## Setup & Deployment

### 1. Configure Environment Variables

```bash
cp .env.example .env
```

Fill in `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Push Database Schema & Apply RLS Policies

```bash
npm run prisma:generate
npm run prisma:push
```

Run `supabase/migrations/001_rls_and_storage.sql` inside your Supabase SQL Editor to enable Row Level Security on all tables and create the private `gei-documents` storage bucket.

### 3. Seed System Configuration Only

```bash
npm run prisma:seed
```

### 4. Provision the First Super Administrator

```bash
ADMIN_EMAIL="admin@globalexpor.co.id" \
ADMIN_FULL_NAME="Super Administrator" \
ADMIN_PASSWORD="YourStrongPassword!123" \
npm run provision:admin
```

### 5. Run Tests & Start Application

```bash
npm test
npm run build
npm run start
```
