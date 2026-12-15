import { describe, expect, it } from "vitest";
import {
  calculateBrokerageCommission,
  calculateServiceFees,
  calculateTradingFinancials,
} from "@/lib/finance/calculator";
import { computeSupplierBuyerMatches } from "@/lib/matching";
import { hsCodeSchema } from "@/lib/validators/master-data";
import { undernameProjectSchema } from "@/lib/validators/operations";

describe("Service Fee Calculator (Decimal.js exact arithmetic)", () => {
  it("computes percentage commission, per-unit fees, and separates pass-through disbursements from company revenue", () => {
    const res = calculateServiceFees({
      baseValue: "100000",
      quantity: "25",
      currency: "USD",
      exchangeRate: "16000",
      taxRatePercent: "11",
      items: [
        {
          label: "Undername Service Fee",
          itemType: "BILLABLE_SERVICE",
          feeMode: "PERCENTAGE",
          rateOrUnit: "2.5",
          quantity: "1",
        },
        {
          label: "Documentation Handling",
          itemType: "BILLABLE_SERVICE",
          feeMode: "PER_UNIT",
          rateOrUnit: "20",
          quantity: "25",
        },
        {
          label: "Courier Fee",
          itemType: "ADDITIONAL_CHARGE",
          feeMode: "FIXED",
          rateOrUnit: "150",
          quantity: "1",
        },
        {
          label: "Internal Customs Officer",
          itemType: "OPERATIONAL_COST",
          feeMode: "FIXED",
          rateOrUnit: "400",
          quantity: "1",
        },
        {
          label: "Port Terminal Handling (3rd Party)",
          itemType: "THIRD_PARTY_DISBURSEMENT",
          feeMode: "FIXED",
          rateOrUnit: "1200",
          quantity: "1",
        },
        {
          label: "Customer Duty Deposit Held",
          itemType: "CUSTOMER_FUND_HELD",
          feeMode: "FIXED",
          rateOrUnit: "5000",
          quantity: "1",
        },
      ],
    });

    // Billable service = 2500 + 500 = 3000; Additional = 150 -> Company Revenue = 3150.00
    expect(res.billableServiceFees).toBe("3000.00");
    expect(res.agreedAdditionalCharges).toBe("150.00");
    expect(res.companyRevenue).toBe("3150.00");
    expect(res.directOperationalCosts).toBe("400.00");
    expect(res.thirdPartyDisbursements).toBe("1200.00");
    expect(res.customerFundsHeld).toBe("5000.00");
    // Tax = 11% of 3150 = 346.50
    expect(res.taxAmount).toBe("346.50");
    // Gross profit = 3150 - 400 = 2750.00
    expect(res.grossProfit).toBe("2750.00");
    // Total client charges = 3150 + 1200 + 5000 + 346.50 = 9696.50
    expect(res.totalClientCharges).toBe("9696.50");
    // Gross margin % = 2750 / 3150 * 100 = 87.30
    expect(res.grossMarginPercent).toBe("87.30");
  });

  it("enforces minimum and maximum fee clamping", () => {
    const res = calculateServiceFees({
      baseValue: "1000",
      quantity: "1",
      currency: "USD",
      exchangeRate: "1",
      taxRatePercent: "0",
      items: [
        {
          label: "Min-Clamped Fee",
          itemType: "BILLABLE_SERVICE",
          feeMode: "PERCENTAGE",
          rateOrUnit: "1", // 10 -> clamped to 250
          quantity: "1",
          minimumFee: "250",
        },
        {
          label: "Max-Clamped Fee",
          itemType: "ADDITIONAL_CHARGE",
          feeMode: "FIXED",
          rateOrUnit: "5000", // clamped to 1500
          quantity: "1",
          maximumFee: "1500",
        },
      ],
    });

    expect(res.billableServiceFees).toBe("250.00");
    expect(res.agreedAdditionalCharges).toBe("1500.00");
  });

  it("rejects negative fees and invalid exchange rates", () => {
    expect(() =>
      calculateServiceFees({
        baseValue: "1000",
        quantity: "1",
        currency: "USD",
        exchangeRate: "0",
        taxRatePercent: "11",
        items: [],
      })
    ).toThrow("Exchange Rate must be greater than zero");

    expect(() =>
      calculateServiceFees({
        baseValue: "1000",
        quantity: "1",
        currency: "USD",
        exchangeRate: "1",
        taxRatePercent: "11",
        items: [
          {
            label: "Bad Fee",
            itemType: "BILLABLE_SERVICE",
            feeMode: "FIXED",
            rateOrUnit: "-50",
            quantity: "1",
          },
        ],
      })
    ).toThrow("cannot be negative");
  });
});

describe("Trading & Brokerage Formulas", () => {
  it("computes trading revenue, direct costs, gross profit, and gross margin accurately", () => {
    const trading = calculateTradingFinancials({
      quantity: "100",
      purchaseUnitPrice: "50",
      sellingUnitPrice: "75",
      freightCost: "400",
      insuranceCost: "100",
      customsAndTaxCost: "200",
    });

    expect(trading.goodsCost).toBe("5000.00");
    expect(trading.totalDirectCosts).toBe("5700.00");
    expect(trading.revenue).toBe("7500.00");
    expect(trading.grossProfit).toBe("1800.00");
    expect(trading.grossMarginPercent).toBe("24.00");
  });

  it("computes brokerage commissions across all models", () => {
    expect(
      calculateBrokerageCommission({
        dealValue: "200000",
        commissionModel: "PERCENTAGE",
        commissionRate: "3",
      }).calculatedCommission
    ).toBe("6000.00");

    expect(
      calculateBrokerageCommission({
        dealValue: "200000",
        commissionModel: "FIXED",
        fixedCommission: "4500",
      }).calculatedCommission
    ).toBe("4500.00");
  });
});

describe("Compliance & Regulatory Validation", () => {
  it("requires official regulatory source reference for HS Codes", () => {
    const bad = hsCodeSchema.safeParse({
      hsCodeNumber: "0901.11.10",
      description: "Arabica green coffee beans",
      classificationLevel: "NATIONAL_TARIFF",
      chapter: "09",
      jurisdictionCountry: "Indonesia",
      importDutyRate: 5,
      exportDutyRate: 0,
      vatRate: 11,
      sourceReference: "",
    });
    expect(bad.success).toBe(false);
  });

  it("requires actual goods owner and legal authorization reference for Undername projects", () => {
    const bad = undernameProjectSchema.safeParse({
      serviceType: "UNDERNAME_EXPORT",
      clientId: "550e8400-e29b-41d4-a716-446655440000",
      actualOwnerName: "",
      contractingCompany: "PT Sample",
      exporterOrImporterOfRecord: "PT Global Expor Indonesia",
      quantity: 10,
      goodsValue: 10000,
      legalAuthorizationRef: "",
    });
    expect(bad.success).toBe(false);
  });
});

describe("Supplier-Buyer Matching Engine", () => {
  it("returns empty array when databases are empty", () => {
    expect(computeSupplierBuyerMatches([], [])).toEqual([]);
  });

  it("matches compatible supplier and buyer records with transparent explanation", () => {
    const matches = computeSupplierBuyerMatches(
      [
        {
          id: "s1",
          supplierCode: "SUP-001",
          companyName: "PT Agro Nusantara",
          country: "Indonesia",
          productsSupplied: "Arabica Coffee Beans Grade A",
          productSpecifications: "Moisture max 12%",
          minimumOrderQuantity: "10",
          unitPrice: "4200",
          currency: "USD",
          incoterms: "FOB",
          portOfLoading: "Belawan",
          verificationStatus: "VERIFIED",
          supplierProducts: [],
        },
      ],
      [
        {
          id: "b1",
          buyerCode: "BUY-001",
          companyName: "Hamburg Roasters GmbH",
          country: "Germany",
          requiredProducts: "Arabica Coffee Beans",
          productSpecifications: "Grade A Moisture 12%",
          estimatedOrderQuantity: "20",
          targetPrice: "4800",
          targetCurrency: "USD",
          destinationPort: "Hamburg",
          preferredIncoterms: "FOB",
          verificationStatus: "VERIFIED",
        },
      ]
    );

    expect(matches).toHaveLength(1);
    expect(matches[0].score).toBeGreaterThanOrEqual(70);
    expect(matches[0].priceSpreadNote).toContain("+600.00 USD");
  });
});
