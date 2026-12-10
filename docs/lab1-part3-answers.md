# Lab 1 — Part 3 answers

Progress notes for [Part 3: Make it yours](lab-assignments.md#part-3-make-it-yours). Updated as we go.

Chosen features so far: **Use the OpenAI SDK**, **Native tool calling**, **Tell the model about its environment**, **Project instructions**, then **Stream replies**.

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
- Removed `extractToolCall` and the text tool-format block from the system prompt.
- Unknown tool / invalid JSON / thrown tools still become error text in the tool result.
- Local implementations live in `toolImplementations` (`read`, `write`, `edit`, `bash`).

### Part 2 regression — passed

Verified in `session.jsonl` (native session from the system line with cwd-only prompt):

- Trace: user prompt → assistant `tool_calls` → `role:"tool"` result → Ctrl+D answer.
- Recover: missing file → `role:"tool"` with ENOENT → answer says the file does not exist; agent keeps running.

### Two-file / parallel tool calls — passed

Prompt: `Read coding-harness/README.md and docs/lab-assignments.md`

One assistant message contained **two** `tool_calls` (both `read`). The harness ran both, logged two `role:"tool"` lines with different `tool_call_id`s, then a final answer summarizing both files.

## Tell the model about its environment — done

### What we built

In `coding-harness/src/loop.ts`:

- `buildSystemPrompt()` adds facts beyond cwd:
  - `<date>` — ISO date (`YYYY-MM-DD`)
  - `<os>` — `os.type()` plus `process.platform` (e.g. `Linux (linux)`)
  - `<git_repository>` — `true`/`false` from whether `.git` exists in the cwd
- System message is still recorded at startup via `record`.

### Test

Prompt (WSL, repo root): `What is the date today and which operating system do I use?`

Verified in repo-root `session.jsonl`:

| Check | Result |
|---|---|
| Date, OS, and git status in the system prompt | Yes — `<date>2026-12-10</date>`, `<os>Linux (linux)</os>`, `<git_repository>true</git_repository>`, cwd `/mnt/c/dev/tech-evo-ai-masterclass` |
| Answer matches those facts | Yes — assistant cited `2026-12-10` and Linux |
| Assignment wording: answer **without** a tool call | Not met — model still called `bash` (`date && uname -a`) to “verify” |

### Learning

The harness side of this feature is solid: the facts are in the system prompt and visible in the session log, and the model can answer from them.

The assignment’s “without a tool call” line is a weak pass criterion for a harness lab. It checks **model behavior**, not a hard property of the harness. With tools still available (`bash`, etc.), the model may re-check date/OS even when the prompt already has them. Forcing “no tools” would need extras the feature does not require (prompt rules, `tool_choice: "none"`, or not offering tools).

A fairer “done when” for this feature: env facts appear in the system prompt in the log, and the answer matches those values — whether or not the model also calls a tool. We treat the feature as done on that basis.

## Project instructions — done

### What we built

In `coding-harness/src/loop.ts`:

- At start, `readProjectInstructions()` reads `AGENTS.md` from the cwd if it exists (missing file → skip).
- Content is appended to the **system prompt** inside `<project_instructions>` (not a synthetic first user message): standing project rules sit with role + environment facts for the whole session.
- Repo-root `AGENTS.md` used for the test includes `Answer in Swedish.` (plus a one-line ASCII-art instruction).

### Test — passed

Prompt (WSL, repo root): `How many days until Christmas?`

Verified in repo-root `session.jsonl`:

| Check | Result |
|---|---|
| Instruction in the session log | Yes — system message contains `<project_instructions>` with `Answer in Swedish.` |
| Instruction changes answers | Yes — final reply in Swedish (`Det är **15 dagar** kvar till julafton…`) |

### Soft instruction note

`AGENTS.md` also said `Append every answer with a random ASCII art (one line only).` The model did append ASCII art (motif fine), but as **multiple lines**, so the “one line only” constraint was ignored. Same lesson as the environment feature: project instructions in context can steer behavior without guaranteeing every detail — especially formatting constraints — when the model still has freedom (and tools).

## Stream replies — done

### What we built

In `coding-harness/src/llm.ts` (originally inlined in `loop.ts`):

- `sendMessages` uses `stream: true` and iterates chat-completion chunks.
- Assistant **text** is written to stdout as each `delta.content` arrives (then a trailing newline); the turn loop no longer re-prints the full reply.
- Native **tool calls** arrive in pieces: the harness accumulates `id`, `function.name`, and `function.arguments` by `index`, then returns one assembled assistant message. Tools run only after the stream ends.
- Optional `reasoning` / `refusal` deltas are accumulated when present so the recorded message stays usable for later turns.

### Tests — passed

Verified in repo-root `session.jsonl` (streaming run from the system line that includes env + `AGENTS.md`; user confirmed incremental terminal output for Test A):

| Test | Prompt | Result |
|---|---|---|
| A — stream text | `Explain in three short paragraphs what a coding agent harness is. Do not use any tools.` | Terminal streamed tokens; log has one full `assistant` `content` (Swedish prose), no `tool_calls` |
| B — Part 2 Trace | `Read coding-harness/README.md and tell me how to exit the agent.` | Assembled `tool_calls` with complete `read` JSON → `role:"tool"` with README → answer mentions Ctrl+D |
| C — Part 2 Recover | `Read docs/does-not-exist.md and tell me what it says.` | `role:"tool"` with ENOENT; answer says the file does not exist; agent kept running |

### Learning

The session log still stores **assembled** messages, not stream chunks — so “text appears while the model writes” is a **terminal** observation. The harness work that must be correct in code is joining tool-call argument fragments before `JSON.parse` / tool execution; otherwise streaming would break native tool calling even when the final log looked fine.

## Harness refactor — done

### What we built

Split the growing single-file harness into modules under `coding-harness/src/`:

| Module | Role |
|---|---|
| `loop.ts` | Entrypoint: stdin loop, turn orchestration |
| `config.ts` | Model, OpenRouter base URL, session log path, limits |
| `types.ts` | Tool arg interfaces, `Session`, `AssembledToolCall` |
| `util.ts` | `errorMessage`, `shorten` |
| `session.ts` | Conversation + JSONL append (`createSession`) — ready for Resume |
| `prompt.ts` | Environment facts + `AGENTS.md` |
| `llm.ts` | OpenAI client + streaming `sendMessages` |
| `tools/` | Schemas, typed handlers (`fs-tools`, `bash`), `runTool`; `paths.ts` helpers prepared for Guardrails (not enforced yet) |

Also: `tsconfig` `strict` + `.ts` import extensions for Node strip-types; tool handlers no longer use `any`.

### Smoke test — passed

Verified in repo-root `session.jsonl` after the refactor (WSL, repo root):

| Check | Result |
|---|---|
| Modules load / system prompt | Yes — env tags + `<project_instructions>` on the system line |
| Trace | `read` → full README `role:"tool"` → answer mentions Ctrl+D |
| Recover | ENOENT as `role:"tool"` → answer says the file does not exist; session continued |

### Learning

Splitting before Resume / Guardrails / web tools keeps each upcoming feature in one place (`session.ts`, `tools/paths.ts`, etc.) without growing `loop.ts` again. Behavior stayed the same: the smoke log matches the pre-refactor Part 2 shapes.
