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

## Step 2: Turn failures into feedback — done

### What we built

In `extractToolCall` (`coding-harness/src/loop.ts`), failures become `tool_result("Error: ...")` instead of crashing:

- Tool throws (e.g. `read` on a missing path) — try/catch around the tool run
- Unknown tool name — `Error: unknown tool "..."`
- Invalid JSON arguments — `Error: invalid JSON arguments: ...`

### Test 2: Recover — passed

Prompt: `Read docs/does-not-exist.md and tell me what it says.`  
Verified in `session.jsonl` (lines 6–10 from the restarted session):

| Criterion | Result |
|---|---|
| Agent still runs and shows `>` | Yes — loop continued after the failed `read` and produced a final answer |
| Answer says the file does not exist | Yes — assistant: file doesn't exist / "no such file or directory" |
| Session log shows the error as a tool result | Yes — `tool_result("Error: ENOENT: no such file or directory, open 'docs/does-not-exist.md'")` |

Turn shape: user prompt → `read` tool call → error tool result → recovery answer.

Part 2 minimum goal is complete.
