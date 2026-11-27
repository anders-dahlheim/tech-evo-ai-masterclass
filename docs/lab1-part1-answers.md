# Lab 1 — Part 1 answers

Based on `conversation.json` after the prompt:
`Read coding-harness/README.md and tell me how to exit the agent.`

## 3. What printed vs what did not (from the turn)

Printed in the terminal: the assistant lines (tool call text, then the final answer).

Not printed during the turn: the system prompt, your prompt echoed as structured JSON, and the full tool result body (only visible later in `conversation.json`).

## 5. Messages in `conversation.json`

| # | role | What it is |
|---|---|---|
| 1 | `system` | System prompt (tools, format, cwd) |
| 2 | `user` | Your prompt |
| 3 | `assistant` | Tool call: `tool: read({"path": "coding-harness/README.md"})` |
| 4 | `user` | Tool result: `tool_result("...")` with the README text |
| 5 | `assistant` | Final answer: exit with Ctrl+D |

## 6. How many requests, and what the second had that the first did not

The harness sent **2 requests** to the model for this one prompt.

`conversation.json` is the *final* message list, not a log of each HTTP call. Each call to `sendMessages` sends the whole `conversation` array as it exists at that moment (`runLoop` in `loop.ts`).

**Request 1** sent:

1. system  
2. user (your prompt)  

The model replied with the tool call (message 3). The harness ran `read`, then appended the tool result (message 4).

**Request 2** sent:

1. system  
2. user (your prompt)  
3. assistant (the tool call)  
4. user (the tool result)  

The model replied with the final answer (message 5).

**What request 2 contained that request 1 did not:** the assistant tool-call message and the user `tool_result(...)` message (the README contents).

```text
Request 1:  [system, user-prompt]
Request 2:  [system, user-prompt, assistant-tool-call, user-tool-result]
```

## 7. What happens (missing file)

Prompt: `Read docs/does-not-exist.md and tell me what it says.` (starter run without `2> conversation.json`).

The model replies with a tool call:

```text
tool: read({"path": "docs/does-not-exist.md"})
```

The harness runs `read`, which throws because the file does not exist:

```text
Error: ENOENT: no such file or directory, open 'docs/does-not-exist.md'
```

That error is uncaught (`loop.ts` around the tool execution in `runLoop`). The process crashes with an unhandled rejection. The model never gets an error message back and never produces a final answer.

## 8. Where the conversation is now

**Gone.** It only lived in memory in the `conversation` array. There was no `2> conversation.json` redirect, and even with one, the dump (`console.error` at exit) never runs because the process dies on the throw instead of exiting cleanly. The turn stops at the failed tool call; nothing durable remains.
