import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { productSchema } from "@/lib/validators/master-data";
import { generateReferenceCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/audit";

function apiError(err: unknown) {
  const message = err instanceof Error ? err.message : "Operation failed.";
  const status = message.startsWith("UNAUTHORIZED")
    ? 401
    : message.startsWith("FORBIDDEN")
    ? 403
    : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    await requireApiEmployee("view");
    const [products, categories, hsCodes, suppliers] = await Promise.all([
      prisma.product.findMany({
        where: { deletedAt: null },
        include: {
          category: true,
          primaryHsCode: true,
          supplierProducts: { include: { supplier: true } },
          priceHistory: { orderBy: { effectiveDate: "desc" }, take: 5 },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } }),
      prisma.hsCode.findMany({ where: { deletedAt: null }, orderBy: { hsCodeNumber: "asc" } }),
      prisma.supplier.findMany({
        where: { deletedAt: null },
        select: { id: true, supplierCode: true, companyName: true, country: true },
        orderBy: { companyName: "asc" },
      }),
    ]);

    return NextResponse.json({ products, categories, hsCodes, suppliers });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();

    if (body.action === "LINK_SUPPLIER") {
      const link = await prisma.supplierProduct.upsert({
        where: {
          supplierId_productId: {
            supplierId: body.supplierId,
            productId: body.productId,
          },
        },
        update: {
          unitPrice: body.unitPrice ?? 0,
          currency: (body.currency || "USD").toUpperCase(),
          moq: body.moq ?? null,
          isPreferred: Boolean(body.isPreferred),
        },
        create: {
          supplierId: body.supplierId,
          productId: body.productId,
          unitPrice: body.unitPrice ?? 0,
          currency: (body.currency || "USD").toUpperCase(),
          moq: body.moq ?? null,
          isPreferred: Boolean(body.isPreferred),
        },
      });
      return NextResponse.json({ link }, { status: 201 });
    }

    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid product data." },
        { status: 400 }
      );
    }

    const d = parsed.data;

    let categoryId: string | null = null;
    if (d.categoryName) {
      const cat = await prisma.productCategory.upsert({
        where: { name: d.categoryName },
        update: {},
        create: { name: d.categoryName },
      });
      categoryId = cat.id;
    }

    if (d.primaryHsCodeId) {
      const hsExists = await prisma.hsCode.findFirst({
        where: { id: d.primaryHsCodeId, deletedAt: null },
      });
      if (!hsExists) {
        return NextResponse.json(
          { error: "Referenced HS Code does not exist." },
          { status: 400 }
        );
      }
    }

    const product = await prisma.product.create({
      data: {
        productCode: generateReferenceCode("PRD"),
        name: d.name,
        categoryId,
        description: d.description || null,
        primaryHsCodeId: d.primaryHsCodeId || null,
        countryOfOrigin: d.countryOfOrigin,
        unitOfMeasurement: d.unitOfMeasurement,
        grade: d.grade || null,
        specifications: d.specifications || null,
        packaging: d.packaging || null,
        moq: d.moq ?? null,
        purchasePrice: d.purchasePrice ?? null,
        sellingPrice: d.sellingPrice ?? null,
        currency: d.currency.toUpperCase(),
        availableQuantity: d.availableQuantity ?? null,
        certificates: d.certificates || null,
        status: d.status,
        internalNotes: d.internalNotes || null,
        ...(d.supplierId
          ? {
              supplierProducts: {
                create: {
                  supplierId: d.supplierId,
                  unitPrice: d.purchasePrice ?? 0,
                  currency: d.currency.toUpperCase(),
                  moq: d.moq ?? null,
                  isPreferred: true,
                },
              },
            }
          : {}),
        ...(d.primaryHsCodeId
          ? {
              productHsCodes: {
                create: {
                  hsCodeId: d.primaryHsCodeId,
                  jurisdictionCountry: d.countryOfOrigin,
                  isPrimary: true,
                },
              },
            }
          : {}),
      },
    });

    if (d.purchasePrice !== null && d.purchasePrice !== undefined) {
      await prisma.productPriceHistory.create({
        data: {
          productId: product.id,
          supplierId: d.supplierId || null,
          priceType: "PURCHASE",
          price: d.purchasePrice,
          currency: d.currency.toUpperCase(),
          notes: "Initial product registration",
        },
      });
    }
    if (d.sellingPrice !== null && d.sellingPrice !== undefined) {
      await prisma.productPriceHistory.create({
        data: {
          productId: product.id,
          priceType: "SELLING",
          price: d.sellingPrice,
          currency: d.currency.toUpperCase(),
          notes: "Initial product registration",
        },
      });
    }

    await recordAuditLog({
      userId: actor.id,
      action: "PRODUCT_CREATED",
      entityType: "PRODUCT",
      entityId: product.id,
      summary: `Created product ${product.name} (${product.productCode}).`,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("edit");
    const body = await request.json();
    const { id, ...rest } = body;
    if (!id) {
      return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
    }

    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const parsed = productSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid product update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let categoryId = existing.categoryId;
    if (d.categoryName) {
      const cat = await prisma.productCategory.upsert({
        where: { name: d.categoryName },
        update: {},
        create: { name: d.categoryName },
      });
      categoryId = cat.id;
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        name: d.name,
        categoryId,
        description: d.description || null,
        primaryHsCodeId: d.primaryHsCodeId || null,
        countryOfOrigin: d.countryOfOrigin,
        unitOfMeasurement: d.unitOfMeasurement,
        grade: d.grade || null,
        specifications: d.specifications || null,
        packaging: d.packaging || null,
        moq: d.moq ?? null,
        purchasePrice: d.purchasePrice ?? null,
        sellingPrice: d.sellingPrice ?? null,
        currency: d.currency.toUpperCase(),
        availableQuantity: d.availableQuantity ?? null,
        certificates: d.certificates || null,
        status: d.status,
        internalNotes: d.internalNotes || null,
      },
    });

    if (
      d.purchasePrice !== null &&
      d.purchasePrice !== undefined &&
      String(d.purchasePrice) !== existing.purchasePrice?.toString()
    ) {
      await prisma.productPriceHistory.create({
        data: {
          productId: id,
          priceType: "PURCHASE",
          price: d.purchasePrice,
          currency: d.currency.toUpperCase(),
          notes: "Price updated",
        },
      });
    }
    if (
      d.sellingPrice !== null &&
      d.sellingPrice !== undefined &&
      String(d.sellingPrice) !== existing.sellingPrice?.toString()
    ) {
      await prisma.productPriceHistory.create({
        data: {
          productId: id,
          priceType: "SELLING",
          price: d.sellingPrice,
          currency: d.currency.toUpperCase(),
          notes: "Price updated",
        },
      });
    }

    await recordAuditLog({
      userId: actor.id,
      action: "PRODUCT_UPDATED",
      entityType: "PRODUCT",
      entityId: id,
      summary: `Updated product ${updated.name} (${updated.productCode}).`,
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireApiEmployee("delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
    }
    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    await prisma.product.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "PRODUCT_DELETED",
      entityType: "PRODUCT",
      entityId: id,
      summary: `Soft-deleted product ${existing.name} (${existing.productCode}).`,
    });
    return NextResponse.json({ message: "Product archived." });
  } catch (err) {
    return apiError(err);
  }
}
