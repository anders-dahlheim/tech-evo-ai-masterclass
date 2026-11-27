# Native tool calling

Native tool calling (function calling) is an API feature where tools are declared in a structured `tools` field, the model returns structured `tool_calls`, and the harness returns results with a matching `tool_call_id`. It replaces inventing a text format in the system prompt and scraping it with a regex.

## Starter vs native

| | Starter | Native |
|---|---|---|
| Tool descriptions | In the system prompt (`<tools>...`) | In the request `tools` array (JSON Schema) |
| Model asks for a tool | Text line: `tool: read({...})` | `message.tool_calls[]` |
| Harness detects the call | Regex in `extractToolCall` | Read `tool_calls` from the response |
| Result goes back | User message: `tool_result(...)` | `{ "role": "tool", "tool_call_id": "...", "content": "..." }` |

## OpenAI SDK vs `sendMessages`

`sendMessages` today builds a `fetch` to OpenRouter, sends `messages`, and returns only `choices[0].message.content`.

The OpenAI SDK replaces that manual HTTP and JSON handling. Point it at OpenRouter with `baseURL: "https://openrouter.ai/api/v1"`. It adds typed `tools` on the request and typed `tool_calls` on the response, so the harness no longer has to parse tool intent out of a string.

## Where tool descriptions go

In the starter they live in `systemPrompt`. With native calling they move to the top-level `tools` array. The system prompt keeps role and behavior; it does not need the `tool: NAME({...})` wire format.

## Ask, result, and tool-call ID

1. The model replies with `tool_calls`: each entry has `id`, `function.name`, and `function.arguments` (JSON string).
2. The harness runs the matching local function (`read`, `write`, `edit`, `bash`).
3. The harness appends a message with `role: "tool"`, `tool_call_id` equal to that `id`, and `content` set to the tool output, then calls the API again.

The ID ties each result to one call so parallel tool calls stay unambiguous.

## What to delete vs what stays in the harness

**Delete or shrink:** `extractToolCall` and the regex; the tool-format instructions in `systemPrompt`; treating tool results as fake `user` messages.

**Keep:** the `tools` map that actually runs file and shell operations; the loop that calls the model, runs tools when asked, sends results back, and stops when there are no tool calls.

## What native allows that text does not

- Structured calls the API already understands (no fragile one-line format)
- Multiple / parallel tool calls in one turn
- Schema-guided arguments (`parameters`, optional `strict`)
- `tool_choice` to force, forbid, or auto-select tools
- A clear signal such as `finish_reason: "tool_calls"`

## Artifact: one tool call in both formats

Same scenario: the user asks to read `coding-harness/README.md`.

### Text format (starter)

**Request**

```json
{
  "model": "deepseek/deepseek-v4-flash",
  "max_tokens": 4000,
  "messages": [
    {
      "role": "system",
      "content": "You are a coding assistant...\nWhen you want to use a tool, reply with exactly one line in the format:\ntool: NAME({\"arg\": \"value\"})\n..."
    },
    {
      "role": "user",
      "content": "Read coding-harness/README.md"
    }
  ]
}
```

**Response**

```json
{
  "choices": [
    {
      "message": {
        "role": "assistant",
        "content": "tool: read({\"path\": \"coding-harness/README.md\"})"
      }
    }
  ]
}
```

**Result sent back**

```json
{
  "role": "user",
  "content": "tool_result(\"# Coding harness\\n...\")"
}
```

### Native format

**Request**

```json
{
  "model": "deepseek/deepseek-v4-flash",
  "max_tokens": 4000,
  "messages": [
    {
      "role": "system",
      "content": "You are a coding assistant. Help users inspect files, run commands, and modify code."
    },
    {
      "role": "user",
      "content": "Read coding-harness/README.md"
    }
  ],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "read",
        "description": "Read a file's contents.",
        "parameters": {
          "type": "object",
          "properties": {
            "path": { "type": "string" }
          },
          "required": ["path"]
        }
      }
    }
  ]
}
```

**Response**

```json
{
  "choices": [
    {
      "finish_reason": "tool_calls",
      "message": {
        "role": "assistant",
        "content": null,
        "tool_calls": [
          {
            "id": "call_abc123",
            "type": "function",
            "function": {
              "name": "read",
              "arguments": "{\"path\": \"coding-harness/README.md\"}"
            }
          }
        ]
      }
    }
  ]
}
```

**Result sent back**

```json
{
  "role": "tool",
  "tool_call_id": "call_abc123",
  "content": "# Coding harness\n..."
}
```
