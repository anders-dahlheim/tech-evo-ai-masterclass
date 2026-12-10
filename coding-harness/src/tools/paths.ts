import path from "node:path";
import { WORKSPACE_ROOT } from "../config.ts";

/** Resolve a tool path against the workspace root (absolute paths stay absolute). */
export const resolveWorkspacePath = (filePath: string): string => {
  return path.resolve(WORKSPACE_ROOT, filePath);
};

/**
 * True when absolutePath is the workspace root or a path inside it.
 * Ready for Guardrails; not enforced on tools yet.
 */
export const isInsideWorkspace = (absolutePath: string): boolean => {
  const root = path.resolve(WORKSPACE_ROOT);
  const normalized = path.resolve(absolutePath);
  return normalized === root || normalized.startsWith(`${root}${path.sep}`);
};
