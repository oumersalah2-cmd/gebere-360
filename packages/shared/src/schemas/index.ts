import { z } from 'zod';

export const MeasurementUnitSchema = z.enum(['meters', 'kilometers', 'feet']);

export const VolumeUnitSchema = z.enum(['Quintals', 'Metric Tons', 'kg', 'Bags']);

export const CurrencySchema = z.enum(['ETB', 'USD']);

export const ExpenseCategorySchema = z.enum([
  'land_preparation',
  'seeds',
  'fertilizer',
  'crop_protection',
  'labor',
  'irrigation',
  'equipment_rental',
  'transportation',
  'other',
]);

export const CommodityCategorySchema = z.enum([
  'cereals_grains',
  'pulses',
  'coffee_spices',
  'oilseeds',
  'vegetables',
  'fruits',
  'livestock_dairy',
  'equipment_inputs',
]);

export const RectangularCalculationSchema = z.object({
  length: z
    .number({ invalid_type_error: 'Length must be a valid number' })
    .positive('Length must be greater than zero'),
  width: z
    .number({ invalid_type_error: 'Width must be a valid number' })
    .positive('Width must be greater than zero'),
  lengthUnit: MeasurementUnitSchema,
  widthUnit: MeasurementUnitSchema,
  pricePerSquareMeter: z.number().positive().optional().nullable(),
  pricePerHectare: z.number().positive().optional().nullable(),
});

export const PolygonCoordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const PolygonCalculationSchema = z.object({
  coordinates: z
    .array(PolygonCoordinateSchema)
    .min(3, 'At least 3 coordinate vertices are required to estimate plot area'),
  pricePerSquareMeter: z.number().positive().optional().nullable(),
  pricePerHectare: z.number().positive().optional().nullable(),
});

export const LandRecordCreateSchema = z.object({
  farmId: z.string().optional().nullable(),
  plotName: z.string().min(1, 'Plot name is required').max(120),
  crop: z.string().max(80).optional().nullable(),
  calculationMethod: z.enum(['rectangular', 'polygon']),
  measurementSource: z.enum(['manual', 'map_polygon', 'gps_walk']).optional().default('manual'),
  gpsAccuracyMeters: z.number().nonnegative().optional().nullable(),
  length: z.number().positive().optional().nullable(),
  width: z.number().positive().optional().nullable(),
  lengthUnit: MeasurementUnitSchema.optional().nullable(),
  widthUnit: MeasurementUnitSchema.optional().nullable(),
  coordinates: z.array(PolygonCoordinateSchema).optional().nullable(),
  pricePerSquareMeter: z.number().positive().optional().nullable(),
  pricePerHectare: z.number().positive().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const LandRecordUpdateSchema = LandRecordCreateSchema.partial();

export const FarmCreateSchema = z.object({
  name: z.string().min(2, 'Farm name must be at least 2 characters').max(120),
  region: z.string().min(2, 'Region is required').max(80),
  zone: z.string().max(80).optional().nullable(),
  woreda: z.string().max(80).optional().nullable(),
  kebele: z.string().max(80).optional().nullable(),
  soilType: z.string().max(80).optional().nullable(),
  totalHectares: z
    .number({ invalid_type_error: 'Total hectares must be a number' })
    .positive('Total hectares must be greater than zero'),
  primaryCrop: z.string().max(80).optional().nullable(),
  plantingDate: z.string().max(35).optional().nullable(),
  harvestingDate: z.string().max(35).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const FarmUpdateSchema = FarmCreateSchema.partial();

export const FarmActivityCreateSchema = z.object({
  activityType: z.enum([
    'planting',
    'fertilizing',
    'weeding',
    'spraying',
    'irrigation',
    'scouting',
    'harvesting',
    'other',
  ]),
  title: z.string().min(2, 'Activity title is required').max(120),
  description: z.string().max(1000).optional().nullable(),
  activityDate: z.string().min(10, 'Valid activity date is required').max(35),
  status: z.enum(['planned', 'in_progress', 'completed']).default('planned'),
  costETB: z.number().nonnegative().optional().nullable(),
});

export const FarmActivityUpdateSchema = FarmActivityCreateSchema.partial();

export const ExpenseCreateSchema = z.object({
  farmId: z.string().min(1, 'Farm ID is required'),
  season: z.string().min(1, 'Season is required').max(40),
  category: ExpenseCategorySchema,
  description: z.string().min(1, 'Description is required').max(255),
  amount: z
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive('Amount must be greater than zero'),
  currency: CurrencySchema.default('ETB'),
  date: z.string().min(10, 'Valid date is required').max(35),
  receiptUrl: z.string().url('Receipt must be a valid URL').optional().nullable(),
});

export const ExpenseUpdateSchema = ExpenseCreateSchema.partial();

export const HarvestCreateSchema = z.object({
  farmId: z.string().min(1, 'Farm ID is required'),
  crop: z.string().min(1, 'Crop name is required').max(80),
  season: z.string().min(1, 'Season is required').max(40),
  harvestDate: z.string().min(10, 'Harvest date is required').max(35),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than zero'),
  unit: VolumeUnitSchema,
  sellingPricePerUnit: z
    .number({ invalid_type_error: 'Price per unit must be a number' })
    .positive('Selling price per unit must be greater than zero'),
  currency: CurrencySchema.default('ETB'),
  buyerName: z.string().max(120).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const HarvestUpdateSchema = HarvestCreateSchema.partial();

export const MarketplaceListingCreateSchema = z.object({
  commodityName: z.string().min(2, 'Commodity name is required').max(100),
  variety: z.string().min(1, 'Variety is required').max(100),
  category: CommodityCategorySchema,
  description: z.string().min(10, 'Description must be at least 10 characters').max(2000),
  volumeAmount: z
    .number({ invalid_type_error: 'Volume amount must be a number' })
    .positive('Volume amount must be greater than zero'),
  volumeUnit: VolumeUnitSchema,
  moistureLevel: z.number().min(0).max(100).optional().nullable(),
  askingPriceAmount: z
    .number({ invalid_type_error: 'Price must be a number' })
    .positive('Price must be greater than zero'),
  priceUnit: z.enum(['kg', 'Quintal', 'Metric Ton']),
  currency: CurrencySchema.default('ETB'),
  region: z.string().min(2, 'Region is required').max(80),
  zone: z.string().min(1, 'Zone is required').max(80),
  woreda: z.string().min(1, 'Woreda is required').max(80),
  cooperativeName: z.string().max(150).optional().nullable(),
  contactPerson: z.string().min(2, 'Contact person name is required').max(100),
  contactPhone: z.string().min(7, 'Contact phone is required').max(30),
  contactEmail: z.string().email('Invalid email address').optional().nullable(),
  certifications: z.array(z.string()).default([]),
  status: z.enum(['active', 'draft', 'sold']).default('active'),
  harvestYear: z.number().int().min(2020).max(2035),
  imageUrls: z.array(z.string()).default([]),
});

export const MarketplaceListingUpdateSchema = MarketplaceListingCreateSchema.partial();

export const MarketplaceInquiryCreateSchema = z.object({
  senderName: z.string().min(2, 'Sender name is required').max(100),
  senderPhone: z.string().min(7, 'Sender phone is required').max(30),
  senderEmail: z.string().email('Invalid email address').optional().nullable(),
  message: z.string().min(5, 'Message must be at least 5 characters').max(1000),
  offeredPrice: z.number().positive().optional().nullable(),
});

export const UserProfileUpdateSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100).optional(),
  phone: z.string().max(30).optional().nullable(),
  region: z.string().max(80).optional().nullable(),
  zone: z.string().max(80).optional().nullable(),
  woreda: z.string().max(80).optional().nullable(),
  cooperativeName: z.string().max(150).optional().nullable(),
});

export const CropProtectionCategorySchema = z.enum([
  'fungicide',
  'insecticide',
  'herbicide',
  'seed_treatment',
  'biological_control',
  'other',
]);

export const CropProtectionListingCreateSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  supplierName: z.string().min(2, 'Supplier name is required').max(120),
  storeName: z.string().max(120).optional().nullable(),
  licenseNumber: z.string().trim().min(2).max(80).optional().nullable(),
  packageSize: z.string().min(1, 'Package size is required').max(60),
  priceAmount: z.number().positive('Price must be greater than zero'),
  currency: CurrencySchema.default('ETB'),
  inStock: z.boolean().default(true),
  stockQuantity: z.number().int().nonnegative().optional().nullable(),
  region: z.string().min(2, 'Region is required').max(80),
  zone: z.string().min(1, 'Zone is required').max(80),
  woreda: z.string().min(1, 'Woreda is required').max(80),
  contactPhone: z.string().min(7, 'Contact phone is required').max(30),
  contactEmail: z.string().email('Invalid email address').optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  status: z.enum(['active', 'out_of_stock', 'inactive']).default('active'),
});

export const CropProtectionListingUpdateSchema = CropProtectionListingCreateSchema.partial();

export const CropProtectionInquirySchema = z.object({
  senderName: z.string().min(2, 'Sender name is required').max(100),
  senderPhone: z.string().min(7, 'Contact phone is required').max(30),
  senderEmail: z.string().email('Invalid email address').optional().nullable(),
  message: z.string().min(5, 'Message must be at least 5 characters').max(1000),
  quantityRequested: z.number().int().positive().max(1000000).optional().nullable(),
  consentToShareContact: z.literal(true),
});

export const CropProtectionDealerDecisionSchema = z.object({
  approved: z.boolean(),
  confirmed: z.boolean().default(false),
  evidenceRef: z.string().trim().min(5).max(500),
  note: z.string().trim().min(5).max(500),
  expectedUpdatedAt: z.string().datetime(),
}).refine(v => !v.approved || v.confirmed, 'Confirm independent license verification before approval.');

const RegistryText = z.string().trim().min(1).max(300);
export const CropProtectionRegistrySchema = z.object({
  confirmed: z.literal(true),
  tradeName: RegistryText,
  brandName: RegistryText.optional(),
  activeIngredient: RegistryText,
  category: CropProtectionCategorySchema,
  formulation: RegistryText,
  registrationNumber: z.string().trim().min(2).max(80),
  registrationAuthority: RegistryText,
  sourceOrganization: RegistryText,
  registrySourceRef: z.string().trim().min(5).max(500),
  whoToxicityClass: z.enum(['Class Ia (Extremely Hazardous)','Class Ib (Highly Hazardous)','Class II (Moderately Hazardous)','Class III (Slightly Hazardous)','Class U (Unlikely Acute Hazard)']),
  supportedCrops: z.array(RegistryText).min(1).max(30),
  targetPests: z.array(RegistryText).min(1).max(50),
  safetyPrecautions: z.array(RegistryText).min(1).max(30),
  ppeRequirements: z.array(RegistryText).min(1).max(30),
  packagingSizes: z.array(RegistryText).max(30),
  withholdingPeriodDays: z.number().int().min(0).max(365),
  storageInstructions: z.string().trim().min(1).max(1000),
  disposalInstructions: z.string().trim().min(1).max(1000),
  approvedUses: z.array(z.object({crop:RegistryText,targetProblem:RegistryText,applicationMethod:z.string().trim().min(1).max(1000),applicationTiming:z.string().trim().min(1).max(1000),safetyNotes:z.string().trim().min(1).max(1000),phiDays:z.number().int().min(0).max(365)})).min(1).max(30),
}).refine(v => v.approvedUses.every(u => v.supportedCrops.includes(u.crop) && u.phiDays <= v.withholdingPeriodDays), 'Use only listed crops and set the summary withholding period to at least the maximum documented crop-specific interval.');

export const MarketplaceInquiryUpdateSchema = z.object({
  status: z.enum(['pending', 'read', 'responded']),
});

export const NotificationCreateSchema = z.object({
  title: z.string().min(1).max(150),
  message: z.string().min(1).max(1000),
  type: z.enum(['diagnosis', 'marketplace', 'farm', 'finance', 'system']).default('system'),
  link: z.string().max(300).optional().nullable(),
});

export const AuthRegisterSchema = z.object({
  email: z.string().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  phone: z.string().max(30).optional().nullable(),
  region: z.string().max(80).optional().default('Oromia'),
  zone: z.string().max(80).optional().nullable(),
  woreda: z.string().max(80).optional().nullable(),
  role: z.enum(['farmer', 'cooperative_manager', 'buyer', 'agronomist']).default('farmer'),
});

export const AuthLoginSchema = z.object({
  email: z.string().email('Valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

export const AuthRefreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const AuthForgotPasswordSchema = z.object({
  email: z.string().email('Valid email address is required'),
  redirectTo: z.string().url().optional(),
});

export const AdminUserRoleUpdateSchema = z.object({
  role: z.enum(['farmer', 'cooperative_manager', 'buyer', 'agronomist', 'admin']),
});

