"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolResult, type ToolPart } from "./tool-result";

const transport = new DefaultChatTransport({ api: "/api/ask" });

export function AskPanel() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, stop, error } = useChat({ id: "clinic-ask", transport });
  const busy = status === "submitted" || status === "streaming";

  return (
    <section className="rounded-xl border bg-card p-6">
      <h2 id="ask-heading" className="font-medium">
        Ask the assistant
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Questions about clinic analytics. Synthetic data only, no medical advice.
      </p>

      <ol aria-labelledby="ask-heading" aria-live="polite" className="mt-4 space-y-3 text-sm">
        {messages.map((message) => (
          <li
            key={message.id}
            className={
              message.role === "user"
                ? "ml-auto max-w-[85%] rounded-lg bg-primary px-3 py-2 text-primary-foreground"
                : "mr-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-muted px-3 py-2"
            }
          >
            {message.parts.map((part, i) =>
              part.type === "text" ? (
                <span key={`${message.id}-${i}`}>{part.text}</span>
              ) : part.type.startsWith("tool-") ? (
                <ToolResult
                  key={`${message.id}-${i}`}
                  part={part as ToolPart}
                  sendMessage={(m) => void sendMessage(m)}
                  busy={busy}
                />
              ) : null
            )}
          </li>
        ))}
        {status === "submitted" && (
          <li className="mr-auto text-muted-foreground">Thinking...</li>
        )}
      </ol>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Something went wrong. Please try again.
        </p>
      )}

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const text = input.trim();
          if (!text || busy) return;
          void sendMessage({ text });
          setInput("");
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          Question
        </label>
        <input
          id="ask-input"
          value={input}
          onChange={(e) => setInput(e.currentTarget.value)}
          maxLength={500}
          placeholder="e.g. What does a no-show rate tell a clinic manager?"
          className="h-8 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {busy ? (
          <Button type="button" variant="outline" onClick={stop}>
            Stop
          </Button>
        ) : (
          <Button type="submit" disabled={!input.trim()}>
            <Send />
            Ask
          </Button>
        )}
      </form>
    </section>
  );
}
