import { prisma } from "@/lib/prisma";
import { generateReferenceCode } from "@/lib/utils";

/**
 * Resolves an existing controlled legal Company entity or creates a new one
 * using normalized Company Name + Country + Tax ID / NPWP / NIB to prevent
 * duplicate legal identities across Suppliers, Buyers, and Clients.
 */
export async function resolveOrCreateCompany(params: {
  linkCompanyId?: string | null;
  companyName: string;
  legalName?: string | null;
  country: string;
  province?: string | null;
  city?: string | null;
  address?: string | null;
  taxId?: string | null;
  nib?: string | null;
  npwp?: string | null;
  website?: string | null;
  email?: string | null;
  phone?: string | null;
}): Promise<string> {
  if (params.linkCompanyId) {
    const existing = await prisma.company.findFirst({
      where: { id: params.linkCompanyId, deletedAt: null },
    });
    if (existing) return existing.id;
  }

  // Match by NPWP/NIB/Tax ID or exact Company Name + Country
  const normalizedName = params.companyName.trim();
  const existingMatch = await prisma.company.findFirst({
    where: {
      deletedAt: null,
      OR: [
        ...(params.npwp ? [{ npwp: params.npwp }] : []),
        ...(params.nib ? [{ nib: params.nib }] : []),
        ...(params.taxId ? [{ taxId: params.taxId }] : []),
        {
          companyName: { equals: normalizedName, mode: "insensitive" },
          country: { equals: params.country.trim(), mode: "insensitive" },
        },
      ],
    },
  });

  if (existingMatch) {
    return existingMatch.id;
  }

  const created = await prisma.company.create({
    data: {
      companyCode: generateReferenceCode("CMP"),
      companyName: normalizedName,
      legalName: params.legalName || normalizedName,
      country: params.country.trim(),
      province: params.province || null,
      city: params.city || null,
      address: params.address || null,
      taxId: params.taxId || null,
      nib: params.nib || null,
      npwp: params.npwp || null,
      website: params.website || null,
      email: params.email || null,
      phone: params.phone || null,
    },
  });

  return created.id;
}
