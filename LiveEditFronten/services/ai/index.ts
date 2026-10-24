import { geminiProvider } from './providers/gemini';
import { gemmaProvider } from './providers/gemma';
import { registerProvider } from './registry';

registerProvider(geminiProvider);
registerProvider(gemmaProvider);

export { getActiveProviderId, getProvider, listProviders, registerProvider, setActiveProviderId } from './registry';
export type { AIMessage, AIProvider } from './types';
