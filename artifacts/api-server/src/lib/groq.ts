import Groq from "groq-sdk";
import { logger } from "./logger";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function generateIncidentReport(incident: {
  id: number;
  title: string;
  description: string;
  location?: string | null;
  confidence?: number | null;
  status: string;
}): Promise<{
  reportText: string;
  summary: string;
  threatAssessment: string;
  recommendedActions: string;
}> {
  const prompt = `You are a defense and security analyst. Generate a structured incident report for the following incident:

Title: ${incident.title}
Description: ${incident.description}
Location: ${incident.location || "Unknown"}
Detection Confidence: ${incident.confidence != null ? `${(incident.confidence * 100).toFixed(1)}%` : "N/A"}
Status: ${incident.status}
Timestamp: ${new Date().toISOString()}

Provide a JSON response with these exact keys:
- summary: A concise 2-3 sentence executive summary of the incident
- threatAssessment: Assessment of the threat level and potential risks (2-3 sentences)
- recommendedActions: Bullet-pointed list of 3-5 recommended actions
- reportText: A full structured report combining all sections

Respond ONLY with valid JSON.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 1024,
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      reportText: parsed.reportText || `Incident Report: ${incident.title}\n\n${parsed.summary || ""}\n\nThreat Assessment:\n${parsed.threatAssessment || ""}\n\nRecommended Actions:\n${parsed.recommendedActions || ""}`,
      summary: parsed.summary || "",
      threatAssessment: parsed.threatAssessment || "",
      recommendedActions: parsed.recommendedActions || "",
    };
  } catch (err) {
    logger.error({ err }, "Failed to generate incident report via Groq");
    return {
      reportText: `Incident Report: ${incident.title}\n\nAutomated report generation failed. Manual review required.`,
      summary: `Incident "${incident.title}" reported at ${incident.location || "unknown location"}.`,
      threatAssessment: "Threat assessment pending manual review.",
      recommendedActions: "1. Dispatch response team\n2. Secure the perimeter\n3. Document all observations\n4. Escalate to command",
    };
  }
}

export async function summarizeConversation(messages: Array<{ senderName: string; content: string; createdAt: string }>): Promise<string> {
  if (messages.length === 0) return "No messages to summarize.";

  const transcript = messages
    .map(m => `[${new Date(m.createdAt).toLocaleTimeString()}] ${m.senderName}: ${m.content}`)
    .join("\n");

  const prompt = `You are a security operations analyst. Summarize the following secure communication thread in 2-4 sentences, focusing on key decisions, action items, and security-relevant information:

${transcript}

Provide only the summary text, no labels or headers.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 256,
    });
    return completion.choices[0]?.message?.content?.trim() || "Unable to generate summary.";
  } catch (err) {
    logger.error({ err }, "Failed to summarize conversation via Groq");
    return "Summary generation failed. Please review the conversation manually.";
  }
}
