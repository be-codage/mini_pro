import Groq from "groq-sdk";
import { logger } from "./logger";
import type { DetectionObject } from "@workspace/db";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function generateIncidentReport(incidentData: {
  title: string;
  description: string;
  status: string;
  severity?: string | null;
  location?: string | null;
  createdAt: string;
}): Promise<{
  summary: string;
  threatAssessment: string;
  recommendedActions: string;
}> {
  try {
    const prompt = `You are a military intelligence analyst. Generate a structured threat assessment report for the following incident:

Title: ${incidentData.title}
Description: ${incidentData.description}
Status: ${incidentData.status}
Severity: ${incidentData.severity || "Unknown"}
Location: ${incidentData.location || "Unknown"}
Reported At: ${incidentData.createdAt}

Respond with a JSON object with exactly these three fields:
{
  "summary": "2-3 sentence executive summary of the incident",
  "threatAssessment": "Detailed threat assessment paragraph covering risk level, potential escalation, and affected assets",
  "recommendedActions": "Numbered list of 4-5 specific recommended actions for command"
}`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 800,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(content);

    return {
      summary: parsed.summary || "Report generation incomplete.",
      threatAssessment: parsed.threatAssessment || "Assessment pending.",
      recommendedActions: parsed.recommendedActions || "Actions pending review.",
    };
  } catch (err) {
    logger.error({ err }, "Failed to generate incident report");
    return {
      summary: "Report generation failed due to a system error.",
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
  const imageContent = { type: "image_url" as const, image_url: { url: imageSource } };

  const prompt = `You are a real-time AI security threat detection system used by law enforcement and military. Your job is to detect ANY suspicious, dangerous, or concerning activity — err on the side of caution. Never under-report.

Analyze this image and detect:
- VIOLENCE: fights, assaults, physical altercations, restraining, choking, hitting
- WEAPONS: guns, knives, blunt objects being wielded, improvised weapons
- SUSPICIOUS BEHAVIOR: stalking, loitering, breaking in, unauthorized access, hiding, fleeing
- CROWD THREATS: riots, stampedes, aggressive mob behavior
- HAZARDS: fire, smoke, explosions, spills, structural damage
- VEHICLES: abandoned, speeding, used as weapons, parked illegally in restricted zones
- PEOPLE: everyone visible (aggressor, victim, suspect, bystander, armed person)

For each detection return:
- label: concise threat label ("Armed Suspect", "Victim", "Physical Altercation", "Knife", "Suspicious Vehicle", "Fire", etc.)
- confidence: 0.0-1.0 (be generous — if you see it, flag it at ≥0.7)
- description: one specific sentence about what this entity is doing and why it matters for security
- threatLevel: "none" | "low" | "medium" | "high" | "critical"
  * critical = imminent lethal threat (weapon drawn, active attack, explosion)
  * high = active fight, weapon present, break-in in progress
  * medium = suspicious behavior, loitering, argument, potential weapon
  * low = bystander, minor concern, unusual but not clearly threatening
  * none = clearly non-threatening person or object

Overall threat rules:
- If ANY weapon or active violence → "high" or "critical"
- If suspicious behavior with no weapon → "medium"
- If only bystanders in normal settings → "low" or "none"

Return ONLY a JSON object (no markdown):
{"sceneSummary":"...","overallThreatLevel":"...","detections":[{"label":"...","confidence":0.0,"description":"...","threatLevel":"..."}]}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [imageContent, { type: "text", text: prompt }],
        },
      ],
      temperature: 0.1,
      max_tokens: 1200,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const cleaned = content
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed: any = {};
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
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
      d => d.confidence >= 0.55 && (d.threatLevel === "high" || d.threatLevel === "critical")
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

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "user",
          content: `You are a military communications analyst. Summarize this secure communications transcript in 2-3 sentences, highlighting key intelligence, decisions made, and any action items.\n\nTranscript:\n${transcript}\n\nProvide only the summary, no preamble.`,
        },
      ],
      temperature: 0.3,
      max_tokens: 300,
    });

    return completion.choices[0]?.message?.content?.trim() || "Summary unavailable.";
  } catch (err) {
    logger.error({ err }, "Failed to summarize conversation");
    return "Summarization failed. Please review the transcript manually.";
  }
}
