import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

export type ToolName = "read" | "write" | "edit" | "bash";

export interface ReadArgs {
  path: string;
}

export interface WriteArgs {
  path: string;
  content: string;
}

export interface EditArgs {
  path: string;
  oldText: string;
  newText: string;
}

export interface BashArgs {
  command: string;
  timeout?: number;
}

export type ToolHandler<T> = (input: T) => Promise<string>;

export interface AssembledToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface Session {
  readonly messages: ChatCompletionMessageParam[];
  record: (message: ChatCompletionMessageParam) => Promise<void>;
}
