export type AIMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export interface AIProvider {
  id: string;
  name: string;
  capabilities: {
    chat: boolean;
    streaming: boolean;
    vision: boolean;
    live: boolean;
  };
  isAvailable(): Promise<boolean>;
  chat(messages: AIMessage[], opts?: { signal?: AbortSignal }): Promise<string>;
  chatStream?(
    messages: AIMessage[],
    onToken: (token: string) => void,
    opts?: { signal?: AbortSignal }
  ): Promise<string>;
}
