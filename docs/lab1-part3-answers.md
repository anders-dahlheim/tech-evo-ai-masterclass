# Lab 1 — Part 3 answers

Progress notes for [Part 3: Make it yours](lab-assignments.md#part-3-make-it-yours). Updated as we go.

Chosen features so far: **Use the OpenAI SDK**, then **Native tool calling**.

## Use the OpenAI SDK — done

### What we built

In `coding-harness/`:

- Installed the `openai` package (`npm install openai`).
- Replaced the manual `fetch` in `sendMessages` with the OpenAI client:
  - `baseURL: "https://openrouter.ai/api/v1"`
  - `apiKey: process.env["OPENROUTER_API_KEY"]`
  - `client.chat.completions.create({ model, max_tokens, messages })`
- Returned assistant text via `message.content ?? ""` (SDK types content as `string | null`).
- At this step, tools still used text + regex; that changed in Native tool calling below.

### Part 2 regression — passed

Re-ran both Part 2 prompts after the SDK change; behavior matched before:

- Trace: `Read coding-harness/README.md and tell me how to exit the agent.`
- Recover: `Read docs/does-not-exist.md and tell me what it says.`

### Wrong API key — passed

Started without a valid key and entered a prompt. The SDK raised:

```text
AuthenticationError: 401 Missing Authentication header
status: 401
```

Stack pointed at `sendMessages` → `runLoop`. The error names the cause (401 / missing auth), as required.

## Native tool calling — done

### What we built

In `coding-harness/src/loop.ts`:

- Tool schemas sent in the request `tools` field (`toolDefinitions`, JSON Schema per tool).
- `sendMessages` returns the full assistant `message`; the harness records it as the API returned it (including `tool_calls` / reasoning fields when present).
- Loop reads `message.tool_calls` and runs each call; results go back as `role: "tool"` with matching `tool_call_id`.
- Removed `extractToolCall` and the text tool-format block from the system prompt (prompt keeps role + `<cwd>` only).
- Unknown tool / invalid JSON / thrown tools still become error text in the tool result.
- Local implementations live in `toolImplementations` (`read`, `write`, `edit`, `bash`).

### Part 2 regression — passed

Verified in `session.jsonl` (native session from the system line with cwd-only prompt):

- Trace: user prompt → assistant `tool_calls` → `role:"tool"` result → Ctrl+D answer.
- Recover: missing file → `role:"tool"` with ENOENT → answer says the file does not exist; agent keeps running.

### Two-file / parallel tool calls — passed

Prompt: `Read coding-harness/README.md and docs/lab-assignments.md`

One assistant message contained **two** `tool_calls` (both `read`). The harness ran both, logged two `role:"tool"` lines with different `tool_call_id`s, then a final answer summarizing both files.
