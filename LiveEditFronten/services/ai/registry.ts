import type { AIProvider } from './types';

const providers = new Map<string, AIProvider>();
const STORAGE_KEY = 'liveedit.ai-provider';
let activeProviderId: string | null = null;

export function registerProvider(provider: AIProvider): void {
  providers.set(provider.id, provider);
}

export function getProvider(id: string): AIProvider {
  const provider = providers.get(id);
  if (!provider) {
    throw new Error(`AI provider "${id}" is not registered.`);
  }
  return provider;
}

export function listProviders(): AIProvider[] {
  return Array.from(providers.values());
}

export function getActiveProviderId(): string {
  if (activeProviderId && providers.has(activeProviderId)) {
    return activeProviderId;
  }

  try {
    const savedProviderId = localStorage.getItem(STORAGE_KEY);
    if (savedProviderId && providers.has(savedProviderId)) {
      activeProviderId = savedProviderId;
      return savedProviderId;
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }

  const configuredProviderId = import.meta.env.VITE_DEFAULT_AI_PROVIDER?.trim();
  if (configuredProviderId && providers.has(configuredProviderId)) {
    return configuredProviderId;
  }

  if (providers.has('gemini')) {
    return 'gemini';
  }

  throw new Error('No default AI provider is registered.');
}

export function setActiveProviderId(id: string): void {
  getProvider(id);
  activeProviderId = id;

  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Keep the selection for this page load when storage is unavailable.
  }
}
