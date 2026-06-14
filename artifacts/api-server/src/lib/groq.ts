import Groq from "groq-sdk";
import { logger } from "./logger";
import type { DetectionObject } from "./yolo";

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

export async function analyzeImageForThreats(imageSource: string): Promise<{
  detections: DetectionObject[];
  overallThreatLevel: "none" | "low" | "medium" | "high" | "critical";
  sceneSummary: string;
  alertsGenerated: number;
}> {
  // Determine if imageSource is a URL or base64
  const isBase64 = imageSource.startsWith("data:");
  const imageContent = isBase64
    ? { type: "image_url" as const, image_url: { url: imageSource } }
    : { type: "image_url" as const, image_url: { url: imageSource } };

  const prompt = `You are an AI-powered security and threat detection system. Analyze this surveillance image for threats.

Identify every person, vehicle, weapon, or suspicious object visible. For each detection provide:
- label: short name (e.g. "Attacking Person", "Knife", "Suspicious Vehicle", "Bystander")
- confidence: number between 0.0 and 1.0
- description: one sentence describing what you see and why it is or isn't a threat
- threatLevel: exactly one of: none, low, medium, high, critical

Also provide:
- sceneSummary: one sentence overall scene description focused on security
- overallThreatLevel: exactly one of: none, low, medium, high, critical

IMPORTANT: Return ONLY a raw JSON object. No markdown, no code blocks, no explanation.
Example format:
{"sceneSummary":"Two individuals engaged in a physical altercation near a building entrance.","overallThreatLevel":"high","detections":[{"label":"Aggressor","confidence":0.91,"description":"Person in dark jacket seen lunging at another individual from behind.","threatLevel":"high"},{"label":"Victim","confidence":0.88,"description":"Person being approached from behind, unaware of threat.","threatLevel":"low"}]}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [
            imageContent,
            { type: "text", text: prompt },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 1024,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    // Strip any accidental markdown wrapping
    const cleaned = content
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed: any = {};
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // Last-resort: extract the JSON object with a regex
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      }
    }

    const VALID_THREAT = new Set(["none", "low", "medium", "high", "critical"]);
    const clampThreat = (v: unknown): DetectionObject["threatLevel"] =>
      VALID_THREAT.has(v as string) ? (v as DetectionObject["threatLevel"]) : "low";

    const detections: DetectionObject[] = (parsed.detections || []).map((d: any) => ({
      label: String(d.label || "Unknown"),
      confidence: Math.min(1, Math.max(0, parseFloat(String(d.confidence)) || 0.5)),
      bbox: [0, 0, 0, 0],
      description: String(d.description || ""),
      threatLevel: clampThreat(d.threatLevel),
    }));

    const highThreat = detections.filter(
      d => d.confidence >= 0.65 && (d.threatLevel === "high" || d.threatLevel === "critical")
    ).length;

    return {
      detections,
      overallThreatLevel: clampThreat(parsed.overallThreatLevel) || "none",
      sceneSummary: String(parsed.sceneSummary || "Scene analyzed."),
      alertsGenerated: highThreat,
    };
  } catch (err) {
    logger.error({ err }, "Failed to analyze image via Groq vision");
    throw new Error("Vision analysis failed. Please try again.");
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
