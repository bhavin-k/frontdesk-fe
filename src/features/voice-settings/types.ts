export type Provider = "sarvam" | "openai" | "cartesia";
export type Language = "en-IN" | "hi-IN";
export type ProviderStatus = "included" | "connected" | "rejected" | "needs_key" | "coming_soon";

export type Voice = {
  id: string;
  name: string;
  model: string;
  gender: "female" | "male" | null;
  style: string | null;
  languages: Language[];
  recommended: boolean;
};

export type ProviderState = { provider: Provider; status: ProviderStatus; last_four: string | null };

export type VoiceState = {
  provider: Provider;
  voice: string;
  voice_name: string;
  languages: Language[];
  providers: ProviderState[];
  can_store_keys: boolean;
  listening_model: string;
  thinking_model: string;
  /** Models Frontdesk offers, the recommended one first. */
  listening_models: string[];
  thinking_models: string[];
};

export const providerNames: Record<Provider, string> = {
  sarvam: "Sarvam",
  openai: "OpenAI",
  cartesia: "Cartesia",
};

export const english: Language[] = ["en-IN"];
export const englishHindi: Language[] = ["en-IN", "hi-IN"];
export const speaksHindi = (languages: Language[]) => languages.includes("hi-IN");
