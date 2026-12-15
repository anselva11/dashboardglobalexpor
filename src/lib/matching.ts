import Decimal from "decimal.js";

export interface MatchCandidateSupplier {
  id: string;
  supplierCode: string;
  companyName: string;
  country: string;
  productsSupplied: string | null;
  productSpecifications: string | null;
  minimumOrderQuantity: string | null;
  unitPrice: string | null;
  currency: string;
  incoterms: string | null;
  portOfLoading: string | null;
  verificationStatus: string;
  supplierProducts: Array<{
    unitPrice: string;
    currency: string;
    moq: string | null;
    product: {
      id: string;
      name: string;
      countryOfOrigin: string;
      specifications: string | null;
      primaryHsCode?: { hsCodeNumber: string } | null;
    };
  }>;
}

export interface MatchCandidateBuyer {
  id: string;
  buyerCode: string;
  companyName: string;
  country: string;
  requiredProducts: string | null;
  productSpecifications: string | null;
  estimatedOrderQuantity: string | null;
  targetPrice: string | null;
  targetCurrency: string;
  destinationPort: string | null;
  preferredIncoterms: string | null;
  verificationStatus: string;
}

export interface SupplierBuyerMatchResult {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierCountry: string;
  supplierVerification: string;
  supplierPrice: string | null;
  supplierCurrency: string;
  supplierMoq: string | null;
  buyerId: string;
  buyerCode: string;
  buyerName: string;
  buyerCountry: string;
  buyerTargetPrice: string | null;
  buyerCurrency: string;
  buyerQty: string | null;
  score: number;
  reasons: string[];
  priceSpreadNote: string;
}

function tokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

/**
 * Computes deterministic, explainable matches strictly from real Supplier and Buyer records.
 */
export function computeSupplierBuyerMatches(
  suppliers: MatchCandidateSupplier[],
  buyers: MatchCandidateBuyer[]
): SupplierBuyerMatchResult[] {
  const matches: SupplierBuyerMatchResult[] = [];

  for (const buyer of buyers) {
    const buyerTokens = new Set([
      ...tokenize(buyer.requiredProducts),
      ...tokenize(buyer.productSpecifications),
    ]);

    for (const supplier of suppliers) {
      const reasons: string[] = [];
      let score = 0;

      const supplierTextParts = [
        supplier.productsSupplied,
        supplier.productSpecifications,
        ...supplier.supplierProducts.map((sp) => sp.product.name),
        ...supplier.supplierProducts.map((sp) => sp.product.specifications),
      ];
      const supplierTokens = new Set(
        supplierTextParts.flatMap((part) => tokenize(part))
      );

      const overlappingKeywords = Array.from(buyerTokens).filter((t) =>
        supplierTokens.has(t)
      );

      if (overlappingKeywords.length > 0) {
        score += Math.min(45, overlappingKeywords.length * 15);
        reasons.push(`Product/spec overlap: ${overlappingKeywords.slice(0, 4).join(", ")}`);
      }

      if (
        buyer.preferredIncoterms &&
        supplier.incoterms &&
        buyer.preferredIncoterms.toLowerCase().includes(supplier.incoterms.toLowerCase())
      ) {
        score += 15;
        reasons.push(`Incoterms aligned (${supplier.incoterms})`);
      }

      if (supplier.verificationStatus === "VERIFIED") {
        score += 15;
        reasons.push("Verified supplier profile");
      }

      // MOQ & Quantity compatibility
      if (buyer.estimatedOrderQuantity && supplier.minimumOrderQuantity) {
        const bQty = new Decimal(buyer.estimatedOrderQuantity);
        const sMoq = new Decimal(supplier.minimumOrderQuantity);
        if (bQty.gte(sMoq)) {
          score += 15;
          reasons.push(`Order qty (${bQty.toFixed(0)}) meets MOQ (${sMoq.toFixed(0)})`);
        } else {
          reasons.push(`Note: Order qty below supplier MOQ (${sMoq.toFixed(0)})`);
        }
      }

      // Price comparison when same currency
      let priceSpreadNote = "Insufficient price data";
      if (buyer.targetPrice && supplier.unitPrice) {
        if (buyer.targetCurrency === supplier.currency) {
          const target = new Decimal(buyer.targetPrice);
          const cost = new Decimal(supplier.unitPrice);
          const spread = target.minus(cost);
          if (spread.gte(0)) {
            score += 20;
            reasons.push(
              `Positive target spread: +${spread.toFixed(2)} ${supplier.currency}/unit`
            );
            priceSpreadNote = `+${spread.toFixed(2)} ${supplier.currency} margin headroom`;
          } else {
            priceSpreadNote = `${spread.toFixed(2)} ${supplier.currency} above target`;
          }
        } else {
          priceSpreadNote = `Cross-currency (${supplier.currency} vs ${buyer.targetCurrency})`;
        }
      }

      if (score >= 20 && reasons.length > 0) {
        matches.push({
          id: `${supplier.id}-${buyer.id}`,
          supplierId: supplier.id,
          supplierCode: supplier.supplierCode,
          supplierName: supplier.companyName,
          supplierCountry: supplier.country,
          supplierVerification: supplier.verificationStatus,
          supplierPrice: supplier.unitPrice,
          supplierCurrency: supplier.currency,
          supplierMoq: supplier.minimumOrderQuantity,
          buyerId: buyer.id,
          buyerCode: buyer.buyerCode,
          buyerName: buyer.companyName,
          buyerCountry: buyer.country,
          buyerTargetPrice: buyer.targetPrice,
          buyerCurrency: buyer.targetCurrency,
          buyerQty: buyer.estimatedOrderQuantity,
          score: Math.min(100, score),
          reasons,
          priceSpreadNote,
        });
      }
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}
