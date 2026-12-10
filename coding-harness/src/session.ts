import { appendFile } from "node:fs/promises";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { SESSION_LOG } from "./config.ts";
import type { Session } from "./types.ts";

export const createSession = (logPath = SESSION_LOG): Session => {
  const messages: ChatCompletionMessageParam[] = [];

  const appendLog = async (
    message: ChatCompletionMessageParam,
  ): Promise<void> => {
    await appendFile(logPath, `${JSON.stringify(message)}\n`);
  };

  const record = async (
    message: ChatCompletionMessageParam,
  ): Promise<void> => {
    messages.push(message);
    await appendLog(message);
  };

  return {
    get messages() {
      return messages;
    },
    record,
  };
};
