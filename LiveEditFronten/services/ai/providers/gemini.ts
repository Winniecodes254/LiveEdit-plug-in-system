import type { AIProvider, AIMessage } from '../types';
import { getAiClient } from '../../gemini';

function getPrompt(messages: AIMessage[]): string {
  const userMessage = messages.filter((message) => message.role === 'user').at(-1);
  if (!userMessage) {
    throw new Error('Gemini chat requires a user message.');
  }
  return userMessage.content;
}

export const geminiProvider: AIProvider = {
  id: 'gemini',
  name: 'Gemini',
  capabilities: {
    chat: true,
    streaming: true,
    vision: false,
    live: true,
  },
  async isAvailable() {
    return Boolean(import.meta.env.VITE_GEMINI_API_KEY);
  },
  async chat(messages, opts) {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: getPrompt(messages),
      config: opts?.signal ? { abortSignal: opts.signal } : undefined,
    });
    return response.text || 'ERR_NO_DATA: Model failed to respond.';
  },
  async chatStream(messages, onToken, opts) {
    const ai = getAiClient();
    const stream = await ai.models.generateContentStream({
      model: 'gemini-3-flash-preview',
      contents: getPrompt(messages),
      config: opts?.signal ? { abortSignal: opts.signal } : undefined,
    });

    let responseText = '';
    for await (const chunk of stream) {
      const token = chunk.text || '';
      if (token) {
        responseText += token;
        onToken(token);
      }
    }
    return responseText || 'ERR_NO_DATA: Model failed to respond.';
  },
};
