# Lab 1 — Part 2 answers

Progress notes for [Part 2: The minimum](lab-assignments.md#part-2-the-minimum). Updated as we go.

## Step 1: Record the session — done

### What we built

In `coding-harness/src/loop.ts`:

- Session log file: `session.jsonl` in the repo root (JSONL: one JSON message per line).
- Each message is appended when it happens via `record` → `appendLog` (system at startup; user prompts, assistant replies, and tool results in `runLoop`).
- Tool results are printed in the terminal with `shorten` (max 200 chars); the full text stays in the log.

### Test 1: Trace — passed

Prompt: `Read coding-harness/README.md and tell me how to exit the agent.`  
Checked `session.jsonl` without exiting. All five required lines were present:

| Line | role | What it is |
|---|---|---|
| 1 | `system` | System prompt |
| 2 | `user` | The prompt above |
| 3 | `assistant` | Tool call: `tool: read({"path": "coding-harness/README.md"})` |
| 4 | `user` | Tool result with README contents |
| 5 | `assistant` | Final answer (exit with Ctrl+D) |

## Step 2: Turn failures into feedback — not started

Still need to catch tool failures and send the error text back to the model as the tool result. Cover:

- Tool throws (e.g. `read` on a missing path)
- Unknown tool name
- Arguments that are not valid JSON

### Test 2: Recover — pending

Prompt: `Read docs/does-not-exist.md and tell me what it says.`

Pass when:

- [ ] Agent still runs and shows `>`
- [ ] Answer says the file does not exist
- [ ] Session log shows the error as a tool result
