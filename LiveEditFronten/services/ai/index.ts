import { geminiProvider } from './providers/gemini';
import { registerProvider } from './registry';

registerProvider(geminiProvider);

export { getActiveProviderId, getProvider, listProviders, registerProvider, setActiveProviderId } from './registry';
export type { AIMessage, AIProvider } from './types';
