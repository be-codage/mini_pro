export interface DetectionObject {
  label: string;
  confidence: number;
  bbox: number[];
}

const DETECTABLE_CLASSES = ["person", "car", "truck", "motorcycle", "bicycle", "bus", "van"];

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomBBox(): number[] {
  const x = Math.floor(randomBetween(50, 600));
  const y = Math.floor(randomBetween(50, 400));
  const w = Math.floor(randomBetween(60, 200));
  const h = Math.floor(randomBetween(60, 200));
  return [x, y, w, h];
}

export function simulateYoloDetection(threshold: number = 0.5): DetectionObject[] {
  const numObjects = Math.floor(randomBetween(1, 6));
  const detections: DetectionObject[] = [];

  for (let i = 0; i < numObjects; i++) {
    const confidence = randomBetween(0.35, 0.99);
    if (confidence >= threshold) {
      const label = DETECTABLE_CLASSES[Math.floor(Math.random() * DETECTABLE_CLASSES.length)];
      detections.push({
        label,
        confidence: Math.round(confidence * 1000) / 1000,
        bbox: randomBBox(),
      });
    }
  }

  return detections;
}
