import { ApiError, GoogleGenAI, type Content } from '@google/genai';
import type { AIMessage, AIProvider } from '../types';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY?.trim() || '';
const MODEL_NAME = import.meta.env.VITE_GEMMA_MODEL?.trim() || '';

function getAiClient(): GoogleGenAI {
  if (!API_KEY) {
    throw new Error('Set VITE_GEMINI_API_KEY to use Gemma through the Gemini API.');
  }
  if (!MODEL_NAME) {
    throw new Error('Set VITE_GEMMA_MODEL to the exact Gemma model ID from Google AI Studio.');
  }
  return new GoogleGenAI({ apiKey: API_KEY });
}

function getContents(messages: AIMessage[]): Content[] {
  const systemInstructions = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');
  let systemInstructionPending = Boolean(systemInstructions);

  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message): Content => {
      let text = message.content;
      if (systemInstructionPending && message.role === 'user') {
        text = `${systemInstructions}\n\n${text}`;
        systemInstructionPending = false;
      }
      return {
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      };
    });

  if (!contents.some((content) => content.role === 'user')) {
    throw new Error('Gemma chat requires a user message.');
  }
  return contents;
}

function normalizeApiError(error: unknown): Error {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return new Error(`Gemma model "${MODEL_NAME}" was not found. Check VITE_GEMMA_MODEL against the model ID in Google AI Studio.`);
    }
    if (error.status === 429) {
      return new Error('The Gemini API rate limit has been reached. Wait a moment and try again.');
    }
  }
  return error instanceof Error ? error : new Error('Gemma API request failed.');
}

export const gemmaApiProvider: AIProvider = {
  id: 'gemma',
  name: 'Gemma 4 (Gemini API, open-weight)',
  capabilities: {
    chat: true,
    streaming: true,
    vision: false,
    live: false,
  },
  async isAvailable() {
    return Boolean(API_KEY && MODEL_NAME);
  },
  async chat(messages, opts) {
    const ai = getAiClient();
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: getContents(messages),
        config: opts?.signal ? { abortSignal: opts.signal } : undefined,
      });
      return response.text || 'ERR_NO_DATA: Model failed to respond.';
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
  async chatStream(messages, onToken, opts) {
    const ai = getAiClient();
    try {
      const stream = await ai.models.generateContentStream({
        model: MODEL_NAME,
        contents: getContents(messages),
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
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
