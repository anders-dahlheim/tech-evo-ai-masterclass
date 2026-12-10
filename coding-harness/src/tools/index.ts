import type { ChatCompletionTool } from "openai/resources/chat/completions";
import type {
  BashArgs,
  EditArgs,
  ReadArgs,
  ToolName,
  WriteArgs,
} from "../types.ts";
import { errorMessage } from "../util.ts";
import { bashTool } from "./bash.ts";
import { editTool, readTool, writeTool } from "./fs-tools.ts";

export const toolDefinitions: ChatCompletionTool[] = [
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

const isToolName = (name: string): name is ToolName => {
  return name === "read" || name === "write" || name === "edit" || name === "bash";
};

export const runTool = async (
  name: string,
  argsText: string,
): Promise<string> => {
  if (!isToolName(name)) return `Error: unknown tool "${name}"`;

  let input: unknown;
  try {
    input = JSON.parse(argsText);
  } catch (error) {
    return `Error: invalid JSON arguments: ${errorMessage(error)}`;
  }

  try {
    switch (name) {
      case "read":
        return await readTool(input as ReadArgs);
      case "write":
        return await writeTool(input as WriteArgs);
      case "edit":
        return await editTool(input as EditArgs);
      case "bash":
        return await bashTool(input as BashArgs);
    }
  } catch (error) {
    return `Error: ${errorMessage(error)}`;
  }
};
