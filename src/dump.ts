/**
 * dump - Dump the last agent message to a .txt file in the working directory
 *
 * Registers a `/dump` command. Run it after an agent response to write
 * the most recent assistant message to `agent-last-message.txt` in cwd.
 *
 * Usage:
 *   /dump            → writes to <cwd>/agent-last-message.txt
 *   /dump reply.txt  → writes to <cwd>/reply.txt
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent"
import { writeFile } from "node:fs/promises"
import { resolve } from "node:path"

type ContentBlock = {
  type?: string
  text?: string
}

/** Extract plain text from an assistant message content array (or bare string). */
function extractText(content: unknown): string {
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return ""

  return content
    .filter((b): b is ContentBlock => !!b && typeof b === "object" && b.type === "text")
    .map((b) => b.text ?? "")
    .join("")
}

export default function (pi: ExtensionAPI) {
  pi.registerCommand("dump", {
    description: "Write the last agent message to a .txt file in the working directory",
    handler: async (args, ctx) => {
      // Wait until the agent has finished so we always capture the full message.
      await ctx.waitForIdle()

      // Find the last assistant message on the current branch.
      const branch = ctx.sessionManager.getBranch()
      const lastAssistant = [...branch]
        .reverse()
        .find(
          (entry) => entry.type === "message" && (entry as any).message?.role === "assistant",
        ) as any | undefined

      if (!lastAssistant) {
        ctx.ui.notify("No agent message found in the current session.", "warning")
        return
      }

      const text = extractText(lastAssistant.message?.content)
      if (!text.trim()) {
        ctx.ui.notify("Last agent message contains no text.", "warning")
        return
      }

      // Resolve output filename (default: agent-last-message.txt).
      const filename = args.trim() || "agent-last-message.txt"
      const outputPath = resolve(ctx.cwd, filename)

      await writeFile(outputPath, text, "utf8")
      ctx.ui.notify(`Saved to ${outputPath}`, "success")
    },
  })
}
