import OpenAI from "openai";
import type {
  ChatCompletionMessage,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import {
  MAX_TOKENS,
  MODEL,
  OPENROUTER_BASE_URL,
} from "./config.ts";
import { toolDefinitions } from "./tools/index.ts";
import type { AssembledToolCall } from "./types.ts";

const client = new OpenAI({
  baseURL: OPENROUTER_BASE_URL,
  apiKey: process.env["OPENROUTER_API_KEY"],
});

export const sendMessages = async (
  messages: ChatCompletionMessageParam[],
): Promise<ChatCompletionMessage> => {
  const stream = await client.chat.completions.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    messages,
    tools: toolDefinitions,
    stream: true,
  });

  let content = "";
  let refusal: string | null = null;
  let reasoning = "";
  const toolCalls: Record<number, AssembledToolCall> = {};

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    if (delta.content) {
      process.stdout.write(delta.content);
      content += delta.content;
    }

    if (delta.refusal) {
      refusal = (refusal ?? "") + delta.refusal;
    }

    const deltaReasoning = (delta as { reasoning?: string }).reasoning;
    if (deltaReasoning) reasoning += deltaReasoning;

    if (!delta.tool_calls) continue;

    for (const part of delta.tool_calls) {
      const index = part.index;
      if (!toolCalls[index]) {
        toolCalls[index] = {
          id: "",
          type: "function",
          function: { name: "", arguments: "" },
        };
      }
      const assembled = toolCalls[index]!;
      if (part.id) assembled.id = part.id;
      if (part.function?.name) assembled.function.name += part.function.name;
      if (part.function?.arguments) {
        assembled.function.arguments += part.function.arguments;
      }
    }
  }

  if (content) process.stdout.write("\n");

  const tool_calls = Object.keys(toolCalls)
    .map(Number)
    .sort((a, b) => a - b)
    .map((index) => toolCalls[index]!);

  return {
    role: "assistant",
    content: content || null,
    refusal,
    ...(reasoning ? { reasoning } : {}),
    ...(tool_calls.length > 0 ? { tool_calls } : {}),
  } as ChatCompletionMessage;
};
