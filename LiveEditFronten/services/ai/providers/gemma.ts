import type { AIMessage, AIProvider } from '../types';

type OllamaTagsResponse = {
  models?: Array<{ name?: string }>;
};

type OllamaChatResponse = {
  message?: { content?: string };
  error?: string;
  done?: boolean;
};

const OLLAMA_URL = (import.meta.env.VITE_OLLAMA_URL?.trim() || 'http://localhost:11434')
  .replace(/\/+$/, '');
const MODEL_NAME = import.meta.env.VITE_OLLAMA_MODEL?.trim() || '';

function getModelNotFoundError(): Error {
  return new Error(
    `The configured Ollama model "${MODEL_NAME}" is not available. Pull it with "ollama pull ${MODEL_NAME}" and confirm VITE_OLLAMA_MODEL is set correctly.`
  );
}

function getConnectionError(): Error {
  return new Error(
    `Could not reach Ollama at ${OLLAMA_URL}. Make sure Ollama is running. If it is, allow this frontend origin with the OLLAMA_ORIGINS environment variable; the browser request may be blocked by CORS.`
  );
}

function isModelNotFoundMessage(message: string): boolean {
  return /model.+not found|pull.+model/i.test(message);
}

function toOllamaError(message: string): Error {
  return isModelNotFoundMessage(message) ? getModelNotFoundError() : new Error(message);
}

async function fetchOllama(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${OLLAMA_URL}${path}`, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    if (error instanceof TypeError) {
      throw getConnectionError();
    }
    throw error;
  }
}

function getMessages(messages: AIMessage[]): AIMessage[] {
  if (!messages.length) {
    throw new Error('Gemma chat requires at least one message.');
  }
  return messages;
}

async function readError(response: Response): Promise<Error> {
  const body = await response.text();
  if (response.status === 404 || isModelNotFoundMessage(body)) {
    return getModelNotFoundError();
  }
  return new Error(`Ollama request failed (${response.status}): ${body || response.statusText}`);
}

export const gemmaProvider: AIProvider = {
  id: 'gemma-ollama',
  name: 'Gemma 4 (local, Ollama)',
  capabilities: {
    chat: true,
    streaming: true,
    vision: false,
    live: false,
  },
  async isAvailable() {
    if (!MODEL_NAME) {
      return false;
    }

    try {
      const response = await fetchOllama('/api/tags');
      if (!response.ok) {
        return false;
      }
      const data = await response.json() as OllamaTagsResponse;
      return Boolean(data.models?.some((model) => model.name === MODEL_NAME));
    } catch {
      return false;
    }
  },
  async chat(messages, opts) {
    if (!MODEL_NAME) {
      throw new Error('Set VITE_OLLAMA_MODEL to the Ollama model name you have pulled.');
    }

    const response = await fetchOllama('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: getMessages(messages),
        stream: false,
      }),
      signal: opts?.signal,
    });
    if (!response.ok) {
      throw await readError(response);
    }

    const data = await response.json() as OllamaChatResponse;
    if (data.error) {
      throw toOllamaError(data.error);
    }
    if (typeof data.message?.content !== 'string' || !data.message.content) {
      throw new Error('Ollama returned an empty response.');
    }
    return data.message.content;
  },
  async chatStream(messages, onToken, opts) {
    if (!MODEL_NAME) {
      throw new Error('Set VITE_OLLAMA_MODEL to the Ollama model name you have pulled.');
    }

    const response = await fetchOllama('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: getMessages(messages),
        stream: true,
      }),
      signal: opts?.signal,
    });
    if (!response.ok) {
      throw await readError(response);
    }
    if (!response.body) {
      throw new Error('Ollama did not provide a response stream.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    let fullResponse = '';

    const processLine = (line: string) => {
      if (!line.trim()) {
        return;
      }
      const data = JSON.parse(line) as OllamaChatResponse;
      if (data.error) {
        throw toOllamaError(data.error);
      }
      const token = data.message?.content || '';
      if (token) {
        fullResponse += token;
        onToken(token);
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split('\n');
      pending = lines.pop() || '';
      lines.forEach(processLine);
      if (done) {
        break;
      }
    }
    processLine(pending);

    if (!fullResponse) {
      throw new Error('Ollama returned an empty response.');
    }
    return fullResponse;
  },
};
