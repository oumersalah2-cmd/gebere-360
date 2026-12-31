import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, optionalAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  CropProtectionListingCreateSchema,
  CropProtectionListingUpdateSchema,
  CropProtectionListing,
  CropProtectionGuidanceResult,
} from '@gebere/shared';
import { inMemoryStore, isUsingPrisma, prisma, ensureUserProfile } from '../../lib/db';
import { AppError, NotFoundError, ForbiddenError, BadRequestError } from '../../middleware/errorHandler';

export const cropProtectionRouter = Router();

// A supplier publishes a business contact number, not their account, licence,
// email, private notes or exact stock count. Whitelist public fields on both routes.
function publicListing(row: object) {
  const allowed = ['id', 'productId', 'supplierName', 'storeName', 'packageSize',
    'priceAmount', 'currency', 'inStock', 'region', 'zone', 'woreda', 'contactPhone',
    'status', 'createdAt', 'updatedAt', 'product'];
  return Object.fromEntries(Object.entries(row).filter(([key]) => allowed.includes(key)));
}

// GET /api/v1/crop-protection/products - List registered products with search & filters
cropProtectionRouter.get('/products', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { crop, category, query, registrationStatus } = req.query;

    if (isUsingPrisma && prisma) {
      try {
        const whereClause: Record<string, unknown> = {};

        if (category && category !== 'all') {
          whereClause.category = String(category);
        }
        if (registrationStatus && registrationStatus !== 'all') {
          whereClause.registrationStatus = String(registrationStatus);
        }
        if (crop && crop !== 'all') {
          const cropStr = String(crop);
          whereClause.supportedCrops = { has: cropStr };
        }
        if (query) {
          const q = String(query);
          whereClause.OR = [
            { tradeName: { contains: q, mode: 'insensitive' } },
            { brandName: { contains: q, mode: 'insensitive' } },
            { activeIngredient: { contains: q, mode: 'insensitive' } },
            { registrationNumber: { contains: q, mode: 'insensitive' } },
            { targetPests: { hasSome: [q] } },
          ];
        }

        const products = await prisma.cropProtectionProduct.findMany({
          where: whereClause,
          include: {
            approvedUses: true,
            listings: {
              where: { status: 'active' },
              select: { priceAmount: true },
            },
          },
          orderBy: { tradeName: 'asc' },
        });

        // Enhance with min price and listing counts
        const mapped = products.map((p: any) => {
          const prices = p.listings.map((l: any) => l.priceAmount);
          const minPrice = prices.length > 0 ? Math.min(...prices) : undefined;
          return {
            ...p,
            minPriceAmount: minPrice,
            listingCount: p.listings.length,
            listings: undefined, // keep summary clean
          };
        });

        res.json({ success: true, data: mapped, total: mapped.length });
        return;
      } catch (error) {
        if (error instanceof NotFoundError) throw error;
        throw new AppError('The product catalogue is temporarily unavailable.', 503, 'CATALOGUE_UNAVAILABLE');
      }
    }

    // In-memory fallback
    let products = Array.from(inMemoryStore.cropProtectionProducts.values());

    if (category && category !== 'all') {
      products = products.filter((p) => p.category === category);
    }
    if (registrationStatus && registrationStatus !== 'all') {
      products = products.filter((p) => p.registrationStatus === registrationStatus);
    }
    if (crop && crop !== 'all') {
      const cropNorm = String(crop).toLowerCase();
      products = products.filter((p) =>
        p.supportedCrops.some((c) => c.toLowerCase().includes(cropNorm))
      );
    }
    if (query) {
      const q = String(query).toLowerCase();
      products = products.filter(
        (p) =>
          p.tradeName.toLowerCase().includes(q) ||
          (p.brandName && p.brandName.toLowerCase().includes(q)) ||
          p.activeIngredient.toLowerCase().includes(q) ||
          p.registrationNumber.toLowerCase().includes(q) ||
          p.targetPests.some((pest) => pest.toLowerCase().includes(q))
      );
    }

    const mapped = products.map((p) => {
      const relevantListings = Array.from(inMemoryStore.cropProtectionListings.values()).filter(
        (l) => l.productId === p.id && l.status === 'active'
      );
      const prices = relevantListings.map((l) => l.priceAmount);
      return {
        ...p,
        minPriceAmount: prices.length > 0 ? Math.min(...prices) : undefined,
        listingCount: relevantListings.length,
      };
    });

    res.json({ success: true, data: mapped, total: mapped.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/crop-protection/products/:id - Product detail with approved uses & supplier offers
cropProtectionRouter.get('/products/:id', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;

    if (isUsingPrisma && prisma) {
      try {
        const product = await prisma.cropProtectionProduct.findUnique({
          where: { id },
          include: {
            approvedUses: true,
            listings: {
              where: { status: 'active' },
              orderBy: { priceAmount: 'asc' },
            },
          },
        });

        if (!product) {
          throw new NotFoundError(`Crop protection product '${id}' not found`);
        }

        res.json({ success: true, data: {...product, listings:product.listings.map(publicListing)} });
        return;
      } catch (error) {
        if (error instanceof NotFoundError) throw error;
        throw new AppError('The product catalogue is temporarily unavailable.', 503, 'CATALOGUE_UNAVAILABLE');
      }
    }

    const product = inMemoryStore.cropProtectionProducts.get(id);
    if (!product) {
      throw new NotFoundError(`Crop protection product '${id}' not found`);
    }

    const listings = Array.from(inMemoryStore.cropProtectionListings.values())
      .filter((l) => l.productId === id && l.status === 'active')
      .sort((a, b) => a.priceAmount - b.priceAmount);

    res.json({
      success: true,
      data: {
        ...product,
        listings:listings.map(publicListing),
      },
    });
  } catch (err) {
    next(err);
  }
});

// A crop name or a search term is insufficient evidence for selecting a product.
cropProtectionRouter.get('/guidance', (req, res) => {
  const crop = String(req.query.crop ?? '').trim().toLowerCase();
  const guidance: CropProtectionGuidanceResult = {
    crop: ['Coffee','Teff','Barley','Wheat','Maize'].find(name => name.toLowerCase() === crop) ?? 'Unspecified',
    diseaseOrPest: 'Unconfirmed',
    ipmRecommendation: 'Check both sides of the leaf and look at nearby plants.',
    culturalPractices: ['Note where the marks started and whether they are spreading.'],
    registeredProducts: [],
    safetyNotice: 'Ask a local farm adviser to check the plant before choosing any treatment.',
    extensionContactRecommended: true,
    authority: 'Gebere general guidance',
  };
  res.json({success:true, data:guidance});
});

// GET /api/v1/crop-protection/listings - Filter supplier listings across Oromia
cropProtectionRouter.get('/listings', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { productId, region, zone, woreda, myOnly, inStockOnly } = req.query;
    const userId = req.user?.id;

    if (isUsingPrisma && prisma) {
      try {
        const whereClause: Record<string, unknown> = {};

        if (myOnly === 'true' && userId) {
          whereClause.supplierId = userId;
        } else {
          whereClause.status = 'active';
        }

        if (productId) {
          whereClause.productId = String(productId);
        }
        if (region && region !== 'all') {
          whereClause.region = { contains: String(region), mode: 'insensitive' };
        }
        if (zone && zone !== 'all') {
          whereClause.zone = { contains: String(zone), mode: 'insensitive' };
        }
        if (woreda && woreda !== 'all') {
          whereClause.woreda = { contains: String(woreda), mode: 'insensitive' };
        }
        if (inStockOnly === 'true') {
          whereClause.inStock = true;
        }

        const listings = await prisma.cropProtectionListing.findMany({
          where: whereClause,
          include: {
            product: {
              select: {
                id: true,
                tradeName: true,
                brandName: true,
                activeIngredient: true,
                category: true,
                whoToxicityClass: true,
                registrationNumber: true,
                registrationStatus: true,
              },
            },
          },
          orderBy: { priceAmount: 'asc' },
        });

        res.json({ success: true, data: myOnly === 'true' && userId ? listings : listings.map(publicListing), total: listings.length });
        return;
      } catch (error) {
        if (error instanceof NotFoundError) throw error;
        throw new AppError('The product catalogue is temporarily unavailable.', 503, 'CATALOGUE_UNAVAILABLE');
      }
    }

    let listings = Array.from(inMemoryStore.cropProtectionListings.values());

    if (myOnly === 'true' && userId) {
      listings = listings.filter((l) => l.supplierId === userId);
    } else {
      const filterStatus = 'active';
      listings = listings.filter((l) => l.status === filterStatus);
    }

    if (productId) {
      listings = listings.filter((l) => l.productId === productId);
    }
    if (region && region !== 'all') {
      listings = listings.filter((l) => l.region.toLowerCase().includes(String(region).toLowerCase()));
    }
    if (zone && zone !== 'all') {
      listings = listings.filter((l) => l.zone.toLowerCase().includes(String(zone).toLowerCase()));
    }
    if (woreda && woreda !== 'all') {
      listings = listings.filter((l) => l.woreda.toLowerCase().includes(String(woreda).toLowerCase()));
    }
    if (inStockOnly === 'true') {
      listings = listings.filter((l) => l.inStock);
    }

    const enhanced = listings.map((l) => {
      const prod = inMemoryStore.cropProtectionProducts.get(l.productId);
      return {
        ...l,
        product: prod
          ? {
              id: prod.id,
              tradeName: prod.tradeName,
              brandName: prod.brandName,
              activeIngredient: prod.activeIngredient,
              category: prod.category,
              whoToxicityClass: prod.whoToxicityClass,
              registrationNumber: prod.registrationNumber,
              registrationStatus: prod.registrationStatus,
            }
          : undefined,
      };
    });

    res.json({ success: true, data: myOnly === 'true' && userId ? enhanced : enhanced.map(publicListing), total: enhanced.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/crop-protection/listings - Authorized supplier creates a product listing
cropProtectionRouter.post(
  '/listings',
  requireAuth,
  validateBody(CropProtectionListingCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      await ensureUserProfile(user);

      const data = req.body;

      // A listing is not evidence of dealer licensing.
      if (isUsingPrisma && prisma) {
        const product = await prisma.cropProtectionProduct.findUnique({
          where: { id: data.productId },
        });

        if (!product) {
          throw new BadRequestError(
            `Cannot create listing: Product '${data.productId}' is not registered in this catalogue.`
          );
        }

        const listing = await prisma.cropProtectionListing.create({
          data: {
            ...data,
            supplierId: user.id,
            isVerifiedDealer: false,
          },
          include: {
            product: true,
          },
        });

        res.status(201).json({ success: true, data: listing });
        return;
      }

      const product = inMemoryStore.cropProtectionProducts.get(data.productId);
      if (!product) {
        throw new BadRequestError(
          `Cannot create listing: Product '${data.productId}' is not registered in this catalogue.`
        );
      }

      const newListing: CropProtectionListing = {
        ...data,
        id: `cpl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        supplierId: user.id,
        isVerifiedDealer: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      inMemoryStore.cropProtectionListings.set(newListing.id, newListing);

      res.status(201).json({
        success: true,
        data: {
          ...newListing,
          product,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/v1/crop-protection/listings/:id - Supplier updates their own listing
cropProtectionRouter.patch(
  '/listings/:id',
  requireAuth,
  validateBody(CropProtectionListingUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const id = req.params.id as string;

      if (isUsingPrisma && prisma) {
        const existing = await prisma.cropProtectionListing.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundError(`Listing '${id}' not found`);
        }

        if (existing.supplierId !== user.id) {
          throw new ForbiddenError('You can only update your own supplier listings.');
        }

        const updated = await prisma.cropProtectionListing.update({
          where: { id },
          data: { ...req.body, isVerifiedDealer: false },
        });

        res.json({ success: true, data: updated });
        return;
      }

      const existing = inMemoryStore.cropProtectionListings.get(id);
      if (!existing) {
        throw new NotFoundError(`Listing '${id}' not found`);
      }

      if (existing.supplierId !== user.id) {
        throw new ForbiddenError('You can only update your own supplier listings.');
      }

      const updated: CropProtectionListing = {
        ...existing,
        ...req.body,
        isVerifiedDealer: false,
        updatedAt: new Date().toISOString(),
      };

      inMemoryStore.cropProtectionListings.set(id, updated);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/v1/crop-protection/listings/:id - Supplier deletes their listing
cropProtectionRouter.delete(
  '/listings/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const id = req.params.id as string;

      if (isUsingPrisma && prisma) {
        const existing = await prisma.cropProtectionListing.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundError(`Listing '${id}' not found`);
        }

        if (existing.supplierId !== user.id) {
          throw new ForbiddenError('You can only delete your own supplier listings.');
        }

        await prisma.cropProtectionListing.delete({ where: { id } });
        res.json({ success: true, message: 'Supplier listing deleted successfully' });
        return;
      }

      const existing = inMemoryStore.cropProtectionListings.get(id);
      if (!existing) {
        throw new NotFoundError(`Listing '${id}' not found`);
      }

      if (existing.supplierId !== user.id) {
        throw new ForbiddenError('You can only delete your own supplier listings.');
      }

      inMemoryStore.cropProtectionListings.delete(id);
      res.json({ success: true, message: 'Supplier listing deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// Older clients must never see a delivery confirmation without a real dispatch.
cropProtectionRouter.post('/listings/:id/inquiries', (_req,res) => {
  res.status(503).json({success:false, error:{
    code:'DISPATCH_UNAVAILABLE', message:'No message was sent. Call the supplier directly.',
  }});
});
