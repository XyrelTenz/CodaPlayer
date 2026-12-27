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
  const steps = 160;

  const buildPath = (scale: number) => {
    cx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      // Power-shaped cosine keeps petal tips pillowy & circular with crisp soft dimples
      const lobe = Math.pow(0.5 + 0.5 * Math.cos(petals * a), 0.72);
      const r = baseR * scale * (0.76 + 0.16 * lobe);
      const x = midX + Math.cos(a) * r;
      const y = midY + Math.sin(a) * r;
      if (i === 0) cx.moveTo(x, y);
      else cx.lineTo(x, y);
    }
    cx.closePath();
  };

  // Soft outer aura halo on OLED black
  buildPath(1.06);
  cx.fillStyle = palette.halo;
  cx.fill();

  // Main unified flower silhouette synced to track Matugen colors
  buildPath(0.95);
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
