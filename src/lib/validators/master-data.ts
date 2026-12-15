import { z } from "zod";

const optionalPhone = z
  .string()
  .trim()
  .regex(/^[+\d\s()-]{6,30}$/, "Invalid phone/WhatsApp format.")
  .optional()
  .or(z.literal(""));

const optionalEmail = z
  .string()
  .trim()
  .email("Invalid email address.")
  .optional()
  .or(z.literal(""));

const optionalNonNegativeNum = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : Number(v)))
  .refine((v) => v === null || (!Number.isNaN(v) && v >= 0), {
    message: "Value must be zero or positive.",
  });

export const supplierSchema = z.object({
  companyName: z.string().trim().min(2, "Company Name is required."),
  legalBusinessName: z.string().trim().optional(),
  country: z.string().trim().min(2, "Country is required."),
  province: z.string().trim().optional(),
  city: z.string().trim().optional(),
  registeredAddress: z.string().trim().optional(),
  contactPerson: z.string().trim().min(2, "Contact Person is required."),
  email: optionalEmail,
  phone: optionalPhone,
  website: z.string().trim().optional(),
  businessRegistrationNo: z.string().trim().optional(),
  nib: z.string().trim().optional(),
  npwp: z.string().trim().optional(),
  businessCategory: z.string().trim().optional(),
  productsSupplied: z.string().trim().optional(),
  productSpecifications: z.string().trim().optional(),
  minimumOrderQuantity: optionalNonNegativeNum,
  monthlyProductionCapacity: optionalNonNegativeNum,
  unitPrice: optionalNonNegativeNum,
  currency: z.string().trim().length(3, "3-letter currency code required.").default("USD"),
  paymentTerms: z.string().trim().optional(),
  incoterms: z.string().trim().optional(),
  portOfLoading: z.string().trim().optional(),
  exportExperience: z.string().trim().optional(),
  certifications: z.string().trim().optional(),
  bankName: z.string().trim().optional(),
  bankBranch: z.string().trim().optional(),
  bankAccountNumber: z.string().trim().optional(),
  bankAccountHolder: z.string().trim().optional(),
  swiftCode: z.string().trim().optional(),
  verificationStatus: z
    .enum(["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "REJECTED"])
    .default("UNVERIFIED"),
  internalNotes: z.string().trim().optional(),
  linkCompanyId: z.string().uuid().optional().or(z.literal("")),
});

export const buyerSchema = z.object({
  companyName: z.string().trim().min(2, "Company Name is required."),
  country: z.string().trim().min(2, "Country is required."),
  businessAddress: z.string().trim().optional(),
  contactPerson: z.string().trim().min(2, "Contact Person is required."),
  email: optionalEmail,
  phone: optionalPhone,
  website: z.string().trim().optional(),
  buyerType: z.string().trim().optional(),
  industry: z.string().trim().optional(),
  requiredProducts: z.string().trim().optional(),
  productSpecifications: z.string().trim().optional(),
  estimatedOrderQuantity: optionalNonNegativeNum,
  targetPrice: optionalNonNegativeNum,
  targetCurrency: z.string().trim().length(3).default("USD"),
  destinationPort: z.string().trim().optional(),
  preferredIncoterms: z.string().trim().optional(),
  paymentTerms: z.string().trim().optional(),
  importLicenseInfo: z.string().trim().optional(),
  verificationStatus: z
    .enum(["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "REJECTED"])
    .default("UNVERIFIED"),
  tradeHistorySummary: z.string().trim().optional(),
  internalNotes: z.string().trim().optional(),
  linkCompanyId: z.string().uuid().optional().or(z.literal("")),
});

export const clientSchema = z.object({
  companyName: z.string().trim().min(2, "Company Name is required."),
  legalName: z.string().trim().optional(),
  country: z.string().trim().min(2, "Country is required."),
  businessAddress: z.string().trim().optional(),
  contactPerson: z.string().trim().min(2, "Contact Person is required."),
  email: optionalEmail,
  phone: optionalPhone,
  taxIdentification: z.string().trim().optional(),
  serviceCategory: z.string().trim().optional(),
  contractInfo: z.string().trim().optional(),
  paymentTerms: z.string().trim().optional(),
  clientStatus: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).default("ACTIVE"),
  internalNotes: z.string().trim().optional(),
  linkCompanyId: z.string().uuid().optional().or(z.literal("")),
});

export const hsCodeSchema = z.object({
  hsCodeNumber: z
    .string()
    .trim()
    .regex(/^[\d.]{4,14}$/, "HS Code must contain digits and optional dots (4-14 chars)."),
  description: z.string().trim().min(3, "Official HS Code description is required."),
  classificationLevel: z.enum(["CHAPTER", "HEADING", "SUBHEADING", "NATIONAL_TARIFF"]),
  chapter: z.string().trim().min(2, "Chapter (2 digits) is required."),
  heading: z.string().trim().optional(),
  subheading: z.string().trim().optional(),
  jurisdictionCountry: z.string().trim().min(2, "Country / Customs Jurisdiction is required."),
  importDutyRate: z.coerce.number().min(0, "Import duty cannot be negative.").max(500),
  exportDutyRate: z.coerce.number().min(0, "Export duty cannot be negative.").max(500),
  vatRate: z.coerce.number().min(0, "VAT rate cannot be negative.").max(100),
  otherApplicableTaxes: z.string().trim().optional(),
  restrictions: z.string().trim().optional(),
  requiredPermits: z.string().trim().optional(),
  regulatoryReferences: z.string().trim().optional(),
  effectiveDate: z.string().optional(),
  expirationDate: z.string().optional(),
  verificationStatus: z
    .enum(["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "REJECTED"])
    .default("PENDING_REVIEW"),
  sourceReference: z
    .string()
    .trim()
    .min(3, "Official regulatory source reference (e.g. INSW / BTKI / destination tariff) is required."),
  lastVerifiedDate: z.string().optional(),
  internalNotes: z.string().trim().optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product Name is required."),
  categoryName: z.string().trim().optional(),
  description: z.string().trim().optional(),
  primaryHsCodeId: z.string().uuid().optional().or(z.literal("")),
  countryOfOrigin: z.string().trim().min(2, "Country of Origin is required."),
  unitOfMeasurement: z.string().trim().min(1, "Unit of Measurement is required."),
  grade: z.string().trim().optional(),
  specifications: z.string().trim().optional(),
  packaging: z.string().trim().optional(),
  moq: optionalNonNegativeNum,
  purchasePrice: optionalNonNegativeNum,
  sellingPrice: optionalNonNegativeNum,
  currency: z.string().trim().length(3).default("USD"),
  availableQuantity: optionalNonNegativeNum,
  certificates: z.string().trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "DISCONTINUED"]).default("ACTIVE"),
  internalNotes: z.string().trim().optional(),
  supplierId: z.string().uuid().optional().or(z.literal("")),
});
