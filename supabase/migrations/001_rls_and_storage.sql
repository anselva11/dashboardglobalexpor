-- =============================================================================
-- PT GLOBAL EXPOR INDONESIA
-- PostgreSQL Row Level Security (RLS) & Supabase Storage Security Policies
-- =============================================================================
-- Run this SQL after pushing the Prisma schema (`npx prisma db push`).
-- Follows Supabase RLS security best practices:
--   1. Helper functions placed in private schema `app_security` (never exposed to anon).
--   2. Authorization relies strictly on `public.users` + `public.user_roles` +
--      `public.role_permissions`, NEVER on user-editable `user_metadata`.
--   3. Uses `TO authenticated` + `(select auth.uid())` + both `USING` and `WITH CHECK`.

CREATE SCHEMA IF NOT EXISTS app_security;

REVOKE ALL ON SCHEMA app_security FROM PUBLIC;
GRANT USAGE ON SCHEMA app_security TO authenticated;

-- Check if current Supabase auth user maps to an ACTIVE employee profile
CREATE OR REPLACE FUNCTION app_security.is_active_employee()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.auth_user_id = (select auth.uid())
      AND u.status = 'ACTIVE'
      AND u.deleted_at IS NULL
  );
$$;

-- Check if current active employee holds a specific permission key
CREATE OR REPLACE FUNCTION app_security.has_permission(perm_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    JOIN public.role_permissions rp ON rp.role_id = ur.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE u.auth_user_id = (select auth.uid())
      AND u.status = 'ACTIVE'
      AND u.deleted_at IS NULL
      AND p.key = perm_key
  );
$$;

-- Check if current active employee has a specific role slug
CREATE OR REPLACE FUNCTION app_security.has_role(role_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE u.auth_user_id = (select auth.uid())
      AND u.status = 'ACTIVE'
      AND u.deleted_at IS NULL
      AND r.slug = role_slug
  );
$$;

REVOKE ALL ON FUNCTION app_security.is_active_employee() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.has_permission(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.has_role(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app_security.is_active_employee() TO authenticated;
GRANT EXECUTE ON FUNCTION app_security.has_permission(text) TO authenticated;
GRANT EXECUTE ON FUNCTION app_security.has_role(text) TO authenticated;

-- =============================================================================
-- ENABLE RLS ON ALL PUBLIC TABLES
-- =============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_hs_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.undername_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brokerage_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- AUTHENTICATION & GOVERNANCE POLICIES
-- =============================================================================

DROP POLICY IF EXISTS "users_select_self_or_admin" ON public.users;
CREATE POLICY "users_select_self_or_admin" ON public.users
  FOR SELECT TO authenticated
  USING (
    auth_user_id = (select auth.uid())
    OR app_security.has_permission('manage_users')
  );

DROP POLICY IF EXISTS "users_update_self_profile" ON public.users;
CREATE POLICY "users_update_self_profile" ON public.users
  FOR UPDATE TO authenticated
  USING (auth_user_id = (select auth.uid()) OR app_security.has_permission('manage_users'))
  WITH CHECK (auth_user_id = (select auth.uid()) OR app_security.has_permission('manage_users'));

DROP POLICY IF EXISTS "roles_read_active" ON public.roles;
CREATE POLICY "roles_read_active" ON public.roles
  FOR SELECT TO authenticated
  USING (app_security.is_active_employee());

DROP POLICY IF EXISTS "roles_manage_admin" ON public.roles;
CREATE POLICY "roles_manage_admin" ON public.roles
  FOR ALL TO authenticated
  USING (app_security.has_permission('manage_users'))
  WITH CHECK (app_security.has_permission('manage_users'));

DROP POLICY IF EXISTS "permissions_read_active" ON public.permissions;
CREATE POLICY "permissions_read_active" ON public.permissions
  FOR SELECT TO authenticated
  USING (app_security.is_active_employee());

DROP POLICY IF EXISTS "user_roles_select" ON public.user_roles;
CREATE POLICY "user_roles_select" ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id IN (SELECT id FROM public.users WHERE auth_user_id = (select auth.uid()))
    OR app_security.has_permission('manage_users')
  );

DROP POLICY IF EXISTS "user_roles_manage_admin" ON public.user_roles;
CREATE POLICY "user_roles_manage_admin" ON public.user_roles
  FOR ALL TO authenticated
  USING (app_security.has_permission('manage_users'))
  WITH CHECK (app_security.has_permission('manage_users'));

DROP POLICY IF EXISTS "role_permissions_read" ON public.role_permissions;
CREATE POLICY "role_permissions_read" ON public.role_permissions
  FOR SELECT TO authenticated
  USING (app_security.is_active_employee());

DROP POLICY IF EXISTS "role_permissions_manage" ON public.role_permissions;
CREATE POLICY "role_permissions_manage" ON public.role_permissions
  FOR ALL TO authenticated
  USING (app_security.has_permission('manage_users'))
  WITH CHECK (app_security.has_permission('manage_users'));

DROP POLICY IF EXISTS "login_audit_admin_read" ON public.login_audit_logs;
CREATE POLICY "login_audit_admin_read" ON public.login_audit_logs
  FOR SELECT TO authenticated
  USING (app_security.has_permission('manage_users'));

DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (app_security.has_permission('manage_users') OR app_security.has_role('director'));

DROP POLICY IF EXISTS "notifications_owner_rw" ON public.notifications;
CREATE POLICY "notifications_owner_rw" ON public.notifications
  FOR ALL TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_user_id = (select auth.uid())))
  WITH CHECK (user_id IN (SELECT id FROM public.users WHERE auth_user_id = (select auth.uid())));

-- =============================================================================
-- STANDARD OPERATIONAL TABLES (ACTIVE EMPLOYEES WITH VIEW / CREATE / EDIT / DELETE)
-- =============================================================================

DO $$
DECLARE
  tbl text;
  standard_tables text[] := ARRAY[
    'companies', 'company_contacts', 'suppliers', 'buyers', 'clients',
    'product_categories', 'hs_codes', 'products', 'product_hs_codes',
    'supplier_products', 'product_price_history', 'buyer_requirements',
    'transactions', 'transaction_items', 'transaction_status_history',
    'trading_orders', 'undername_projects', 'brokerage_projects', 'sourcing_projects',
    'shipments', 'shipment_milestones', 'service_types', 'quotations', 'quotation_items',
    'exchange_rates', 'approval_workflows'
  ];
BEGIN
  FOREACH tbl IN ARRAY standard_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_select" ON public.%I FOR SELECT TO authenticated USING (app_security.has_permission(''view''));', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (app_security.has_permission(''create''));', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_update" ON public.%I FOR UPDATE TO authenticated USING (app_security.has_permission(''edit'')) WITH CHECK (app_security.has_permission(''edit''));', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_delete" ON public.%I FOR DELETE TO authenticated USING (app_security.has_permission(''delete''));', tbl, tbl);
  END LOOP;
END $$;

-- =============================================================================
-- SENSITIVE FINANCIAL & CONFIGURATION TABLES
-- =============================================================================

DO $$
DECLARE
  tbl text;
  finance_tables text[] := ARRAY[
    'fee_templates', 'fee_calculations', 'fee_items',
    'invoices', 'invoice_items', 'payments', 'expenses'
  ];
BEGIN
  FOREACH tbl IN ARRAY finance_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_finance_select" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_finance_select" ON public.%I FOR SELECT TO authenticated USING (app_security.has_permission(''manage_financial_data'') OR app_security.has_role(''director'') OR app_security.has_role(''super_admin''));', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_finance_modify" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_finance_modify" ON public.%I FOR ALL TO authenticated USING (app_security.has_permission(''manage_financial_data'') OR app_security.has_role(''super_admin'')) WITH CHECK (app_security.has_permission(''manage_financial_data'') OR app_security.has_role(''super_admin''));', tbl, tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "company_settings_read" ON public.company_settings;
CREATE POLICY "company_settings_read" ON public.company_settings
  FOR SELECT TO authenticated
  USING (app_security.is_active_employee());

DROP POLICY IF EXISTS "company_settings_admin" ON public.company_settings;
CREATE POLICY "company_settings_admin" ON public.company_settings
  FOR ALL TO authenticated
  USING (app_security.has_permission('manage_users'))
  WITH CHECK (app_security.has_permission('manage_users'));

-- =============================================================================
-- DOCUMENTS & SUPABASE STORAGE POLICIES
-- =============================================================================

DROP POLICY IF EXISTS "documents_access_select" ON public.documents;
CREATE POLICY "documents_access_select" ON public.documents
  FOR SELECT TO authenticated
  USING (
    app_security.is_active_employee()
    AND (
      access_level IN ('INTERNAL_STANDARD', 'OPERATIONS')
      OR (access_level = 'RESTRICTED_FINANCE' AND app_security.has_permission('manage_financial_data'))
      OR (access_level = 'MANAGEMENT_ONLY' AND (app_security.has_role('director') OR app_security.has_role('super_admin')))
    )
  );

DROP POLICY IF EXISTS "documents_manage" ON public.documents;
CREATE POLICY "documents_manage" ON public.documents
  FOR ALL TO authenticated
  USING (app_security.has_permission('create') OR app_security.has_permission('edit'))
  WITH CHECK (app_security.has_permission('create') OR app_security.has_permission('edit'));

DROP POLICY IF EXISTS "document_versions_rw" ON public.document_versions;
CREATE POLICY "document_versions_rw" ON public.document_versions
  FOR ALL TO authenticated
  USING (app_security.is_active_employee())
  WITH CHECK (app_security.has_permission('create'));

DROP POLICY IF EXISTS "document_relationships_rw" ON public.document_relationships;
CREATE POLICY "document_relationships_rw" ON public.document_relationships
  FOR ALL TO authenticated
  USING (app_security.is_active_employee())
  WITH CHECK (app_security.has_permission('create'));

-- Create Private Storage Bucket for PT Global Expor Indonesia Documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('gei-documents', 'gei-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "gei_docs_select" ON storage.objects;
CREATE POLICY "gei_docs_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'gei-documents' AND app_security.is_active_employee());

DROP POLICY IF EXISTS "gei_docs_insert" ON storage.objects;
CREATE POLICY "gei_docs_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gei-documents' AND app_security.has_permission('create'));

DROP POLICY IF EXISTS "gei_docs_update" ON storage.objects;
CREATE POLICY "gei_docs_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'gei-documents' AND app_security.has_permission('edit'))
  WITH CHECK (bucket_id = 'gei-documents' AND app_security.has_permission('edit'));

DROP POLICY IF EXISTS "gei_docs_delete" ON storage.objects;
CREATE POLICY "gei_docs_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'gei-documents' AND app_security.has_permission('delete'));
