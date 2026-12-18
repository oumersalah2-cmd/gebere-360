export interface CropDiagnosisRequest {
  crop: string;
  imageUrl?: string;
  farmerTelegramId?: string;
  region?: string;
  language?: string;
}

export interface CropDiagnosisResult {
  diseaseName: string;
  scientificName: string;
  confidence: number;
  symptoms: string[];
  managementAdvice: string[];
  isApprovedPractice: boolean;
}

export interface ICropDiagnosisProvider {
  readonly providerName: string;
  isAvailable(): Promise<boolean>;
  diagnose(req: CropDiagnosisRequest): Promise<CropDiagnosisResult>;
}

/**
 * Service implementation for future crop health diagnosis integrations.
 * Decouples AI models from controller logic.
 */
export class CropHealthService {
  private provider: ICropDiagnosisProvider | null = null;

  public registerProvider(provider: ICropDiagnosisProvider) {
    this.provider = provider;
  }

  public async getStatus() {
    const isProviderReady = Boolean(process.env.GEMINI_API_KEY?.trim());
    return {
      status: isProviderReady ? 'active' : 'service_interface_ready',
      botIntegrationActive: true,
      botUsername: 'gebere_vision_bot',
      botUrl: 'https://t.me/gebere_vision_bot',
      webDiagnosisStatus: isProviderReady ? 'configured' : 'not_configured',
      notice: isProviderReady
        ? 'Photo analysis is configured. Confirm field symptoms with an agronomist.'
        : 'Photo analysis is unavailable. Symptom reference checks are available.',
      supportedCrops: ['Coffee (Arabica)', 'Wheat (Durum & Bread)', 'Teff (Magna & Red)', 'Maize', 'Sorghum'],
    };
  }
}

export const cropHealthService = new CropHealthService();
