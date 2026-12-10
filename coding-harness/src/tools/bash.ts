import { exec } from "node:child_process";
import type { BashArgs } from "../types.ts";

export const bashTool = async ({ command }: BashArgs): Promise<string> => {
  return new Promise((resolve) => {
    exec(command, (_error, stdout, stderr) => {
      resolve(`${stdout}${stderr}`.trim() || "(no output)");
    });
  });
};
