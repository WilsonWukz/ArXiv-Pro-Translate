export enum TranslationStatus {
  IDLE = 'IDLE',
  TRANSLATING = 'TRANSLATING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface TranslationState {
  sourceText: string;
  translatedText: string;
  status: TranslationStatus;
  errorMessage?: string;
}

export interface ModelConfig {
  temperature: number;
  topP: number;
}