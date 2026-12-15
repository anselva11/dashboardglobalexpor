import { z } from "zod";

const positiveNum = z.coerce.number().positive("Quantity must be greater than zero.");
const nonNegNum = z.coerce.number().min(0, "Amount cannot be negative.").default(0);

export const tradingOrderSchema = z.object({
  tradingCategory: z.enum([
    "EXPORT_TRADING",
    "IMPORT_TRADING",
    "GENERAL_TRADING",
    "COMMODITY_TRADING",
    "INTERNATIONAL_PROCUREMENT",
  ]),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  buyerId: z.string().uuid().optional().or(z.literal("")),
  productId: z.string().uuid().optional().or(z.literal("")),
  hsCodeId: z.string().uuid().optional().or(z.literal("")),
  quantity: positiveNum,
  purchasePrice: nonNegNum,
  sellingPrice: nonNegNum,
  currency: z.string().trim().length(3).default("USD"),
  exchangeRate: z.coerce.number().positive("Exchange rate must be positive.").default(1),
  incoterms: z.string().trim().optional(),
  portOfLoading: z.string().trim().optional(),
  portOfDestination: z.string().trim().optional(),
  freightCost: nonNegNum,
  insuranceCost: nonNegNum,
  inlandTransportCost: nonNegNum,
  packagingCost: nonNegNum,
  inspectionCost: nonNegNum,
  customsAndTaxCost: nonNegNum,
  otherOperationalCost: nonNegNum,
  contractReference: z.string().trim().optional(),
  purchaseOrderNumber: z.string().trim().optional(),
  salesOrderNumber: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const undernameProjectSchema = z.object({
  serviceType: z.enum([
    "UNDERNAME_EXPORT",
    "UNDERNAME_IMPORT",
    "EXPORTER_OF_RECORD",
    "IMPORTER_OF_RECORD",
    "EXPORT_DOCUMENTATION",
    "IMPORT_DOCUMENTATION",
  ]),
  clientId: z.string().uuid("Client is required."),
  actualOwnerName: z.string().trim().min(2, "Actual Goods Owner name is legally required."),
  actualOwnerTaxId: z.string().trim().optional(),
  contractingCompany: z.string().trim().min(2, "Contracting Company is required."),
  exporterOrImporterOfRecord: z
    .string()
    .trim()
    .min(2, "Exporter/Importer of Record must be explicitly stated."),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  buyerId: z.string().uuid().optional().or(z.literal("")),
  productId: z.string().uuid().optional().or(z.literal("")),
  hsCodeId: z.string().uuid().optional().or(z.literal("")),
  quantity: positiveNum,
  goodsValue: nonNegNum,
  currency: z.string().trim().length(3).default("USD"),
  incoterms: z.string().trim().optional(),
  portOfLoading: z.string().trim().optional(),
  portOfDestination: z.string().trim().optional(),
  freightCost: nonNegNum,
  insuranceCost: nonNegNum,
  customsCost: nonNegNum,
  undernameFee: nonNegNum,
  documentationFee: nonNegNum,
  additionalServiceFee: nonNegNum,
  thirdPartyDisbursements: nonNegNum,
  actualOperationalCost: nonNegNum,
  legalAuthorizationRef: z
    .string()
    .trim()
    .min(2, "Legal authorization / power of attorney reference is required for compliance."),
  contractReference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const brokerageProjectSchema = z.object({
  opportunitySource: z.string().trim().min(2, "Opportunity source is required."),
  dealTitle: z.string().trim().min(2, "Deal title is required."),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  buyerId: z.string().uuid().optional().or(z.literal("")),
  buyerRequirementId: z.string().uuid().optional().or(z.literal("")),
  productId: z.string().uuid().optional().or(z.literal("")),
  hsCodeId: z.string().uuid().optional().or(z.literal("")),
  dealValue: nonNegNum,
  currency: z.string().trim().length(3).default("USD"),
  commissionModel: z.enum(["FIXED", "PERCENTAGE", "SUCCESS_FEE", "RETAINER", "CUSTOM"]),
  commissionRate: nonNegNum,
  fixedCommission: nonNegNum,
  retainerFee: nonNegNum,
  brokerageAgreementRef: z.string().trim().optional(),
  commissionAgreementRef: z.string().trim().optional(),
  dealStatus: z
    .enum(["LEAD", "NEGOTIATION", "AGREEMENT_SIGNED", "CLOSED_WON", "CLOSED_LOST"])
    .default("NEGOTIATION"),
  contractReference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const sourcingProjectSchema = z.object({
  buyerId: z.string().uuid().optional().or(z.literal("")),
  buyerRequirementId: z.string().uuid().optional().or(z.literal("")),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  productId: z.string().uuid().optional().or(z.literal("")),
  hsCodeId: z.string().uuid().optional().or(z.literal("")),
  requestedQuantity: positiveNum,
  targetPrice: nonNegNum.optional(),
  quotedPrice: nonNegNum.optional(),
  moq: nonNegNum.optional(),
  currency: z.string().trim().length(3).default("USD"),
  specificationsSummary: z.string().trim().optional(),
  inspectionRequired: z.boolean().default(false),
  inspectionStatus: z.string().trim().optional(),
  inspectionNotes: z.string().trim().optional(),
  sourcingFeeType: z.string().trim().optional(),
  sourcingFeeAmount: nonNegNum,
  sourcingStatus: z
    .enum(["SEARCHING", "SHORTLISTED", "SAMPLING", "INSPECTION", "MATCHED", "CANCELLED"])
    .default("SEARCHING"),
  notes: z.string().trim().optional(),
});

export const shipmentSchema = z.object({
  transactionId: z.string().uuid("Originating Transaction is required."),
  shippingCompany: z.string().trim().optional(),
  freightForwarder: z.string().trim().optional(),
  vesselName: z.string().trim().optional(),
  containerNumber: z.string().trim().optional(),
  bookingNumber: z.string().trim().optional(),
  billOfLadingNumber: z.string().trim().optional(),
  portOfLoading: z.string().trim().min(2, "Port of Loading is required."),
  portOfDestination: z.string().trim().min(2, "Port of Destination is required."),
  etd: z.string().optional(),
  eta: z.string().optional(),
  shipmentStatus: z
    .enum([
      "NOT_STARTED",
      "BOOKING_CONFIRMED",
      "STUFFING",
      "CUSTOMS_CLEARANCE",
      "DEPARTED",
      "IN_TRANSIT",
      "ARRIVED_PORT",
      "DELIVERED",
      "CANCELLED",
    ])
    .default("BOOKING_CONFIRMED"),
  freightCost: nonNegNum,
  insuranceCost: nonNegNum,
  currency: z.string().trim().length(3).default("USD"),
  internalNotes: z.string().trim().optional(),
});
