import { GoogleGenAI } from "@google/genai";
import { validateResearchThesis, type ResearchThesis } from "@lattice/domain";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresResearchRepository } from "@lattice/database";

const project = process.env.GOOGLE_CLOUD_PROJECT;
if (!project) throw new Error("GOOGLE_CLOUD_PROJECT is required");
const ai = new GoogleGenAI({ vertexai: true, project, location: process.env.GOOGLE_CLOUD_LOCATION || "global" });
const evidence = { opportunityKey: "NOVA", trendScore: 90, activityScore: 80, liquidityScore: 70, crossChainPropagation: true, evidenceEventIds: ["rotation-demo-sell", "rotation-demo-buy"] };

try {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Return ONLY valid JSON with keys thesis (string), catalysts (array max 3), risks (array max 3), confidence (integer 0-100). Do not recommend a trade. Evidence: ${JSON.stringify(evidence)}`,
    config: { maxOutputTokens: 256, temperature: 0, thinkingConfig: { thinkingBudget: 0 }, responseMimeType: "application/json" },
  });
  const parsed = JSON.parse(response.text ?? "{}");
  const thesis: ResearchThesis = validateResearchThesis({ ...evidence, ...parsed, model: "vertex:gemini-2.5-flash", generatedAt: new Date().toISOString() });
  const config = loadRootConfig();
  const database = createDatabase(config.DATABASE_URL);
  const repository = new PostgresResearchRepository(database.db);
  const inserted = await repository.saveSnapshot({ schemaVersion: 1, asOf: thesis.generatedAt, theses: [thesis] });
  await database.close();
  process.stdout.write(`PERSISTED=${inserted}\n`);
  process.stdout.write(`${JSON.stringify(thesis, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`VERTEX_RESEARCH_ERROR: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
