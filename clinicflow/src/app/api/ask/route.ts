import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { auth } from "@/auth";
import { chatTools } from "@/lib/chat-tools";

export const maxDuration = 30;

const messageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.object({ type: z.string() }).passthrough()),
});

const bodySchema = z.object({
  messages: z.array(messageSchema).min(1).max(20),
});

const questionText = (message: z.infer<typeof messageSchema>) =>
  message.parts
    .map((part) => (part.type === "text" && typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  const last = parsed.success ? parsed.data.messages.at(-1) : undefined;
  const question = last?.role === "user" ? questionText(last) : "";
  if (!parsed.success || question.length < 1 || question.length > 500) {
    return Response.json({ error: "Invalid input" }, { status: 400 });
  }

  const result = streamText({
    // Free tier on Google AI Studio. Swap this one line to change provider.
    model: google("gemini-flash-lite-latest"),
    system:
      "You are an analytics assistant for a clinic dashboard. Today is " +
      new Date().toISOString().slice(0, 10) +
      ". Answer briefly in plain text without Markdown. Use tools to answer questions about appointments and to book new appointments. Only call bookAppointment with confirmed=true after the user has explicitly confirmed the details. When a user describes symptoms, call routeSymptoms and pass along its guidance — never diagnose, never downplay an emergency flag. To summarize a note, call listClinicalNotes if needed, then summarizeNote, and answer in 2-3 short bullets. Never give medical advice.",
    messages: await convertToModelMessages(parsed.data.messages as UIMessage[]),
    tools: chatTools(session),
    stopWhen: stepCountIs(5),
    maxOutputTokens: 300,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
