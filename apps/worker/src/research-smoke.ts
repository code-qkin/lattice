import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";

try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is required");
  const google = createGoogleGenerativeAI({ apiKey });
  const result = await generateObject({
    model: google("gemini-3.6-flash"),
    schema: z.object({ thesis: z.string(), catalysts: z.array(z.string()).max(3), risks: z.array(z.string()).max(3), confidence: z.number().int().min(0).max(100) }),
    prompt: "Return a concise research thesis for token gem NOVA. Evidence: trendScore 90, activityScore 80, liquidityScore 70, cross-chain propagation true. State uncertainty; do not recommend a trade.",
    maxOutputTokens: 180,
    maxRetries: 0,
  });
  process.stdout.write(`${JSON.stringify(result.object, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`RESEARCH_SMOKE_ERROR: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
