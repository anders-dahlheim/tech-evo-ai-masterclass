import { TERMINAL_RESULT_MAX } from "./config.ts";

export const errorMessage = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

export const shorten = (
  text: string,
  max = TERMINAL_RESULT_MAX,
): string => {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
};
