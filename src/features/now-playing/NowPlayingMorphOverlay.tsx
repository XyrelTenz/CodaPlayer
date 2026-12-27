import { Canvas, type CanvasRenderingContext2D } from "nsh";
import type { MatugenPalette } from "../../core/utils/matugen";

/** Draws the soft 6-petal scalloped Material flower colored by the active track's Matugen palette. */
function drawScallopedFlower(
  cx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: MatugenPalette,
) {
  cx.clearRect(0, 0, w, h);

  const midX = w / 2;
  const midY = h / 2;
  const baseR = Math.min(w, h) * 0.48;
  const petals = 6;
  const steps = 120;

  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
    // Power-shaped cosine keeps petal tips pillowy & circular with crisp soft dimples
    const lobe = Math.pow(0.5 + 0.5 * Math.cos(petals * a), 0.72);
    const r = baseR * 0.95 * (0.76 + 0.16 * lobe);
    pts.push([midX + Math.cos(a) * r, midY + Math.sin(a) * r]);
  }

  // Smooth C1 closed curve with no outer halo ring or outline
  cx.beginPath();
  const last = pts[steps - 1];
  cx.moveTo((last[0] + pts[0][0]) / 2, (last[1] + pts[0][1]) / 2);
  for (let i = 0; i < steps; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % steps];
    cx.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2);
  }
  cx.closePath();

  // Main unified flower silhouette synced to track Matugen colors
  const fill = cx.createRadialGradient(
    midX - baseR * 0.22,
    midY - baseR * 0.22,
    baseR * 0.06,
    midX,
    midY,
    baseR,
  );
  fill.addColorStop(0, palette.primaryLight);
  fill.addColorStop(0.54, palette.primary);
  fill.addColorStop(1, palette.primaryDeep);
  cx.fillStyle = fill;
  cx.fill();
}

export function FlowerGraphic(props: { size?: number; palette: () => MatugenPalette }) {
  const s = props.size ?? 168;
  return (
    <Canvas
      style={{ width: s, height: s, flexShrink: 0 }}
      draw={(cx, size) => drawScallopedFlower(cx, size.width, size.height, props.palette())}
    />
  );
}
