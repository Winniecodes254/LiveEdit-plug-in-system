import { geminiProvider } from './providers/gemini';
import { gemmaApiProvider } from './providers/gemmaApi';
import { gemmaProvider } from './providers/gemma';
import { registerProvider } from './registry';

registerProvider(geminiProvider);
registerProvider(gemmaApiProvider);
registerProvider(gemmaProvider);

export { getActiveProviderId, getProvider, listProviders, registerProvider, setActiveProviderId } from './registry';
export type { AIMessage, AIProvider } from './types';
