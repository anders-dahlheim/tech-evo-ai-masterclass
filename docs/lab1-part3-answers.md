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
- Still return assistant text via `message.content ?? ""` (SDK types content as `string | null`).
- Tools, regex parsing (`extractToolCall`), session log, and error-as-tool-result are unchanged.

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

## Native tool calling — not started

Next: send tool definitions in the request `tools` field, read `message.tool_calls`, return results with `role: "tool"` and `tool_call_id`, remove `extractToolCall` and the text format instructions from the system prompt. Then re-pass Part 2 tests and try reading two files in one turn.
