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
    const general = Boolean(process.env.GEMINI_API_KEY?.trim());
    const maize = Boolean(process.env.MAIZE_MODEL_PATH?.trim());
    return {
      status: general || maize ? 'configured' : 'service_interface_ready',
      botIntegrationActive: false,
      channels: { telegram:'unverified', whatsapp:'unverified' },
      webDiagnosisStatus: general ? 'configured' : maize ? 'maize_only' : 'not_configured',
      notice: 'Preliminary checks only. Ask a local farm adviser to confirm any suspected problem.',
      supportedCrops: general ? ['Coffee','Teff','Wheat','Barley','Maize'] : maize ? ['Maize'] : [],
    };
  }
}

export const cropHealthService = new CropHealthService();
