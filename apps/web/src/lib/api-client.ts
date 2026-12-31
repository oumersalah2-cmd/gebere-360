import { ALL_ETHIOPIA_LOCATIONS } from "@gebere/shared";
import { sharedRegions, guestReadiness, readyForPhoto, requestDeadline } from "./region-preload";
import {
  Farm,
  LandRecord,
  LandAreaResult,
  Expense,
  Harvest,
  FinanceSummary,
  MarketplaceListing,
  MarketplaceInquiry,
  UserProfile,
  CropHealthDiagnosisNotice,
  CropProfile,
  ZoneItem,
  EthiopiaRegionSummary,
  DiagnosisRequestInput,
  DiagnosisResult,
  PendingDiagnosisReview,
  DiagnosisReview,
  AdminDiagnosisReview,
  DiagnosisReviewDecision,
  RectangularCalculationInput,
  PolygonCalculationInput,
  calculateRectangularArea,
  calculatePolygonArea,
  CropProtectionProduct,
  CropProtectionListing,
  CropProtectionGuidanceResult,
  CropProtectionInquiryInput,
  FarmActivity,
  FarmPerformance,
  NotificationItem,
  AgriculturalQuestionInput,
  AgriculturalAnswerResult,
} from '@gebere/shared';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export interface DiagnosisHistoryItem {
  localizedName?: string;
  id: string;
  userId?: string | null;
  crop: string;
  symptoms?: string | null;
  diseaseIdentified?: string | null;
  diseaseName?: string;
  confidence?: number | null;
  confidenceScore?: number | null;
  status?: string;
  region?: string | null;
  imageUrl?: string | null;
  source?: string | null;
  createdAt?: string;
}

export interface CreateCropProtectionListingInput {
  productId: string;
  supplierName: string;
  storeName: string;
  licenseNumber?: string;
  packageSize: string;
  priceAmount: number;
  currency?: string;
  region: string;
  zone?: string;
  woreda?: string;
  contactPhone: string;
  contactEmail?: string;
  inStock?: boolean;
  stockQuantity?: number;
  notes?: string;
}

export type UpdateCropProtectionListingInput = Partial<CreateCropProtectionListingInput> & {
  status?: 'active' | 'paused' | 'sold_out' | 'archived';
};

// Session state storage helper (persists demo token or short-lived JWT)
export const getAuthToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('gebere_auth_token');
  if (token && (process.env.NODE_ENV !== 'production' ||
      (token !== 'demo-token' && !token.startsWith('demo-user-')))) return token;
  if (process.env.NODE_ENV === 'production') return null;
  if (
    localStorage.getItem('gebere_demo_mode') === 'true' ||
    process.env.NEXT_PUBLIC_DEMO_MODE === 'true'
  ) {
    return 'demo-token';
  }
  return null;
};

export const setAuthToken = (token: string | null) => {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('gebere_auth_token', token);
  } else {
    localStorage.removeItem('gebere_auth_token');
  }
  window.dispatchEvent(new Event("gebere-session"));
};

export const clearAuthSession = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('gebere_auth_token');
  localStorage.removeItem('gebere_demo_mode');
  window.dispatchEvent(new Event("gebere-session"));
};

export const isDemoMode = (): boolean => {
  if (typeof window === 'undefined' || process.env.NODE_ENV === 'production') return false;
  if (localStorage.getItem('gebere_demo_mode') === 'true') return true;
  if (localStorage.getItem('gebere_auth_token')) return false;
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

export const setDemoMode = (enabled: boolean) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('gebere_demo_mode', enabled ? 'true' : 'false');
  window.dispatchEvent(new Event("gebere-session"));
};

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  total?: number;
  unreadCount?: number;
  error?: { message: string; code: string };
}

let refreshing: Promise<boolean> | undefined;
async function refreshAccess(previous: string) {
  const response = await apiRequest<{accessToken: string}>('/auth/refresh', {method:'POST'}, false);
  if (previous !== getAuthToken()) return false;
  if (!response.data) {
    if (response.error?.code === 'UNAUTHORIZED') clearAuthSession();
    return false;
  }
  setAuthToken(response.data.accessToken);
  return true;
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}, retry = true): Promise<ApiEnvelope<T>> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
    'X-Gebere-Client': 'web',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      signal: options.signal ?? requestDeadline(endpoint === '/crop-health/diagnose' ? 45_000 : 30_000),
      cache: options.cache ?? 'no-store',
      headers,
    });

    if (res.status === 401 && token && retry && !isDemoMode() &&
        (!endpoint.startsWith('/auth/') || endpoint === '/auth/logout' || endpoint === '/auth/me')) {
      if (token === getAuthToken()) {
        refreshing ??= refreshAccess(token).finally(() => { refreshing = undefined; });
        if (await refreshing) return apiRequest<T>(endpoint, options, false);
      }
    }
    if ([502,503,504].includes(res.status) && !res.headers.get('content-type')?.includes('application/json')) {
      return {success:false, error:{code:'SERVICE_UNAVAILABLE',message:'The service is still starting. Try again shortly.'}};
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        error: {
          code: `HTTP_${res.status}`,
          message: res.statusText || `Unexpected response status ${res.status}`,
        },
      };
    }

    const json = (await res.json()) as ApiEnvelope<T>;
    return json;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network request failed';
    console.warn(`[API Client] Error connecting to backend at ${endpoint}:`, message);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Check your internet connection. We could not confirm the result.',
      },
    };
  }
}

export const regionsUrl = API_BASE_URL + '/locations/regions';
export const prepareGuestDiagnosis = guestReadiness(() => fetch(API_BASE_URL + "/health", {cache: "no-store", credentials: "omit", signal: requestDeadline(25_000)}));

export const apiClient = {
  // 1. Health
  async getHealth() {
    return apiRequest<{
      status: string;
      service: string;
      version: string;
      database: { status: string; isPrisma: boolean };
    }>('/health');
  },

  // 2. Farms
  async getFarms(strict = false): Promise<Farm[]> {
    const res = await apiRequest<Farm[]>('/farms');
    if (res.success && res.data) return res.data;
    if (strict) throw new Error(res.error?.message || 'Could not load records.');
    return [];
  },

  async getFarm(farmId: string): Promise<Farm | null> {
    const res = await apiRequest<Farm>(`/farms/${farmId}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async createFarm(farm: Omit<Farm, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<Farm> {
    const res = await apiRequest<Farm>('/farms', {
      method: 'POST',
      body: JSON.stringify(farm),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to save farm to cloud database.');
  },

  async deleteFarm(farmId: string): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/farms/${farmId}`, {
      method: 'DELETE',
    });
    return res.success;
  },

  // 3. Land Calculator
  async calculateRectangularLand(input: RectangularCalculationInput): Promise<LandAreaResult> {
    const res = await apiRequest<LandAreaResult>('/land/calculate', {
      method: 'POST',
      body: JSON.stringify({ method: 'rectangular', ...input }),
    });
    if (res.success && res.data) return res.data;
    // Local calculation fallback
    return calculateRectangularArea(input);
  },

  async calculatePolygonLand(input: PolygonCalculationInput): Promise<LandAreaResult> {
    const res = await apiRequest<LandAreaResult>('/land/calculate', {
      method: 'POST',
      body: JSON.stringify({ method: 'polygon', ...input }),
    });
    if (res.success && res.data) return res.data;
    // Local calculation fallback
    return calculatePolygonArea(input.coordinates);
  },

  async getLandRecords(farmId?: string, strict = false): Promise<LandRecord[]> {
    const query = farmId ? `?farmId=${farmId}` : '';
    const res = await apiRequest<LandRecord[]>(`/land/records${query}`);
    if (res.success && res.data) return res.data;
    if (strict) throw new Error(res.error?.message || 'Could not load records.');
    return [];
  },

  async getLandRecord(id: string): Promise<LandRecord | null> {
    const res = await apiRequest<LandRecord>(`/land/records/${id}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async saveLandRecord(record: Partial<LandRecord>): Promise<LandRecord | null> {
    const res = await apiRequest<LandRecord>('/land/records', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to save plot record to database.');
  },

  async updateLandRecord(id: string, updates: Partial<LandRecord>): Promise<LandRecord | null> {
    const res = await apiRequest<LandRecord>(`/land/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to update plot record in database.');
  },

  async deleteLandRecord(id: string): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/land/records/${id}`, {
      method: 'DELETE',
    });
    return res.success;
  },

  // 4. Expenses
  async getExpenses(farmId?: string, season?: string): Promise<Expense[]> {
    const params = new URLSearchParams();
    if (farmId) params.append('farmId', farmId);
    if (season) params.append('season', season);
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await apiRequest<Expense[]>(`/expenses${query}`);
    if (res.success && res.data) return res.data;
    throw new Error('Could not load expenses.');
  },

  async createExpense(expense: Omit<Expense, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<Expense> {
    const res = await apiRequest<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(expense),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to save expense record to database.');
  },

  async deleteExpense(id: string): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/expenses/${id}`, {
      method: 'DELETE',
    });
    return res.success;
  },

  // 5. Harvests
  async getHarvests(farmId?: string, season?: string): Promise<Harvest[]> {
    const params = new URLSearchParams();
    if (farmId) params.append('farmId', farmId);
    if (season) params.append('season', season);
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await apiRequest<Harvest[]>(`/harvests${query}`);
    if (res.success && res.data) return res.data;
    return [];
  },

  async createHarvest(harvest: Omit<Harvest, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<Harvest> {
    const res = await apiRequest<Harvest>('/harvests', {
      method: 'POST',
      body: JSON.stringify(harvest),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to save harvest record to database.');
  },

  async deleteHarvest(id: string): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/harvests/${id}`, {
      method: 'DELETE',
    });
    return res.success;
  },

  // 6. Finance Summary
  async getFinanceSummary(farmId?: string, season?: string): Promise<FinanceSummary> {
    const params = new URLSearchParams();
    if (farmId) params.append('farmId', farmId);
    if (season) params.append('season', season);
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await apiRequest<FinanceSummary>(`/finance/summary${query}`);
    if (res.success && res.data) return res.data;

    throw new Error(res.error?.message || 'Failed to load finance summary from the API.');
  },

  // 7. Marketplace
  async getListings(filters?: { category?: string; region?: string; query?: string; myOnly?: boolean }): Promise<MarketplaceListing[]> {
    const params = new URLSearchParams();
    if (filters?.category) params.append('category', filters.category);
    if (filters?.region) params.append('region', filters.region);
    if (filters?.query) params.append('query', filters.query);
    if (filters?.myOnly) params.append('myOnly', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await apiRequest<MarketplaceListing[]>(`/marketplace/listings${query}`);
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not load listings.');
  },

  async getListing(id: string): Promise<MarketplaceListing | null> {
    const res = await apiRequest<MarketplaceListing>(`/marketplace/listings/${id}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async createListing(listing: Omit<MarketplaceListing, 'id' | 'sellerId' | 'createdAt' | 'updatedAt'>): Promise<MarketplaceListing | null> {
    const res = await apiRequest<MarketplaceListing>('/marketplace/listings', {
      method: 'POST',
      body: JSON.stringify(listing),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not publish this listing.');
  },

  async deleteListing(id: string): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/marketplace/listings/${id}`, {
      method: 'DELETE',
    });
    return res.success;
  },

  async submitInquiry(listingId: string, inquiry: Omit<MarketplaceInquiry, 'id' | 'listingId' | 'status' | 'createdAt'>): Promise<boolean> {
    const res = await apiRequest<{ success: boolean }>(`/marketplace/listings/${listingId}/inquiries`, {
      method: 'POST',
      body: JSON.stringify(inquiry),
    });
    if (!res.success) throw new Error(res.error?.message || 'Inquiry could not be sent.');
    return true;
  },

  // 8. Crop Health Status
  async getCropHealthStatus(): Promise<CropHealthDiagnosisNotice> {
    const res = await apiRequest<CropHealthDiagnosisNotice>('/crop-health/status');
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to load crop health service status.');
  },

  // 9. Profile
  async getProfile(): Promise<UserProfile | null> {
    const res = await apiRequest<UserProfile>('/profiles/me');
    if (res.success && res.data) return res.data;
    return null;
  },

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile | null> {
    const res = await apiRequest<UserProfile>('/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    if (res.success && res.data) return res.data;
    return null;
  },

  // 10. Crops Catalogue (Dynamic)
  async getCrops(zone?: string): Promise<CropProfile[]> {
    const query = zone ? `?zone=${encodeURIComponent(zone)}` : '';
    const res = await apiRequest<CropProfile[]>(`/crops${query}`);
    if (res.success && res.data) return res.data;
    throw new Error('Could not load the crop guide.');
  },

  async getCrop(id: string): Promise<CropProfile | null> {
    const res = await apiRequest<CropProfile>(`/crops/${id}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  // 11. All-Ethiopia Locations (Dynamic)
  getRegions: sharedRegions(async (): Promise<EthiopiaRegionSummary[]> => {
    // Match the HTML preload. This endpoint is public and needs no token.
    const response = await fetch(regionsUrl, {signal:requestDeadline(25_000)});
    if (!response.ok) return [];
    const res: ApiEnvelope<EthiopiaRegionSummary[]> = await response.json();
    if (res.success && res.data) return res.data;
    return [];
  }),

  async getZones(region?: string): Promise<ZoneItem[]> {
    return Object.entries(ALL_ETHIOPIA_LOCATIONS)
      .filter(([id, r]) => !region || r.region === region || id === region)
      .flatMap(([, r]) => r.zones);
  },

  async getZoneDetails(zoneId: string): Promise<ZoneItem | null> {
    const res = await apiRequest<ZoneItem>(`/locations/zones/${zoneId}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async getWoredas(zone?: string, region?: string): Promise<Array<{ id: string; name: string; zoneName?: string; region?: string }>> {
    const params = new URLSearchParams();
    if (zone) params.append('zone', zone);
    if (region) params.append('region', region);
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await apiRequest<Array<{ id: string; name: string; zoneName?: string; region?: string }>>(`/locations/woredas${query}`);
    if (res.success && res.data) return res.data;
    return [];
  },

  // 12. Gebere Vision AI Diagnostic Assistant
  async diagnoseCrop(input: DiagnosisRequestInput): Promise<DiagnosisResult | PendingDiagnosisReview | null> {
    const token = getAuthToken();
    if (input.imageUrl) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false)
        throw new Error('You are offline. Reconnect and try again. Your photo was not sent.');
      if (!await readyForPhoto(prepareGuestDiagnosis))
        throw new Error('Could not connect. Your photo was not sent. Try again shortly.');
      if (token !== getAuthToken()) throw new Error('Your session changed. Check your account and try again.');
    }
    const res = await apiRequest<DiagnosisResult | PendingDiagnosisReview>('/crop-health/diagnose', {
      method: 'POST',
      body: JSON.stringify(input),
    }, !input.imageUrl); // Do not replay photo submissions after an authentication failure.
    if (res.success && res.data) return res.data;
    // Refresh the login, but never replay an image submission automatically.
    if (input.imageUrl && token && res.error?.code === 'UNAUTHORIZED' && !isDemoMode()) {
      if (token === getAuthToken()) {
        refreshing ??= refreshAccess(token).finally(() => { refreshing = undefined; });
        if (await refreshing) throw new Error('Your session was renewed. Select Analyze photo again.');
      }
      throw new Error('Your session expired. Sign in again or continue as a guest.');
    }
    if (res.error?.code === 'NETWORK_ERROR' && input.imageUrl)
      throw new Error('Connection lost. We could not confirm the result. Check your reviews before sending again.');
    if (['VISION_INCONCLUSIVE','VISION_REVIEW_REQUIRED'].includes(res.error?.code ?? ''))
      throw new Error('No clear answer. Try a clearer photo, allow private review or ask a farm adviser.');
    if (res.error?.code === 'VALIDATION_ERROR') throw new Error('Choose a crop and add a photo or describe the signs.');
    throw new Error(res.error?.message || 'Could not analyze this crop.');
  },

  async getMyDiagnosisReviews(): Promise<DiagnosisReview[]> {
    const res = await apiRequest<DiagnosisReview[]>('/crop-health/reviews/mine', {cache:'no-store'});
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not load reviews.');
  },

  async getDiagnosisReviewByReceipt(receipt: string): Promise<DiagnosisReview> {
    const res = await apiRequest<DiagnosisReview>('/crop-health/reviews/receipt', {method:'POST', cache:'no-store', body:JSON.stringify({receipt})}, false);
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Review receipt not found.');
  },

  async getPendingDiagnosisReviews(): Promise<DiagnosisReview[]> {
    const res = await apiRequest<DiagnosisReview[]>('/crop-health/reviews/admin', {cache:'no-store'});
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not load reviews.');
  },

  async getAdminDiagnosisReview(id: string): Promise<AdminDiagnosisReview> {
    const res = await apiRequest<AdminDiagnosisReview>(`/crop-health/reviews/admin/${encodeURIComponent(id)}`, {cache:'no-store'});
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not load review.');
  },

  async decideDiagnosisReview(id: string, decision: DiagnosisReviewDecision): Promise<DiagnosisReview> {
    const res = await apiRequest<DiagnosisReview>(`/crop-health/reviews/admin/${encodeURIComponent(id)}`, {method:'PATCH', body:JSON.stringify(decision)}, false);
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Could not save the decision.');
  },

  async getDiagnosisHistory(): Promise<DiagnosisHistoryItem[]> {
    const res = await apiRequest<DiagnosisHistoryItem[]>('/crop-health/history');
    if (res.success && res.data) return res.data;
    throw new Error('Could not load recent checks.');
  },

  async requestExpertEscalation(req: {
    diagnosisId: string;
    crop: string;
    location: string;
    contactPhone: string;
    notes?: string;
  }): Promise<{ success: boolean; message: string }> {
    const res = await apiRequest<{ success: boolean; message: string }>('/crop-health/request-expert', {
      method: 'POST',
      body: JSON.stringify(req),
    });
    return {
      success: res.success,
      message: res.message || (res.success ? 'Request submitted successfully.' : 'Failed to submit request.'),
    };
  },

  // 13. Crop Protection & Agricultural Medicines
  async getCropProtectionProducts(filter?: {
    crop?: string;
    category?: string;
    query?: string;
    registrationStatus?: string;
  }): Promise<{ products: CropProtectionProduct[]; total: number }> {
    const params = new URLSearchParams();
    if (filter?.crop && filter.crop !== 'all') params.append('crop', filter.crop);
    if (filter?.category && filter.category !== 'all') params.append('category', filter.category);
    if (filter?.query) params.append('query', filter.query);
    if (filter?.registrationStatus && filter.registrationStatus !== 'all')
      params.append('registrationStatus', filter.registrationStatus);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<CropProtectionProduct[]>(`/crop-protection/products${query}`);
    if (res.success && res.data) {
      return { products: res.data, total: res.total ?? res.data.length };
    }
    throw new Error('Could not load products.');
  },

  async getCropProtectionProduct(id: string): Promise<CropProtectionProduct | null> {
    const res = await apiRequest<CropProtectionProduct>(`/crop-protection/products/${id}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async getCropProtectionGuidance(crop: string, diseaseOrProblem?: string): Promise<CropProtectionGuidanceResult | null> {
    const params = new URLSearchParams();
    params.append('crop', crop);
    if (diseaseOrProblem) params.append('problem', diseaseOrProblem);

    const res = await apiRequest<CropProtectionGuidanceResult>(`/crop-protection/guidance?${params.toString()}`);
    if (res.success && res.data) return res.data;
    return null;
  },

  async getCropProtectionListings(filter?: {
    productId?: string;
    region?: string;
    zone?: string;
    woreda?: string;
    inStockOnly?: boolean;
    myOnly?: boolean;
  }): Promise<CropProtectionListing[]> {
    const params = new URLSearchParams();
    if (filter?.productId) params.append('productId', filter.productId);
    if (filter?.region && filter.region !== 'all') params.append('region', filter.region);
    if (filter?.zone && filter.zone !== 'all') params.append('zone', filter.zone);
    if (filter?.woreda && filter.woreda !== 'all') params.append('woreda', filter.woreda);
    if (filter?.inStockOnly) params.append('inStockOnly', 'true');
    if (filter?.myOnly) params.append('myOnly', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<CropProtectionListing[]>(`/crop-protection/listings${query}`);
    if (res.success && res.data) return res.data;
    throw new Error('Could not load seller listings.');
  },

  async createCropProtectionListing(
    input: CreateCropProtectionListingInput
  ): Promise<{ success: boolean; data?: CropProtectionListing; error?: string }> {
    const res = await apiRequest<CropProtectionListing>('/crop-protection/listings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (res.success && res.data) {
      return { success: true, data: res.data };
    }
    return { success: false, error: res.error?.message || 'Failed to create listing' };
  },

  async updateCropProtectionListing(
    id: string,
    input: UpdateCropProtectionListingInput
  ): Promise<{ success: boolean; data?: CropProtectionListing; error?: string }> {
    const res = await apiRequest<CropProtectionListing>(`/crop-protection/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    if (res.success && res.data) {
      return { success: true, data: res.data };
    }
    return { success: false, error: res.error?.message || 'Failed to update listing' };
  },

  async deleteCropProtectionListing(id: string): Promise<{ success: boolean; error?: string }> {
    const res = await apiRequest<{ success: boolean }>(`/crop-protection/listings/${id}`, {
      method: 'DELETE',
    });
    return { success: res.success, error: res.error?.message };
  },

  async sendCropProtectionInquiry(
    listingId: string,
    input: CropProtectionInquiryInput
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    const res = await apiRequest<{ id: string }>(`/crop-protection/listings/${listingId}/inquiries`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (res.success) {
      return { success: true, message: res.message || 'Inquiry transmitted.' };
    }
    return { success: false, error: res.error?.message || 'Failed to submit inquiry' };
  },

  // Farm Activities & Performance
  async getFarmActivities(farmId: string): Promise<FarmActivity[]> {
    const res = await apiRequest<FarmActivity[]>(`/farms/${farmId}/activities`);
    return res.success && res.data ? res.data : [];
  },

  async createFarmActivity(
    farmId: string,
    input: Omit<FarmActivity, 'id' | 'userId' | 'farmId' | 'createdAt' | 'updatedAt'>
  ): Promise<FarmActivity> {
    const res = await apiRequest<FarmActivity>(`/farms/${farmId}/activities`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error?.message || 'Failed to create farm activity.');
  },

  async deleteFarmActivity(farmId: string, activityId: string): Promise<boolean> {
    const res = await apiRequest(`/farms/${farmId}/activities/${activityId}`, { method: 'DELETE' });
    return res.success;
  },

  async getFarmPerformance(farmId: string): Promise<FarmPerformance | null> {
    const res = await apiRequest<FarmPerformance>(`/farms/${farmId}/performance`);
    return res.success && res.data ? res.data : null;
  },

  // Expense & Harvest Updates + Reports
  async updateExpense(id: string, updates: Partial<Expense>): Promise<Expense | null> {
    const res = await apiRequest<Expense>(`/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return res.success && res.data ? res.data : null;
  },

  async updateHarvest(id: string, updates: Partial<Harvest>): Promise<Harvest | null> {
    const res = await apiRequest<Harvest>(`/harvests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return res.success && res.data ? res.data : null;
  },

  async getFinanceReports() {
    const res = await apiRequest<{
      seasons: Array<{
        season: string;
        totalExpensesETB: number;
        totalRevenueETB: number;
        netProfitETB: number;
        expenseCount: number;
        harvestCount: number;
      }>;
      overall: FinanceSummary;
    }>('/finance/reports');
    return res.success && res.data ? res.data : null;
  },

  // Marketplace Inquiry Management
  async getMarketplaceInquiries(): Promise<MarketplaceInquiry[]> {
    const res = await apiRequest<MarketplaceInquiry[]>('/marketplace/inquiries');
    if (!res.success) throw new Error('Could not load inquiries.');
    return res.data || [];
  },

  async updateMarketplaceInquiryStatus(
    inquiryId: string,
    status: 'pending' | 'read' | 'responded'
  ): Promise<MarketplaceInquiry | null> {
    const res = await apiRequest<MarketplaceInquiry>(`/marketplace/inquiries/${inquiryId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return res.success && res.data ? res.data : null;
  },

  // Gebere Vision AI Q&A
  async askAgriculturalQuestion(input: AgriculturalQuestionInput): Promise<AgriculturalAnswerResult | null> {
    const res = await apiRequest<AgriculturalAnswerResult>('/crop-health/ask', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.success && res.data ? res.data : null;
  },

  // Notifications
  async getNotifications(): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    const res = await apiRequest<NotificationItem[]>('/notifications');
    return {
      items: res.success && res.data ? res.data : [],
      unreadCount: res.unreadCount ?? 0,
    };
  },

  async markNotificationRead(id: string): Promise<boolean> {
    const res = await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    return res.success;
  },

  async markAllNotificationsRead(): Promise<boolean> {
    const res = await apiRequest('/notifications/read-all', { method: 'PATCH' });
    return res.success;
  },

  async deleteNotification(id: string): Promise<boolean> {
    const res = await apiRequest(`/notifications/${id}`, { method: 'DELETE' });
    return res.success;
  },

  // Auth Helpers
  async forgotPassword(email: string): Promise<{ success: boolean; message?: string; error?: string }> {
    const res = await apiRequest<{ message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return {
      success: res.success,
      message: res.message || 'Reset link requested.',
      error: res.error?.message,
    };
  },
};
