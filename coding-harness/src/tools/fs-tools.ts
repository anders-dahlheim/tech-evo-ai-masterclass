import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { EditArgs, ReadArgs, WriteArgs } from "../types.ts";

export const readTool = async ({ path }: ReadArgs): Promise<string> => {
  return readFile(path, "utf8");
};

export const writeTool = async ({
  path,
  content,
}: WriteArgs): Promise<string> => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
  return `write: wrote ${content.length} bytes to ${path}`;
};

export const editTool = async ({
  path,
  oldText,
  newText,
}: EditArgs): Promise<string> => {
  const content = await readFile(path, "utf8");
  await writeFile(path, content.replace(oldText, newText), "utf8");
  return `edit: updated ${path}`;
};
