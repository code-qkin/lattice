import { GoogleGenAI } from "@google/genai";

const project = process.env.GOOGLE_CLOUD_PROJECT;
if (!project) throw new Error("GOOGLE_CLOUD_PROJECT is required");
const ai = new GoogleGenAI({
  vertexai: true,
  project,
  location: process.env.GOOGLE_CLOUD_LOCATION || "global",
});

try {
  process.stdout.write("VERTEX_REQUEST_STARTED\n");
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: "Return one concise sentence: NOVA has trend 90, activity 80, liquidity 70. State uncertainty and do not recommend a trade.",
    config: { maxOutputTokens: 128, temperature: 0, thinkingConfig: { thinkingBudget: 0 } },
  });
  const text = response.text ?? response.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  process.stdout.write(`VERTEX_RESPONSE_RECEIVED candidates=${response.candidates?.length ?? 0}\n`);
  process.stdout.write(`VERTEX_CANDIDATE_META ${JSON.stringify({ finishReason: response.candidates?.[0]?.finishReason, parts: response.candidates?.[0]?.content?.parts?.map((part) => Object.keys(part)) ?? [] })}\n`);
  process.stdout.write(`${text || "VERTEX_EMPTY_TEXT"}\n`);
} catch (error) {
  process.stderr.write(`VERTEX_SMOKE_ERROR: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
