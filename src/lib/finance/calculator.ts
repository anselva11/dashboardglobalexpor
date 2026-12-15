import Decimal from "decimal.js";

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type FeeCalculationMode = "FIXED" | "PERCENTAGE" | "PER_UNIT" | "QUANTITY_BASED";

export type ServiceLineCategory =
  | "BILLABLE_SERVICE"
  | "ADDITIONAL_CHARGE"
  | "OPERATIONAL_COST"
  | "THIRD_PARTY_DISBURSEMENT"
  | "CUSTOMER_FUND_HELD"
  | "TAX";

export interface FeeLineInput {
  label: string;
  itemType: ServiceLineCategory;
  feeMode: FeeCalculationMode;
  rateOrUnit: string | number;
  quantity: string | number;
  minimumFee?: string | number | null;
  maximumFee?: string | number | null;
  isBillable?: boolean;
}

export interface ServiceFeeCalculatorInput {
  baseValue: string | number;
  quantity: string | number;
  currency: string;
  exchangeRate: string | number;
  taxRatePercent: string | number;
  items: FeeLineInput[];
}

export interface ComputedFeeLine {
  label: string;
  itemType: ServiceLineCategory;
  feeMode: FeeCalculationMode;
  rateOrUnit: string;
  quantity: string;
  amount: string;
  isBillable: boolean;
}

export interface ServiceFeeCalculationResult {
  currency: string;
  exchangeRate: string;
  baseValue: string;
  quantity: string;
  lineResults: ComputedFeeLine[];
  billableServiceFees: string;
  agreedAdditionalCharges: string;
  totalClientCharges: string;
  companyRevenue: string;
  directOperationalCosts: string;
  thirdPartyDisbursements: string;
  customerFundsHeld: string;
  taxAmount: string;
  grossProfit: string;
  netProfit: string;
  grossMarginPercent: string;
  baseCurrencyRevenue: string;
  baseCurrencyNetProfit: string;
}

function toSafeDecimal(value: string | number | null | undefined, fieldName: string): Decimal {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  const d = new Decimal(value);
  if (!d.isFinite()) {
    throw new Error(`Invalid numeric value for ${fieldName}.`);
  }
  if (d.isNegative()) {
    throw new Error(`${fieldName} cannot be negative.`);
  }
  return d;
}

export function calculateFeeLineAmount(params: {
  feeMode: FeeCalculationMode;
  baseValue: Decimal;
  defaultQuantity: Decimal;
  rateOrUnit: Decimal;
  lineQuantity: Decimal;
  minimumFee?: Decimal | null;
  maximumFee?: Decimal | null;
}): Decimal {
  const { feeMode, baseValue, defaultQuantity, rateOrUnit, lineQuantity, minimumFee, maximumFee } =
    params;

  let computed: Decimal;

  switch (feeMode) {
    case "FIXED":
      computed = rateOrUnit;
      break;
    case "PERCENTAGE":
      // Commission = Deal Value * Commission Rate (%)
      computed = baseValue.times(rateOrUnit.dividedBy(100));
      break;
    case "PER_UNIT":
      // Total Fee = Quantity * Fee Per Unit
      computed = lineQuantity.gt(0) ? lineQuantity.times(rateOrUnit) : defaultQuantity.times(rateOrUnit);
      break;
    case "QUANTITY_BASED":
      computed = defaultQuantity.times(rateOrUnit).times(lineQuantity.gt(0) ? lineQuantity : 1);
      break;
    default:
      throw new Error(`Unsupported fee mode: ${feeMode}`);
  }

  if (minimumFee && minimumFee.gt(0) && computed.lt(minimumFee)) {
    computed = minimumFee;
  }
  if (maximumFee && maximumFee.gt(0) && computed.gt(maximumFee)) {
    computed = maximumFee;
  }

  return computed.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/**
 * Computes complete PT Global Expor Indonesia service fee breakdown using
 * strict Decimal arithmetic (no IEEE-754 floating point drift).
 *
 * Formulas enforced:
 * - Percentage Commission = Deal Value * (Rate / 100)
 * - Per Unit Fee = Quantity * Fee Per Unit
 * - Total Client Charges = Sum of Billable Service Fees + Agreed Additional Charges + Taxes (+ Disbursements/Held Funds billed)
 * - Company Revenue = Billable Service Fees + Agreed Additional Charges (excluding third-party disbursements & customer funds held)
 * - Gross Service Margin = Company Revenue - Direct Operational Costs
 * - Net Profit = Gross Service Margin - Taxes (or configured non-billable taxes)
 * - Gross Margin % = (Gross Profit / Company Revenue) * 100
 */
export function calculateServiceFees(
  input: ServiceFeeCalculatorInput
): ServiceFeeCalculationResult {
  if (!input.currency || input.currency.trim().length !== 3) {
    throw new Error("A valid 3-letter ISO currency code is required.");
  }

  const baseValue = toSafeDecimal(input.baseValue, "Deal / Goods Base Value");
  const quantity = toSafeDecimal(input.quantity, "Quantity");
  const exchangeRate = toSafeDecimal(input.exchangeRate, "Exchange Rate");
  const taxRatePercent = toSafeDecimal(input.taxRatePercent, "Tax Rate");

  if (exchangeRate.lte(0)) {
    throw new Error("Exchange Rate must be greater than zero.");
  }
  if (taxRatePercent.gt(100)) {
    throw new Error("Tax Rate cannot exceed 100%.");
  }

  let billableServiceFees = new Decimal(0);
  let agreedAdditionalCharges = new Decimal(0);
  let directOperationalCosts = new Decimal(0);
  let thirdPartyDisbursements = new Decimal(0);
  let customerFundsHeld = new Decimal(0);
  let explicitTaxLines = new Decimal(0);

  const lineResults: ComputedFeeLine[] = input.items.map((item, idx) => {
    const label = item.label.trim();
    if (!label) {
      throw new Error(`Fee line #${idx + 1} requires a label.`);
    }

    const rateOrUnit = toSafeDecimal(item.rateOrUnit, `${label} rate/amount`);
    const lineQty = toSafeDecimal(item.quantity, `${label} quantity`);
    const minFee =
      item.minimumFee !== undefined && item.minimumFee !== null && item.minimumFee !== ""
        ? toSafeDecimal(item.minimumFee, `${label} minimum fee`)
        : null;
    const maxFee =
      item.maximumFee !== undefined && item.maximumFee !== null && item.maximumFee !== ""
        ? toSafeDecimal(item.maximumFee, `${label} maximum fee`)
        : null;

    if (minFee && maxFee && maxFee.gt(0) && minFee.gt(maxFee)) {
      throw new Error(`${label}: minimum fee cannot exceed maximum fee.`);
    }

    const amount = calculateFeeLineAmount({
      feeMode: item.feeMode,
      baseValue,
      defaultQuantity: quantity,
      rateOrUnit,
      lineQuantity: lineQty,
      minimumFee: minFee,
      maximumFee: maxFee,
    });

    const isBillable = item.isBillable !== false;

    switch (item.itemType) {
      case "BILLABLE_SERVICE":
        if (isBillable) billableServiceFees = billableServiceFees.plus(amount);
        break;
      case "ADDITIONAL_CHARGE":
        if (isBillable) agreedAdditionalCharges = agreedAdditionalCharges.plus(amount);
        break;
      case "OPERATIONAL_COST":
        directOperationalCosts = directOperationalCosts.plus(amount);
        break;
      case "THIRD_PARTY_DISBURSEMENT":
        thirdPartyDisbursements = thirdPartyDisbursements.plus(amount);
        break;
      case "CUSTOMER_FUND_HELD":
        customerFundsHeld = customerFundsHeld.plus(amount);
        break;
      case "TAX":
        explicitTaxLines = explicitTaxLines.plus(amount);
        break;
    }

    return {
      label,
      itemType: item.itemType,
      feeMode: item.feeMode,
      rateOrUnit: rateOrUnit.toFixed(4),
      quantity: lineQty.toFixed(4),
      amount: amount.toFixed(2),
      isBillable,
    };
  });

  // Company revenue strictly excludes third-party disbursements and customer funds held
  const companyRevenue = billableServiceFees.plus(agreedAdditionalCharges);
  const autoTaxAmount = companyRevenue.times(taxRatePercent.dividedBy(100)).toDecimalPlaces(2);
  const taxAmount = explicitTaxLines.gt(0) ? explicitTaxLines : autoTaxAmount;

  // Total client charges = Billable service fees + agreed additional charges + pass-through disbursements + held funds + tax
  const totalClientCharges = companyRevenue
    .plus(thirdPartyDisbursements)
    .plus(customerFundsHeld)
    .plus(taxAmount);

  const grossProfit = companyRevenue.minus(directOperationalCosts);
  const netProfit = grossProfit; // Output VAT/tax is collected on top of revenue; internal cost tax if any is in operational costs
  const grossMarginPercent = companyRevenue.gt(0)
    ? grossProfit.dividedBy(companyRevenue).times(100)
    : new Decimal(0);

  return {
    currency: input.currency.toUpperCase(),
    exchangeRate: exchangeRate.toFixed(6),
    baseValue: baseValue.toFixed(2),
    quantity: quantity.toFixed(4),
    lineResults,
    billableServiceFees: billableServiceFees.toFixed(2),
    agreedAdditionalCharges: agreedAdditionalCharges.toFixed(2),
    totalClientCharges: totalClientCharges.toFixed(2),
    companyRevenue: companyRevenue.toFixed(2),
    directOperationalCosts: directOperationalCosts.toFixed(2),
    thirdPartyDisbursements: thirdPartyDisbursements.toFixed(2),
    customerFundsHeld: customerFundsHeld.toFixed(2),
    taxAmount: taxAmount.toFixed(2),
    grossProfit: grossProfit.toFixed(2),
    netProfit: netProfit.toFixed(2),
    grossMarginPercent: grossMarginPercent.toFixed(2),
    baseCurrencyRevenue: companyRevenue.times(exchangeRate).toFixed(2),
    baseCurrencyNetProfit: netProfit.times(exchangeRate).toFixed(2),
  };
}

/**
 * Trading profit calculation:
 * Revenue = Quantity * Selling Price (or total selling revenue)
 * Direct Cost of Goods & Logistics = (Quantity * Purchase Price) + Freight + Insurance + Inland + Packaging + Inspection + Customs/Tax + Other
 * Gross Profit = Revenue - Total Direct Cost
 * Gross Margin % = (Gross Profit / Revenue) * 100
 */
export function calculateTradingFinancials(params: {
  quantity: string | number;
  purchaseUnitPrice: string | number;
  sellingUnitPrice: string | number;
  freightCost?: string | number;
  insuranceCost?: string | number;
  inlandTransportCost?: string | number;
  packagingCost?: string | number;
  inspectionCost?: string | number;
  customsAndTaxCost?: string | number;
  otherOperationalCost?: string | number;
}) {
  const qty = toSafeDecimal(params.quantity, "Quantity");
  if (qty.lte(0)) {
    throw new Error("Quantity must be greater than zero.");
  }

  const buyUnit = toSafeDecimal(params.purchaseUnitPrice, "Purchase Price");
  const sellUnit = toSafeDecimal(params.sellingUnitPrice, "Selling Price");

  const freight = toSafeDecimal(params.freightCost, "Freight Cost");
  const insurance = toSafeDecimal(params.insuranceCost, "Insurance Cost");
  const inland = toSafeDecimal(params.inlandTransportCost, "Inland Transportation");
  const packaging = toSafeDecimal(params.packagingCost, "Packaging Cost");
  const inspection = toSafeDecimal(params.inspectionCost, "Inspection Cost");
  const customs = toSafeDecimal(params.customsAndTaxCost, "Customs & Tax Costs");
  const other = toSafeDecimal(params.otherOperationalCost, "Other Operational Costs");

  const goodsCost = qty.times(buyUnit);
  const revenue = qty.times(sellUnit).toDecimalPlaces(2);
  const totalDirectCosts = goodsCost
    .plus(freight)
    .plus(insurance)
    .plus(inland)
    .plus(packaging)
    .plus(inspection)
    .plus(customs)
    .plus(other)
    .toDecimalPlaces(2);

  const grossProfit = revenue.minus(totalDirectCosts).toDecimalPlaces(2);
  const netProfit = grossProfit;
  const grossMarginPercent = revenue.gt(0)
    ? grossProfit.dividedBy(revenue).times(100).toDecimalPlaces(2)
    : new Decimal(0);

  return {
    goodsCost: goodsCost.toFixed(2),
    totalDirectCosts: totalDirectCosts.toFixed(2),
    revenue: revenue.toFixed(2),
    grossProfit: grossProfit.toFixed(2),
    netProfit: netProfit.toFixed(2),
    grossMarginPercent: grossMarginPercent.toFixed(2),
  };
}

/**
 * Brokerage commission calculation supporting Fixed, Percentage, Success Fee, Retainer, Custom.
 */
export function calculateBrokerageCommission(params: {
  dealValue: string | number;
  commissionModel: "FIXED" | "PERCENTAGE" | "SUCCESS_FEE" | "RETAINER" | "CUSTOM";
  commissionRate?: string | number;
  fixedCommission?: string | number;
  retainerFee?: string | number;
}): { calculatedCommission: string } {
  const dealValue = toSafeDecimal(params.dealValue, "Deal Value");
  const rate = toSafeDecimal(params.commissionRate, "Commission Rate");
  const fixed = toSafeDecimal(params.fixedCommission, "Fixed Commission");
  const retainer = toSafeDecimal(params.retainerFee, "Retainer Fee");

  let total = new Decimal(0);

  switch (params.commissionModel) {
    case "FIXED":
      total = fixed;
      break;
    case "PERCENTAGE":
    case "SUCCESS_FEE":
      total = dealValue.times(rate.dividedBy(100));
      break;
    case "RETAINER":
      total = retainer;
      break;
    case "CUSTOM":
      total = retainer.plus(fixed).plus(dealValue.times(rate.dividedBy(100)));
      break;
  }

  return {
    calculatedCommission: total.toDecimalPlaces(2).toFixed(2),
  };
}
