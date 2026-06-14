export interface DetectionObject {
  label: string;
  confidence: number;
  bbox: number[];
  description?: string;
  threatLevel?: "none" | "low" | "medium" | "high" | "critical";
}
