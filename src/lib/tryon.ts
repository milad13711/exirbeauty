"use client";
// Draws a colour onto a camera frame. Detection runs on the device (MediaPipe); nothing is uploaded.
import type { FaceLandmarker, HandLandmarker, ImageSegmenter, NormalizedLandmark } from "@mediapipe/tasks-vision";
import { BASE } from "./basePath";
import type { TryOnKind } from "./tryonShades";

const ROOT = `${BASE}/mediapipe`;

/** Looks at the frame on the canvas and paints the colour where it belongs. False = nothing found. */
export type Painter = { paint: (frame: HTMLCanvasElement, color: string) => boolean; close: () => void };

const LIP_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LIP_INNER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];

const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

function lips(c: CanvasRenderingContext2D, p: NormalizedLandmark[], w: number, h: number, color: string) {
  const path = new Path2D();
  for (const ring of [LIP_OUTER, LIP_INNER]) {
    ring.forEach((i, n) => (n ? path.lineTo(p[i].x * w, p[i].y * h) : path.moveTo(p[i].x * w, p[i].y * h)));
    path.closePath();
  }
  c.save();
  c.filter = "blur(1px)";
  c.fillStyle = color;
  c.globalCompositeOperation = "multiply"; c.globalAlpha = 0.5; c.fill(path, "evenodd");
  c.globalCompositeOperation = "soft-light"; c.globalAlpha = 0.6; c.fill(path, "evenodd");
  c.restore();
}

function blush(c: CanvasRenderingContext2D, p: NormalizedLandmark[], w: number, h: number, color: string) {
  const r = Math.hypot((p[454].x - p[234].x) * w, (p[454].y - p[234].y) * h) * 0.16;
  c.save();
  c.globalCompositeOperation = "multiply";
  for (const i of [205, 425]) {
    const x = p[i].x * w, y = p[i].y * h;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, 0.42)); g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** The hand model gives fingertips, not nail edges, so each nail is an oval placed just behind the tip. */
function nails(c: CanvasRenderingContext2D, p: NormalizedLandmark[], w: number, h: number, color: string) {
  for (const [tip, joint] of [[4, 3], [8, 7], [12, 11], [16, 15], [20, 19]]) {
    const dx = (p[tip].x - p[joint].x) * w, dy = (p[tip].y - p[joint].y) * h, len = Math.hypot(dx, dy);
    c.save();
    c.translate(p[tip].x * w - dx * 0.2, p[tip].y * h - dy * 0.2);
    c.rotate(Math.atan2(dy, dx));
    c.fillStyle = color; c.globalAlpha = 0.85;
    c.beginPath(); c.ellipse(0, 0, len * 0.36, len * 0.23, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.globalAlpha = 0.28;
    c.beginPath(); c.ellipse(-len * 0.04, -len * 0.07, len * 0.2, len * 0.05, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

// The library reports usage to Google by itself. Nothing about our customers should leave for a third party, so it is answered here.
function muteUsageReports() {
  const w = window as Window & { __mutedUsageReports?: boolean };
  if (w.__mutedUsageReports) return;
  w.__mutedUsageReports = true;
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return url.startsWith("https://odml.pa.googleapis.com/") ? Promise.resolve(new Response(null, { status: 204 })) : real(input, init);
  };
}

export async function createPainter(kind: TryOnKind): Promise<Painter> {
  muteUsageReports();
  const vision = await import("@mediapipe/tasks-vision");
  const files = await vision.FilesetResolver.forVisionTasks(`${ROOT}/wasm`);
  // Some phones refuse the graphics delegate; the processor works everywhere, only slower.
  const load = async <T>(make: (delegate: "GPU" | "CPU") => Promise<T>) => make("GPU").catch(() => make("CPU"));
  const base = (file: string, delegate: "GPU" | "CPU") => ({ modelAssetPath: `${ROOT}/${file}`, delegate });

  if (kind === "HAIR") {
    const seg: ImageSegmenter = await load((d) => vision.ImageSegmenter.createFromOptions(files, { baseOptions: base("hair_segmenter.tflite", d), runningMode: "VIDEO", outputCategoryMask: false, outputConfidenceMasks: true }));
    const mask = document.createElement("canvas"), layer = document.createElement("canvas");
    return {
      paint: (frame, color) => {
        let found = false;
        seg.segmentForVideo(frame, performance.now(), (r) => {
          const m = r.confidenceMasks?.[1];
          if (!m) return;
          const values = m.getAsFloat32Array();
          mask.width = m.width; mask.height = m.height;
          const img = new ImageData(m.width, m.height);
          let hair = 0;
          for (let i = 0; i < values.length; i++) { img.data[i * 4 + 3] = values[i] * 255; if (values[i] > 0.5) hair++; }
          found = hair > values.length * 0.005;
          mask.getContext("2d")!.putImageData(img, 0, 0);
          layer.width = frame.width; layer.height = frame.height;
          const l = layer.getContext("2d")!;
          l.fillStyle = color; l.fillRect(0, 0, layer.width, layer.height);
          l.globalCompositeOperation = "destination-in"; l.drawImage(mask, 0, 0, layer.width, layer.height);
          const c = frame.getContext("2d")!;
          c.save();
          c.globalCompositeOperation = "color"; c.globalAlpha = 0.62; c.drawImage(layer, 0, 0);
          c.globalCompositeOperation = "soft-light"; c.globalAlpha = 0.5; c.drawImage(layer, 0, 0);
          c.restore();
        });
        return found;
      },
      close: () => seg.close(),
    };
  }

  if (kind === "NAIL") {
    const hand: HandLandmarker = await load((d) => vision.HandLandmarker.createFromOptions(files, { baseOptions: base("hand_landmarker.task", d), runningMode: "VIDEO", numHands: 2 }));
    return {
      paint: (frame, color) => {
        const found = hand.detectForVideo(frame, performance.now()).landmarks;
        for (const p of found) nails(frame.getContext("2d")!, p, frame.width, frame.height, color);
        return found.length > 0;
      },
      close: () => hand.close(),
    };
  }

  const face: FaceLandmarker = await load((d) => vision.FaceLandmarker.createFromOptions(files, { baseOptions: base("face_landmarker.task", d), runningMode: "VIDEO", numFaces: 1 }));
  return {
    paint: (frame, color) => {
      const p = face.detectForVideo(frame, performance.now()).faceLandmarks[0];
      if (p) (kind === "LIP" ? lips : blush)(frame.getContext("2d")!, p, frame.width, frame.height, color);
      return !!p;
    },
    close: () => face.close(),
  };
}
