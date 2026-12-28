import { Canvas, Image, View, type CanvasRenderingContext2D, type ViewStyle } from "nsh";
import type { ArtVariant, Track } from "../../core/types/music";

interface AlbumArtProps {
  track: Track;
  width?: number;
  height?: number;
  flexFill?: boolean;
  borderRadius?: number;
  heroMode?: boolean;
  showWordmark?: boolean;
  style?: ViewStyle;
}

function drawHighwayScene(
  cx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heroMode: boolean,
  showWordmark: boolean,
  wordmark?: string,
) {
  const sky = cx.createLinearGradient(0, 0, w * 0.85, h * 0.55);
  sky.addColorStop(0, "#1c1f2b");
  sky.addColorStop(0.28, "#3e2e24");
  sky.addColorStop(0.55, "#b36b2c");
  sky.addColorStop(0.75, "#e09f56");
  sky.addColorStop(1, "#303b4f");
  cx.fillStyle = sky;
  cx.fillRect(0, 0, w, h);

  const horizonY = heroMode ? h * 0.25 : h * 0.34;
  const sunGlow = cx.createRadialGradient(
    w * 0.28,
    horizonY * 0.55,
    w * 0.02,
    w * 0.28,
    horizonY * 0.55,
    w * 0.58,
  );
  sunGlow.addColorStop(0, "rgba(255, 224, 178, 0.92)");
  sunGlow.addColorStop(0.32, "rgba(229, 134, 49, 0.65)");
  sunGlow.addColorStop(0.7, "rgba(85, 65, 58, 0.25)");
  sunGlow.addColorStop(1, "rgba(20, 26, 38, 0)");
  cx.fillStyle = sunGlow;
  cx.fillRect(0, 0, w, h);

  const roadGrad = cx.createLinearGradient(0, horizonY * 0.8, w, h);
  roadGrad.addColorStop(0, "#161922");
  roadGrad.addColorStop(0.35, "#2f3d4f");
  roadGrad.addColorStop(0.68, "#4c5b6e");
  roadGrad.addColorStop(1, "#11161f");
  cx.beginPath();
  cx.moveTo(0, h * (heroMode ? 0.58 : 0.62));
  cx.quadraticCurveTo(w * 0.32, horizonY * 0.95, w * 0.58, horizonY * 0.2);
  cx.lineTo(w, 0);
  cx.lineTo(w, h);
  cx.lineTo(0, h);
  cx.closePath();
  cx.fillStyle = roadGrad;
  cx.fill();

  const vpX = heroMode ? w * 0.54 : w * 0.52;
  const vpY = heroMode ? h * 0.08 : h * 0.24;
  const streaks = [
    { x1: -w * 0.1, y1: h * 0.65, lw: 2.2, a: 0.48 },
    { x1: w * 0.08, y1: h, lw: 3.4, a: 0.72 },
    { x1: w * 0.24, y1: h, lw: 1.5, a: 0.24 },
    { x1: w * 0.39, y1: h, lw: 3.8, a: 0.78 },
    { x1: w * 0.44, y1: h, lw: 1.2, a: 0.25 },
    { x1: w * 0.68, y1: h, lw: 2.0, a: 0.35 },
    { x1: w * 0.95, y1: h, lw: 2.8, a: 0.62 },
  ];
  cx.lineCap = "round";
  for (const s of streaks) {
    const lg = cx.createLinearGradient(vpX, vpY, s.x1, s.y1);
    lg.addColorStop(0, "rgba(255,255,255,0.02)");
    lg.addColorStop(0.35, `rgba(215,228,245,${s.a * 0.5})`);
    lg.addColorStop(1, `rgba(240,244,255,${s.a})`);
    cx.beginPath();
    cx.moveTo(vpX, vpY);
    cx.quadraticCurveTo((vpX + s.x1) * 0.48, (vpY + s.y1) * 0.36, s.x1, s.y1);
    cx.strokeStyle = lg;
    cx.lineWidth = heroMode ? s.lw * 1.4 : Math.max(0.8, s.lw * 0.55);
    cx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const y0 = horizonY * (0.2 + i * 0.14);
    cx.beginPath();
    cx.moveTo(0, y0 + h * 0.08);
    cx.quadraticCurveTo(w * 0.24, y0, vpX, vpY);
    cx.strokeStyle = i % 2 === 0 ? "rgba(255,210,160,0.28)" : "rgba(25,20,22,0.34)";
    cx.lineWidth = heroMode ? 18 - i * 1.6 : 4;
    cx.stroke();
  }

  const shoulder = cx.createLinearGradient(0, h * 0.32, w * 0.42, h);
  shoulder.addColorStop(0, "rgba(74, 42, 22, 0.72)");
  shoulder.addColorStop(0.5, "rgba(22, 18, 22, 0.85)");
  shoulder.addColorStop(1, "rgba(5, 7, 12, 0.95)");
  cx.beginPath();
  cx.moveTo(0, h * (heroMode ? 0.3 : 0.38));
  cx.quadraticCurveTo(w * 0.26, h * 0.22, vpX, vpY);
  cx.lineTo(0, h * (heroMode ? 0.58 : 0.62));
  cx.closePath();
  cx.fillStyle = shoulder;
  cx.fill();

  if (!heroMode) {
    cx.save();
    const cxCar = w * 0.58;
    const cyCar = h * 0.76;
    const carW = w * 0.36;
    const carH = h * 0.3;
    cx.translate(cxCar, cyCar);
    cx.rotate(-0.18);
    cx.fillStyle = "#080b10";
    cx.beginPath();
    cx.roundRect(-carW * 0.52, -carH * 0.48, carW, carH * 1.25, w * 0.04);
    cx.fill();
    const hood = cx.createLinearGradient(-carW * 0.45, 0, carW * 0.45, -carH * 0.4);
    hood.addColorStop(0, "#3b4859");
    hood.addColorStop(0.5, "#0e1218");
    hood.addColorStop(1, "#6f7f94");
    cx.fillStyle = hood;
    cx.beginPath();
    cx.roundRect(-carW * 0.43, -carH * 0.38, carW * 0.86, carH * 0.65, w * 0.025);
    cx.fill();
    cx.fillStyle = "rgba(215,226,240,0.75)";
    cx.fillRect(-carW * 0.08, -carH * 0.08, carW * 0.16, carH * 0.08);
    cx.fillStyle = "rgba(180,200,225,0.62)";
    cx.beginPath();
    cx.roundRect(-carW * 0.38, -carH * 0.54, carW * 0.76, carH * 0.18, w * 0.02);
    cx.fill();
    cx.fillStyle = "#181e28";
    cx.beginPath();
    cx.roundRect(-carW * 0.35, -carH * 0.78, carW * 0.7, carH * 0.25, w * 0.03);
    cx.fill();
    cx.strokeStyle = "rgba(240,245,255,0.72)";
    cx.lineWidth = Math.max(1.2, w * 0.008);
    cx.beginPath();
    cx.moveTo(-carW * 0.49, carH * 0.55);
    cx.lineTo(-carW * 0.49, -carH * 0.32);
    cx.moveTo(carW * 0.49, carH * 0.55);
    cx.lineTo(carW * 0.49, -carH * 0.32);
    cx.stroke();
    cx.restore();
  }

  const vig = cx.createRadialGradient(w * 0.5, h * 0.42, w * 0.2, w * 0.5, h * 0.5, w * 0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.42)");
  cx.fillStyle = vig;
  cx.fillRect(0, 0, w, h);

  if (showWordmark && wordmark && w >= 120) {
    cx.fillStyle = "rgba(10,10,10,0.86)";
    cx.font = `900 ${Math.round(w * 0.11)}px sans-serif`;
    cx.textAlign = "left";
    cx.textBaseline = "top";
    cx.fillText(wordmark, w * 0.04, h * 0.06);
  }
}

function drawVariant(
  cx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: ArtVariant,
  accents: [string, string, string],
  wordmark?: string,
  heroMode = false,
  showWordmark = true,
) {
  if (variant === "highway") {
    drawHighwayScene(cx, w, h, heroMode, showWordmark, wordmark);
    return;
  }

  const [c1, c2, c3] = accents;
  const bg = cx.createLinearGradient(0, 0, w, h);
  if (variant === "butterfly") {
    bg.addColorStop(0, "#e6e0d4");
    bg.addColorStop(0.5, "#d8d1c4");
    bg.addColorStop(1, "#c9c0b1");
  } else if (variant === "skyField") {
    bg.addColorStop(0, "#3db2e8");
    bg.addColorStop(0.55, "#b7e4f4");
    bg.addColorStop(1, "#529880");
  } else if (variant === "sketchDiary") {
    bg.addColorStop(0, "#bfa07a");
    bg.addColorStop(0.5, "#8f6f4c");
    bg.addColorStop(1, "#5c4630");
  } else if (variant === "acoustic") {
    bg.addColorStop(0, "#525252");
    bg.addColorStop(0.5, "#262626");
    bg.addColorStop(1, "#141414");
  } else if (variant === "comicDoc") {
    bg.addColorStop(0, "#facc15");
    bg.addColorStop(0.6, "#ca8a04");
    bg.addColorStop(1, "#7c2d12");
  } else if (variant === "bandWarm") {
    bg.addColorStop(0, "#3f2e22");
    bg.addColorStop(0.5, "#1a1410");
    bg.addColorStop(1, "#0d0907");
  } else if (variant === "graphite") {
    bg.addColorStop(0, "#1c1c1e");
    bg.addColorStop(1, "#0e0e10");
  } else {
    bg.addColorStop(0, c1);
    bg.addColorStop(0.55, c2);
    bg.addColorStop(1, c3);
  }
  cx.fillStyle = bg;
  cx.fillRect(0, 0, w, h);

  if (variant === "butterfly") {
    cx.fillStyle = "#18181b";
    cx.fillRect(w * 0.49, h * 0.25, w * 0.02, h * 0.52);
    cx.fillStyle = "#eab308";
    cx.beginPath();
    cx.moveTo(w * 0.49, h * 0.48);
    cx.bezierCurveTo(w * 0.2, h * 0.18, w * 0.12, h * 0.52, w * 0.48, h * 0.56);
    cx.fill();
    cx.beginPath();
    cx.moveTo(w * 0.48, h * 0.55);
    cx.bezierCurveTo(w * 0.22, h * 0.58, w * 0.24, h * 0.84, w * 0.48, h * 0.68);
    cx.fill();
    cx.beginPath();
    cx.moveTo(w * 0.51, h * 0.48);
    cx.bezierCurveTo(w * 0.8, h * 0.18, w * 0.88, h * 0.52, w * 0.52, h * 0.56);
    cx.fill();
    cx.beginPath();
    cx.moveTo(w * 0.52, h * 0.55);
    cx.bezierCurveTo(w * 0.78, h * 0.58, w * 0.76, h * 0.84, w * 0.52, h * 0.68);
    cx.fill();
    cx.strokeStyle = "#171717";
    cx.lineWidth = Math.max(2, w * 0.032);
    cx.beginPath();
    cx.moveTo(w * 0.48, h * 0.48);
    cx.bezierCurveTo(w * 0.2, h * 0.18, w * 0.12, h * 0.52, w * 0.48, h * 0.56);
    cx.moveTo(w * 0.52, h * 0.48);
    cx.bezierCurveTo(w * 0.8, h * 0.18, w * 0.88, h * 0.52, w * 0.52, h * 0.56);
    cx.stroke();
  } else if (variant === "crowd") {
    const spot = cx.createRadialGradient(w * 0.5, h * 0.15, w * 0.05, w * 0.5, h * 0.45, w * 0.65);
    spot.addColorStop(0, "rgba(255,240,190,0.85)");
    spot.addColorStop(0.5, "rgba(220,60,40,0.35)");
    spot.addColorStop(1, "rgba(15,10,12,0.85)");
    cx.fillStyle = spot;
    cx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      const bx = (((i * 37) % 100) / 100) * w;
      const by = h * (0.28 + ((i * 23) % 45) / 100);
      cx.fillStyle = i % 3 === 0 ? "rgba(255,220,120,0.45)" : "rgba(255,255,255,0.22)";
      cx.beginPath();
      cx.arc(bx, by, w * 0.04, 0, Math.PI * 2);
      cx.fill();
    }
    cx.fillStyle = "#0e0b0a";
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.42, w * 0.09, 0, Math.PI * 2);
    cx.fill();
    cx.fillRect(w * 0.41, h * 0.51, w * 0.18, h * 0.38);
    cx.fillStyle = "rgba(185,28,28,0.68)";
    cx.fillRect(0, h * 0.84, w, h * 0.16);
  } else if (variant === "bandWarm") {
    const arch = cx.createRadialGradient(w * 0.5, h * 0.35, w * 0.04, w * 0.5, h * 0.4, w * 0.55);
    arch.addColorStop(0, "rgba(255,244,210,0.92)");
    arch.addColorStop(0.5, "rgba(212,163,115,0.48)");
    arch.addColorStop(1, "rgba(20,14,10,0.85)");
    cx.fillStyle = arch;
    cx.fillRect(w * 0.14, h * 0.12, w * 0.72, h * 0.65);
    const figs = [0.24, 0.41, 0.58, 0.74];
    for (let i = 0; i < figs.length; i++) {
      const fx = w * figs[i];
      const top = h * (i === 1 || i === 2 ? 0.36 : 0.41);
      cx.fillStyle = "#16100c";
      cx.beginPath();
      cx.arc(fx, top, w * 0.065, 0, Math.PI * 2);
      cx.fill();
      cx.beginPath();
      cx.roundRect(fx - w * 0.085, top + w * 0.07, w * 0.17, h * 0.42, w * 0.04);
      cx.fill();
    }
  } else if (variant === "skyField") {
    cx.fillStyle = "rgba(255,255,255,0.72)";
    cx.beginPath();
    cx.arc(w * 0.25, h * 0.35, w * 0.22, 0, Math.PI * 2);
    cx.arc(w * 0.48, h * 0.3, w * 0.26, 0, Math.PI * 2);
    cx.arc(w * 0.75, h * 0.38, w * 0.2, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = "#1e565e";
    cx.fillRect(0, h * 0.72, w, h * 0.28);
    cx.strokeStyle = "rgba(255,255,255,0.75)";
    cx.lineWidth = Math.max(1.2, w * 0.015);
    cx.beginPath();
    cx.moveTo(w * 0.22, h * 0.75);
    cx.lineTo(w * 0.22, h * 0.48);
    cx.moveTo(w * 0.14, h * 0.4);
    cx.lineTo(w * 0.3, h * 0.56);
    cx.moveTo(w * 0.3, h * 0.4);
    cx.lineTo(w * 0.14, h * 0.56);
    cx.stroke();
  } else if (variant === "sketchDiary") {
    cx.strokeStyle = "rgba(35,22,12,0.55)";
    cx.lineWidth = Math.max(1.5, w * 0.02);
    cx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
    cx.beginPath();
    cx.roundRect(w * 0.22, h * 0.32, w * 0.56, h * 0.42, w * 0.06);
    cx.stroke();
    cx.fillStyle = "rgba(255,248,232,0.4)";
    cx.fillRect(w * 0.38, h * 0.06, w * 0.24, h * 0.09);
  } else if (variant === "acoustic") {
    cx.strokeStyle = "rgba(255,255,255,0.45)";
    cx.lineWidth = Math.max(1.5, w * 0.025);
    cx.beginPath();
    cx.arc(w * 0.46, h * 0.52, w * 0.28, 0, Math.PI * 2);
    cx.stroke();
    cx.fillStyle = "#0a0a0a";
    cx.beginPath();
    cx.arc(w * 0.46, h * 0.52, w * 0.21, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = "rgba(220,220,220,0.55)";
    cx.lineWidth = Math.max(0.8, w * 0.008);
    for (let i = -2; i <= 2; i++) {
      cx.beginPath();
      cx.moveTo(0, h * 0.92 + i * w * 0.032);
      cx.lineTo(w, h * 0.12 + i * w * 0.032);
      cx.stroke();
    }
  } else if (variant === "comicDoc") {
    cx.fillStyle = "#dc2626";
    cx.beginPath();
    cx.arc(w * 0.72, h * 0.28, w * 0.22, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = "#d4d4d8";
    cx.beginPath();
    cx.arc(w * 0.48, h * 0.55, w * 0.28, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = "#111111";
    cx.lineWidth = Math.max(1.5, w * 0.025);
    cx.stroke();
    cx.fillStyle = "#1e293b";
    cx.beginPath();
    cx.arc(w * 0.42, h * 0.34, w * 0.12, 0, Math.PI * 2);
    cx.fill();
  } else if (variant === "cyanEclipse") {
    cx.fillStyle = "#0a0f14";
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.36, w * 0.12, 0, Math.PI * 2);
    cx.arc(w * 0.5, h * 0.64, w * 0.12, 0, Math.PI * 2);
    cx.fill();
    cx.fillRect(w * 0.22, h * 0.47, w * 0.56, h * 0.06);
  } else if (variant === "fireflies") {
    for (let i = 0; i < 16; i++) {
      const x = (((i * 29 + 11) % 90) / 100) * w + w * 0.05;
      const y = (((i * 19 + 7) % 80) / 100) * h + h * 0.1;
      const r = w * (0.025 + (i % 3) * 0.015);
      const glow = cx.createRadialGradient(x, y, 0, x, y, r * 3.5);
      glow.addColorStop(0, "rgba(255,250,205,0.92)");
      glow.addColorStop(0.5, "rgba(125,211,252,0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      cx.fillStyle = glow;
      cx.beginPath();
      cx.arc(x, y, r * 3.5, 0, Math.PI * 2);
      cx.fill();
    }
  } else if (variant === "blueHorizon") {
    const glow = cx.createRadialGradient(w * 0.5, h * 0.6, w * 0.05, w * 0.5, h * 0.5, w * 0.65);
    glow.addColorStop(0, "rgba(250,204,21,0.75)");
    glow.addColorStop(0.55, "rgba(15,23,42,0.35)");
    glow.addColorStop(1, "rgba(0,0,0,0.85)");
    cx.fillStyle = glow;
    cx.fillRect(0, 0, w, h);
    cx.strokeStyle = "rgba(255,255,255,0.92)";
    cx.lineWidth = Math.max(2, w * 0.05);
    cx.beginPath();
    cx.moveTo(w * 0.25, h * 0.3);
    cx.lineTo(w * 0.38, h * 0.7);
    cx.lineTo(w * 0.5, h * 0.44);
    cx.lineTo(w * 0.62, h * 0.7);
    cx.lineTo(w * 0.75, h * 0.3);
    cx.stroke();
  } else if (variant === "silverVinyl") {
    cx.strokeStyle = "rgba(255,255,255,0.26)";
    cx.lineWidth = Math.max(1.5, w * 0.02);
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.5, w * 0.36, 0, Math.PI * 2);
    cx.stroke();
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.5, w * 0.14, 0, Math.PI * 2);
    cx.fillStyle = "#0f172a";
    cx.fill();
  } else if (variant !== "graphite") {
    const orb = cx.createRadialGradient(w * 0.35, h * 0.32, w * 0.05, w * 0.45, h * 0.45, w * 0.7);
    orb.addColorStop(0, "rgba(255,255,255,0.32)");
    orb.addColorStop(0.5, "rgba(255,255,255,0.06)");
    orb.addColorStop(1, "rgba(0,0,0,0.42)");
    cx.fillStyle = orb;
    cx.fillRect(0, 0, w, h);
    cx.fillStyle = "rgba(0,0,0,0.24)";
    cx.fillRect(0, h * 0.68, w, h * 0.32);
  }

  if (
    showWordmark &&
    wordmark &&
    w >= 110 &&
    variant !== "butterfly" &&
    variant !== "blueHorizon"
  ) {
    cx.fillStyle = variant === "sketchDiary" ? "rgba(20,14,10,0.82)" : "rgba(255,255,255,0.92)";
    cx.font = `800 ${Math.round(w * 0.11)}px sans-serif`;
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillText(wordmark, w * 0.5, h * 0.76, w * 0.84);
  }
}

function upgradeArtworkUrl(url: string, large: boolean): string {
  if (!large) return url;
  if (url.includes("googleusercontent.com") || url.includes("yt3.ggpht.com")) {
    const idx = url.lastIndexOf("=");
    if (idx > 0) return `${url.slice(0, idx)}=w1200-h1200-l90-rj`;
  }
  return url;
}

export function AlbumArt(props: AlbumArtProps) {
  const radius = props.borderRadius ?? 12;
  const isLarge = Boolean(props.flexFill || props.heroMode || (props.width ?? 0) >= 320);
  return (
    <View
      style={[
        props.flexFill
          ? { flex: 1, width: "100%", height: "100%" }
          : { width: props.width ?? 140, height: props.height ?? 140 },
        {
          borderRadius: radius,
          overflow: "hidden",
          flexShrink: 0,
          backgroundColor: props.track.accentColors[2],
        },
        props.style,
      ]}
    >
      <If
        when={props.track.artworkUrl}
        else={
          <Canvas
            style={{ width: "100%", height: "100%" }}
            draw={(cx, size) => {
              drawVariant(
                cx,
                size.width,
                size.height,
                props.track.artVariant,
                props.track.accentColors,
                props.track.coverWordmark,
                Boolean(props.heroMode),
                props.showWordmark ?? !props.heroMode,
              );
            }}
          />
        }
      >
        {(url) => (
          <Image
            src={upgradeArtworkUrl(url(), isLarge)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
      </If>
    </View>
  );
}
