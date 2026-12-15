import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SYSTEM_ROLES = [
  {
    name: "Super Administrator",
    slug: "super_admin",
    description:
      "Full system governance, user approval, role/permission configuration, security settings, and unrestricted operational oversight.",
    isSystem: true,
  },
  {
    name: "Director",
    slug: "director",
    description:
      "Executive oversight across all trading, undername, brokerage, sourcing, financial reporting, and strategic approvals.",
    isSystem: true,
  },
  {
    name: "Finance",
    slug: "finance",
    description:
      "Manages invoicing, accounts receivable/payable, payments, expenses, exchange rates, bank reconciliation, and P&L reporting.",
    isSystem: true,
  },
  {
    name: "Trading Manager",
    slug: "trading_manager",
    description:
      "Manages export-import trading orders, quotations, supplier/buyer relationships, pricing, and transaction approvals.",
    isSystem: true,
  },
  {
    name: "Export-Import Operations",
    slug: "export_import_ops",
    description:
      "Handles undername export/import execution, HS code compliance, customs documentation, and shipment logistics.",
    isSystem: true,
  },
  {
    name: "Business Development",
    slug: "business_development",
    description:
      "Manages supplier/buyer onboarding, brokerage deals, sourcing requests, quotations, and supplier-buyer matching.",
    isSystem: true,
  },
  {
    name: "Staff",
    slug: "staff",
    description:
      "Standard operational access for viewing assigned workflows and preparing draft operational records.",
    isSystem: true,
  },
] as const;

const SYSTEM_PERMISSIONS = [
  {
    key: "view",
    module: "core",
    action: "view",
    description: "View authorized operational dashboards and master records",
  },
  {
    key: "create",
    module: "core",
    action: "create",
    description: "Create new master data, operational projects, and drafts",
  },
  {
    key: "edit",
    module: "core",
    action: "edit",
    description: "Modify existing records subject to workflow approval rules",
  },
  {
    key: "delete",
    module: "core",
    action: "delete",
    description: "Soft-delete draft or authorized records",
  },
  {
    key: "approve",
    module: "governance",
    action: "approve",
    description: "Approve quotations, transactions, undername compliance, and expenses",
  },
  {
    key: "export",
    module: "reporting",
    action: "export",
    description: "Export tables and reports to Excel, CSV, and PDF",
  },
  {
    key: "manage_financial_data",
    module: "finance",
    action: "manage_financial_data",
    description: "Access and manage sensitive banking, tax, invoice, payment, and P&L data",
  },
  {
    key: "manage_users",
    module: "security",
    action: "manage_users",
    description: "Approve registrations, assign roles, configure permissions, and review audit logs",
  },
] as const;

const ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  super_admin: [
    "view",
    "create",
    "edit",
    "delete",
    "approve",
    "export",
    "manage_financial_data",
    "manage_users",
  ],
  director: [
    "view",
    "create",
    "edit",
    "approve",
    "export",
    "manage_financial_data",
  ],
  finance: [
    "view",
    "create",
    "edit",
    "approve",
    "export",
    "manage_financial_data",
  ],
  trading_manager: ["view", "create", "edit", "delete", "approve", "export"],
  export_import_ops: ["view", "create", "edit", "export"],
  business_development: ["view", "create", "edit", "export"],
  staff: ["view", "create"],
};

const SERVICE_TYPES = [
  {
    code: "UNDERNAME_EXPORT",
    name: "Undername Export",
    category: "UNDERNAME",
    description: "Authorized Exporter of Record arrangement and export execution.",
  },
  {
    code: "UNDERNAME_IMPORT",
    name: "Undername Import",
    category: "UNDERNAME",
    description: "Authorized Importer of Record arrangement and import clearance.",
  },
  {
    code: "EXPORT_DOCUMENTATION",
    name: "Export Documentation",
    category: "DOCUMENTATION",
    description: "Preparation and coordination of PEB, COO, Packing List, and Commercial Invoice.",
  },
  {
    code: "IMPORT_DOCUMENTATION",
    name: "Import Documentation",
    category: "DOCUMENTATION",
    description: "Preparation and coordination of PIB, permits, and customs release documents.",
  },
  {
    code: "SUPPLIER_BROKERAGE",
    name: "Supplier Brokerage",
    category: "BROKERAGE",
    description: "Commission-based supplier representation and international deal facilitation.",
  },
  {
    code: "BUYER_BROKERAGE",
    name: "Buyer Brokerage",
    category: "BROKERAGE",
    description: "Commission-based buyer representation and trade facilitation.",
  },
  {
    code: "BUYER_SOURCING",
    name: "Buyer Sourcing",
    category: "SOURCING",
    description: "International product sourcing, supplier vetting, and inspection coordination.",
  },
  {
    code: "INTERNATIONAL_TRADING_MARGIN",
    name: "International Trading Margin",
    category: "TRADING",
    description: "Principal export-import trading margin and landed cost modeling.",
  },
  {
    code: "PROCUREMENT_SERVICES",
    name: "Procurement Services",
    category: "PROCUREMENT",
    description: "End-to-end commercial procurement and vendor settlement.",
  },
  {
    code: "FREIGHT_COORDINATION",
    name: "Freight Coordination",
    category: "LOGISTICS",
    description: "Sea/air freight booking, container coordination, and marine insurance.",
  },
  {
    code: "CUSTOM_SERVICE",
    name: "Custom Service",
    category: "CUSTOM",
    description: "Configurable commercial trade or advisory fee structure.",
  },
] as const;

const DEFAULT_APPROVAL_WORKFLOWS = [
  {
    workflowType: "QUOTATION_APPROVAL",
    entityType: "QUOTATION",
    requiredRoleSlug: "trading_manager",
    minAmountThreshold: "0",
    description: "Requires Trading Manager, Director, or Super Admin approval before transaction conversion.",
  },
  {
    workflowType: "UNDERNAME_COMPLIANCE_REVIEW",
    entityType: "UNDERNAME_PROJECT",
    requiredRoleSlug: "export_import_ops",
    minAmountThreshold: "0",
    description: "Mandatory legal authorization & actual-owner verification prior to undername execution.",
  },
  {
    workflowType: "TRANSACTION_EXECUTION_APPROVAL",
    entityType: "TRANSACTION",
    requiredRoleSlug: "director",
    minAmountThreshold: "0",
    description: "Executive approval for commercial transaction execution.",
  },
  {
    workflowType: "EXPENSE_APPROVAL",
    entityType: "EXPENSE",
    requiredRoleSlug: "finance",
    minAmountThreshold: "0",
    description: "Finance approval required for operational expenses and disbursements.",
  },
] as const;

async function main() {
  console.log("Seeding PT Global Expor Indonesia system configuration (zero business data)...");

  // 1. Upsert Roles
  const roleMap = new Map<string, string>();
  for (const role of SYSTEM_ROLES) {
    const upserted = await prisma.role.upsert({
      where: { slug: role.slug },
      update: { name: role.name, description: role.description, isSystem: role.isSystem },
      create: role,
    });
    roleMap.set(role.slug, upserted.id);
  }

  // 2. Upsert Permissions
  const permMap = new Map<string, string>();
  for (const perm of SYSTEM_PERMISSIONS) {
    const upserted = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, action: perm.action, description: perm.description },
      create: perm,
    });
    permMap.set(perm.key, upserted.id);
  }

  // 3. Assign Default Role Permissions
  for (const [roleSlug, permKeys] of Object.entries(ROLE_PERMISSION_MATRIX)) {
    const roleId = roleMap.get(roleSlug);
    if (!roleId) continue;

    for (const permKey of permKeys) {
      const permissionId = permMap.get(permKey);
      if (!permissionId) continue;

      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: {},
        create: { roleId, permissionId },
      });
    }
  }

  // 4. Upsert Service Types (calculator structures without hardcoded company fee rates)
  for (const service of SERVICE_TYPES) {
    await prisma.serviceType.upsert({
      where: { code: service.code },
      update: {
        name: service.name,
        category: service.category,
        description: service.description,
      },
      create: service,
    });
  }

  // 5. Upsert Approval Workflows
  for (const wf of DEFAULT_APPROVAL_WORKFLOWS) {
    await prisma.approvalWorkflow.upsert({
      where: { workflowType: wf.workflowType },
      update: {
        entityType: wf.entityType,
        requiredRoleSlug: wf.requiredRoleSlug,
        minAmountThreshold: wf.minAmountThreshold,
        description: wf.description,
      },
      create: {
        workflowType: wf.workflowType,
        entityType: wf.entityType,
        requiredRoleSlug: wf.requiredRoleSlug,
        minAmountThreshold: wf.minAmountThreshold,
        description: wf.description,
      },
    });
  }

  // 6. Initialize default Company Settings if none exists
  const existingSettings = await prisma.companySetting.findFirst();
  if (!existingSettings) {
    await prisma.companySetting.create({
      data: {
        companyName: "PT Global Expor Indonesia",
        legalName: "PT Global Expor Indonesia",
        country: "Indonesia",
        defaultCurrency: "USD",
        defaultTaxRate: "11.0000",
        quotationPrefix: "QUO-GEI",
        invoicePrefix: "INV-GEI",
      },
    });
  }

  console.log("System configuration seed completed. All business tables remain strictly EMPTY.");
}

main()
  .catch((error) => {
    console.error("System seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
