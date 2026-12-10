import { exec } from "node:child_process";
import {
  access,
  appendFile,
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import { dirname, join } from "node:path";
import OpenAI from "openai";
import type {
  ChatCompletionMessage,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";

const SESSION_LOG = "session.jsonl";
const TERMINAL_RESULT_MAX = 200;

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env["OPENROUTER_API_KEY"],
});

const conversation: ChatCompletionMessageParam[] = [];

const appendLog = async (
  message: ChatCompletionMessageParam,
): Promise<void> => {
  await appendFile(SESSION_LOG, `${JSON.stringify(message)}\n`);
};

const record = async (message: ChatCompletionMessageParam): Promise<void> => {
  conversation.push(message);
  await appendLog(message);
};

const shorten = (text: string, max = TERMINAL_RESULT_MAX): string => {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
};

const errorMessage = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

const toolImplementations: Record<string, (input: any) => Promise<string>> = {
  read: ({ path }) => readFile(path, "utf8"),
  write: async ({ path, content }) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, "utf8");
    return `write: wrote ${content.length} bytes to ${path}`;
  },
  edit: async ({ path, oldText, newText }) => {
    const content = await readFile(path, "utf8");
    await writeFile(path, content.replace(oldText, newText), "utf8");
    return `edit: updated ${path}`;
  },
  bash: ({ command }) =>
    new Promise((resolve) => {
      exec(command, (_error, stdout, stderr) => {
        resolve(`${stdout}${stderr}`.trim() || "(no output)");
      });
    }),
};

const toolDefinitions: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "read",
      description: "Read a file's contents.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path to the file to read" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write",
      description: "Create or overwrite a file.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path to the file to write" },
          content: { type: "string", description: "Content to write" },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "edit",
      description:
        "Replace exact text in a file. oldText must appear exactly once.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path to the file to edit" },
          oldText: { type: "string", description: "Exact text to find" },
          newText: { type: "string", description: "Replacement text" },
        },
        required: ["path", "oldText", "newText"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bash",
      description: "Run a shell command.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "Shell command to run" },
          timeout: {
            type: "number",
            description: "Optional timeout in milliseconds",
          },
        },
        required: ["command"],
      },
    },
  },
];

type AssembledToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

const sendMessages = async (): Promise<ChatCompletionMessage> => {
  const stream = await client.chat.completions.create({
    model: "deepseek/deepseek-v4-flash",
    max_tokens: 4000,
    messages: conversation,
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

const runTool = async (name: string, argsText: string): Promise<string> => {
  const tool = toolImplementations[name];
  if (!tool) return `Error: unknown tool "${name}"`;
  let input: unknown;
  try {
    input = JSON.parse(argsText);
  } catch (error) {
    return `Error: invalid JSON arguments: ${errorMessage(error)}`;
  }
  try {
    return await tool(input);
  } catch (error) {
    return `Error: ${errorMessage(error)}`;
  }
};

const isGitRepository = async (): Promise<boolean> => {
  try {
    await access(join(process.cwd(), ".git"));
    return true;
  } catch {
    return false;
  }
};

const readProjectInstructions = async (): Promise<string | null> => {
  try {
    return await readFile(join(process.cwd(), "AGENTS.md"), "utf8");
  } catch {
    return null;
  }
};

const buildSystemPrompt = async (): Promise<string> => {
  const cwd = process.cwd().replace(/\\/g, "/");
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

const runLoop = async (prompt: string): Promise<void> => {
  await record({ role: "user", content: prompt });
  while (true) {
    const message = await sendMessages();
    await record(message);
    if (message.tool_calls?.length) {
      for (const call of message.tool_calls) {
        if (call.type !== "function") continue;
        console.log(
          `tool_call: ${call.function.name}(${call.function.arguments})`,
        );
      }
    }

    if (!message.tool_calls?.length) break;

    for (const call of message.tool_calls) {
      if (call.type !== "function") continue;
      const output = await runTool(call.function.name, call.function.arguments);
      await record({
        role: "tool",
        tool_call_id: call.id,
        content: output,
      });
      console.log(shorten(output));
    }
  }
};

await record({ role: "system", content: await buildSystemPrompt() });

process.stdin.setEncoding("utf8");
process.stdout.write("> ");
for await (const chunk of process.stdin as AsyncIterable<string>) {
  const prompt = chunk.trim();
  if (prompt) await runLoop(prompt);
  process.stdout.write("> ");
}
console.error(JSON.stringify(conversation));
