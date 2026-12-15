import { z } from "zod";

const nonNegNum = z.coerce.number().min(0, "Value cannot be negative.").default(0);

export const quotationItemSchema = z.object({
  description: z.string().trim().min(2, "Line description is required."),
  quantity: z.coerce.number().positive("Quantity must be greater than zero."),
  unit: z.string().trim().min(1).default("Unit"),
  unitPrice: nonNegNum,
  itemCategory: z.string().trim().default("SERVICE_FEE"),
});

export const quotationSchema = z.object({
  clientId: z.string().uuid("Client is required."),
  serviceCategory: z.string().trim().min(2, "Service category is required."),
  title: z.string().trim().min(2, "Quotation title is required."),
  description: z.string().trim().optional(),
  currency: z.string().trim().length(3).default("USD"),
  exchangeRate: z.coerce.number().positive("Exchange rate must be positive.").default(1),
  additionalCosts: nonNegNum,
  discountAmount: nonNegNum,
  taxRate: z.coerce.number().min(0).max(100).default(0),
  paymentTerms: z.string().trim().optional(),
  validUntil: z.string().optional(),
  notes: z.string().trim().optional(),
  items: z.array(quotationItemSchema).min(1, "At least one line item is required."),
});

export const invoiceSchema = z.object({
  clientId: z.string().uuid("Client is required."),
  transactionId: z.string().uuid().optional().or(z.literal("")),
  quotationId: z.string().uuid().optional().or(z.literal("")),
  currency: z.string().trim().length(3).default("USD"),
  exchangeRate: z.coerce.number().positive().default(1),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  dueDate: z.string().min(4, "Due date is required."),
  bankDetailsSnapshot: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(2),
        quantity: z.coerce.number().positive(),
        unit: z.string().trim().default("Unit"),
        unitPrice: nonNegNum,
      })
    )
    .min(1, "At least one invoice item is required."),
});

export const paymentSchema = z.object({
  transactionId: z.string().uuid().optional().or(z.literal("")),
  invoiceId: z.string().uuid().optional().or(z.literal("")),
  clientId: z.string().uuid().optional().or(z.literal("")),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  direction: z.enum(["INCOMING_RECEIVABLE", "OUTGOING_PAYABLE"]),
  paymentMethod: z.string().trim().min(2, "Payment method is required."),
  referenceNumber: z.string().trim().optional(),
  amount: z.coerce.number().positive("Payment amount must be greater than zero."),
  currency: z.string().trim().length(3).default("USD"),
  exchangeRate: z.coerce.number().positive().default(1),
  paymentDate: z.string().optional(),
  isNonTransactionEntry: z.boolean().default(false),
  nonTransactionCategory: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const expenseSchema = z.object({
  transactionId: z.string().uuid().optional().or(z.literal("")),
  category: z.string().trim().min(2, "Expense category is required."),
  vendorName: z.string().trim().optional(),
  description: z.string().trim().min(2, "Expense description is required."),
  amount: z.coerce.number().positive("Expense amount must be greater than zero."),
  currency: z.string().trim().length(3).default("USD"),
  exchangeRate: z.coerce.number().positive().default(1),
  expenseDate: z.string().optional(),
  paymentStatus: z.enum(["UNPAID", "PARTIAL", "PAID"]).default("UNPAID"),
  isThirdPartyDisbursement: z.boolean().default(false),
  isNonTransactionEntry: z.boolean().default(false),
  notes: z.string().trim().optional(),
});

export const exchangeRateSchema = z.object({
  fromCurrency: z.string().trim().length(3),
  toCurrency: z.string().trim().length(3),
  rate: z.coerce.number().positive("Exchange rate must be positive."),
  source: z.string().trim().optional(),
});

export const companySettingsSchema = z.object({
  companyName: z.string().trim().min(2),
  legalName: z.string().trim().min(2),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  country: z.string().trim().default("Indonesia"),
  phone: z.string().trim().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  website: z.string().trim().optional(),
  taxId: z.string().trim().optional(),
  nib: z.string().trim().optional(),
  npwp: z.string().trim().optional(),
  defaultCurrency: z.string().trim().length(3).default("USD"),
  defaultTaxRate: z.coerce.number().min(0).max(100).default(11),
  bankDetails: z.string().trim().optional(),
  quotationTermsDefault: z.string().trim().optional(),
  invoiceTermsDefault: z.string().trim().optional(),
  quotationPrefix: z.string().trim().min(2).default("QUO-GEI"),
  invoicePrefix: z.string().trim().min(2).default("INV-GEI"),
});
