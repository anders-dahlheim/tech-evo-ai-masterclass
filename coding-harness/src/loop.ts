import { sendMessages } from "./llm.ts";
import { buildSystemPrompt } from "./prompt.ts";
import { createSession } from "./session.ts";
import { runTool } from "./tools/index.ts";
import { shorten } from "./util.ts";

const session = createSession();

const runLoop = async (prompt: string): Promise<void> => {
  await session.record({ role: "user", content: prompt });
  while (true) {
    const message = await sendMessages(session.messages);
    await session.record(message);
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
      await session.record({
        role: "tool",
        tool_call_id: call.id,
        content: output,
      });
      console.log(shorten(output));
    }
  }
};

await session.record({ role: "system", content: await buildSystemPrompt() });

process.stdin.setEncoding("utf8");
process.stdout.write("> ");
for await (const chunk of process.stdin as AsyncIterable<string>) {
  const prompt = chunk.trim();
  if (prompt) await runLoop(prompt);
  process.stdout.write("> ");
}
console.error(JSON.stringify(session.messages));
