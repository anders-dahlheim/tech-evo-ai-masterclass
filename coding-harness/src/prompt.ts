import { access, readFile } from "node:fs/promises";
import os from "node:os";
import { join } from "node:path";
import { WORKSPACE_ROOT } from "./config.ts";

const isGitRepository = async (): Promise<boolean> => {
  try {
    await access(join(WORKSPACE_ROOT, ".git"));
    return true;
  } catch {
    return false;
  }
};

const readProjectInstructions = async (): Promise<string | null> => {
  try {
    return await readFile(join(WORKSPACE_ROOT, "AGENTS.md"), "utf8");
  } catch {
    return null;
  }
};

export const buildSystemPrompt = async (): Promise<string> => {
  const cwd = WORKSPACE_ROOT.replace(/\\/g, "/");
  const date = new Date().toISOString().slice(0, 10);
  const operatingSystem = `${os.type()} (${process.platform})`;
  const gitRepository = await isGitRepository();
  const projectInstructions = await readProjectInstructions();

  let prompt = `You are a coding assistant operating inside a coding agent harness. Help users inspect files, run commands, and modify code.

<cwd>
${cwd}
</cwd>
<date>
${date}
</date>
<os>
${operatingSystem}
</os>
<git_repository>
${gitRepository}
</git_repository>
`;

  if (projectInstructions !== null) {
    prompt += `
<project_instructions>
${projectInstructions.trimEnd()}
</project_instructions>
`;
  }

  return prompt;
};
