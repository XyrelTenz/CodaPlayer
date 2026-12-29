import { Canvas, Path2D } from "nsh";

export type IconName =
  | "logo"
  | "sidebar"
  | "home"
  | "library"
  | "folder"
  | "search"
  | "heart"
  | "heart-filled"
  | "plus"
  | "settings"
  | "user"
  | "play"
  | "pause"
  | "skip-back"
  | "skip-forward"
  | "shuffle"
  | "repeat"
  | "repeat-one"
  | "queue"
  | "lyrics"
  | "note"
  | "volume"
  | "volume-muted"
  | "more"
  | "close"
  | "expand"
  | "shrink"
  | "chevron-right"
  | "chevron-left"
  | "arrow-left"
  | "arrow-up-left"
  | "clock"
  | "download"
  | "play-next"
  | "playlist-add"
  | "share"
  | "disc"
  | "artist"
  | "radio"
  | "queue-add"
  | "info"
  | "video"
  | "sparkle"
  | "moon"
  | "speaker"
  | "device"
  | "sliders"
  | "layers"
  | "flask"
  | "database"
  | "check"
  | "minus"
  | "square"
  | "app-window";

interface IconDef {
  paths?: string[];
  fills?: string[];
  strokeWidth?: number;
  /** Its `solid` form: shapes filled under the lines, and lines cut out of those. */
  solid?: { fills?: string[]; paths?: string[]; cuts?: string[]; strokeWidth?: number };
}

const ICONS: Record<IconName, IconDef> = {
  // A play button with a coda sign, its ring opened into a C: `packaging/icon.svg`
  logo: {
    paths: [
      "M19.7 8.4 A4.19 4.19 0 0 1 19.7 15.6 L8.9 21.8 A4.19 4.19 0 0 1 2.6 18.2 L2.6 5.8 A4.19 4.19 0 0 1 8.9 2.2 Z",
    ],
    solid: {
      fills: [
        "M19.7 8.4 A4.19 4.19 0 0 1 19.7 15.6 L8.9 21.8 A4.19 4.19 0 0 1 2.6 18.2 L2.6 5.8 A4.19 4.19 0 0 1 8.9 2.2 Z",
      ],
      cuts: [
        "M13.5 9.4 A3.81 3.81 0 1 0 13.5 14.6",
        "M10.73 6.22 v1.97",
        "M10.73 15.81 v1.97",
        "M4.95 12 h1.97",
        "M14.54 12 h1.97",
      ],
      strokeWidth: 1.6,
    },
  },
  sidebar: {
    paths: [
      "M4 5.5 h16 a1.5 1.5 0 0 1 1.5 1.5 v10 a1.5 1.5 0 0 1 -1.5 1.5 h-16 a1.5 1.5 0 0 1 -1.5 -1.5 v-10 a1.5 1.5 0 0 1 1.5 -1.5 z",
      "M9 5.5 v13",
    ],
  },
  home: {
    paths: [
      "M3 10.5 L12 3 l9 7.5",
      "M5 9.5 v10 a1 1 0 0 0 1 1 h4 v-6 h4 v6 h4 a1 1 0 0 0 1 -1 v-10",
    ],
    solid: {
      fills: ["M12 3 L5 9 v10.5 a1 1 0 0 0 1 1 h3.6 v-5.6 h4.8 v5.6 h3.6 a1 1 0 0 0 1 -1 v-10.5 z"],
      paths: ["M3 10.5 L12 3 l9 7.5"],
    },
  },
  library: {
    paths: [
      "M5 4 h14 a2 2 0 0 1 2 2 v12 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 v-12 a2 2 0 0 1 2 -2 z",
      "M10 15.5 a1.8 1.8 0 1 0 0 -3.6 a1.8 1.8 0 0 0 0 3.6 z",
      "M11.8 13.7 v-5.2 l4.2 -1 v4.5",
      "M14.2 13.8 a1.6 1.6 0 1 0 0 -3.2",
    ],
    solid: {
      fills: [
        "M5 4 h14 a2 2 0 0 1 2 2 v12 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 v-12 a2 2 0 0 1 2 -2 z",
      ],
      paths: [
        "M5 4 h14 a2 2 0 0 1 2 2 v12 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 v-12 a2 2 0 0 1 2 -2 z",
      ],
      cuts: [
        "M10 15.5 a1.8 1.8 0 1 0 0 -3.6 a1.8 1.8 0 0 0 0 3.6 z",
        "M11.8 13.7 v-5.2 l4.2 -1 v3",
      ],
    },
  },
  folder: {
    paths: [
      "M3 7 a2 2 0 0 1 2 -2 h4 l2 2 h8 a2 2 0 0 1 2 2 v8 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 z",
    ],
    solid: {
      fills: [
        "M3 7 a2 2 0 0 1 2 -2 h4 l2 2 h8 a2 2 0 0 1 2 2 v8 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 z",
      ],
    },
  },
  search: {
    paths: ["M11 4 a7 7 0 1 0 0 14 a7 7 0 0 0 0 -14 z", "M20 20 l-4 -4"],
    solid: {
      paths: ["M11 4 a7 7 0 1 0 0 14 a7 7 0 0 0 0 -14 z", "M20 20 l-4 -4"],
      strokeWidth: 2.7,
    },
  },
  heart: {
    paths: [
      "M12 20.5 s-7.5 -4.6 -7.5 -10.2 a4.3 4.3 0 0 1 7.5 -2.8 a4.3 4.3 0 0 1 7.5 2.8 c0 5.6 -7.5 10.2 -7.5 10.2 z",
    ],
  },
  "heart-filled": {
    fills: [
      "M12 20.5 s-7.5 -4.6 -7.5 -10.2 a4.3 4.3 0 0 1 7.5 -2.8 a4.3 4.3 0 0 1 7.5 2.8 c0 5.6 -7.5 10.2 -7.5 10.2 z",
    ],
  },
  plus: { paths: ["M12 5 v14", "M5 12 h14"] },
  settings: {
    paths: [
      "M12 9 a3 3 0 1 0 0 6 a3 3 0 0 0 0 -6 z",
      "M19.4 15 a1.6 1.6 0 0 0 .3 1.8 l.1 .1 a2 2 0 1 1 -2.8 2.8 l-.1 -.1 a1.6 1.6 0 0 0 -1.8 -.3 a1.6 1.6 0 0 0 -1 1.5 v.2 a2 2 0 1 1 -4 0 v-.1 a1.6 1.6 0 0 0 -1 -1.5 a1.6 1.6 0 0 0 -1.8 .3 l-.1 .1 a2 2 0 1 1 -2.8 -2.8 l.1 -.1 a1.6 1.6 0 0 0 .3 -1.8 a1.6 1.6 0 0 0 -1.5 -1 h-.2 a2 2 0 1 1 0 -4 h.1 a1.6 1.6 0 0 0 1.5 -1 a1.6 1.6 0 0 0 -.3 -1.8 l-.1 -.1 a2 2 0 1 1 2.8 -2.8 l.1 .1 a1.6 1.6 0 0 0 1.8 .3 h.1 a1.6 1.6 0 0 0 1 -1.5 v-.2 a2 2 0 1 1 4 0 v.1 a1.6 1.6 0 0 0 1 1.5 a1.6 1.6 0 0 0 1.8 -.3 l.1 -.1 a2 2 0 1 1 2.8 2.8 l-.1 .1 a1.6 1.6 0 0 0 -.3 1.8 v.1 a1.6 1.6 0 0 0 1.5 1 h.2 a2 2 0 1 1 0 4 h-.1 a1.6 1.6 0 0 0 -1.5 1 z",
    ],
    strokeWidth: 1.7,
  },
  user: {
    paths: [
      "M12 11 a3.5 3.5 0 1 0 0 -7 a3.5 3.5 0 0 0 0 7 z",
      "M5 20 c0 -3.5 3.1 -6 7 -6 s7 2.5 7 6",
    ],
  },
  play: {
    fills: [
      "M7 4.8 C7 4.1 7.8 3.7 8.4 4.1 L19.6 11.3 C20.1 11.6 20.1 12.4 19.6 12.7 L8.4 19.9 C7.8 20.3 7 19.9 7 19.2 Z",
    ],
  },
  pause: {
    fills: [
      "M6.5 4.5 h4 a1 1 0 0 1 1 1 v13 a1 1 0 0 1 -1 1 h-4 a1 1 0 0 1 -1 -1 v-13 a1 1 0 0 1 1 -1 z",
      "M13.5 4.5 h4 a1 1 0 0 1 1 1 v13 a1 1 0 0 1 -1 1 h-4 a1 1 0 0 1 -1 -1 v-13 a1 1 0 0 1 1 -1 z",
    ],
  },
  "skip-back": {
    fills: [
      "M19.2 6.2 L12 11.4 v-4.8 c0 -.6 -.7 -1 -1.2 -.6 L4.6 11.3 c-.4 .3 -.4 1.1 0 1.4 l6.2 5.3 c.5 .4 1.2 0 1.2 -.6 v-4.8 l7.2 5.2 c.6 .4 1.3 0 1.3 -.6 v-10.4 c0 -.6 -.7 -1 -1.3 -.6 z",
    ],
  },
  "skip-forward": {
    fills: [
      "M4.8 6.2 L12 11.4 v-4.8 c0 -.6 .7 -1 1.2 -.6 l6.2 5.3 c.4 .3 .4 1.1 0 1.4 l-6.2 5.3 c-.5 .4 -1.2 0 -1.2 -.6 v-4.8 l-7.2 5.2 c-.6 .4 -1.3 0 -1.3 -.6 v-10.4 c0 -.6 .7 -1 1.3 -.6 z",
    ],
  },
  shuffle: {
    paths: [
      "M3 7 h4 l10 10 h4",
      "M17.5 14 L21 17 l-3.5 3",
      "M3 17 h4 l3.2 -3.2",
      "M13.8 10.2 L17 7 h4",
      "M17.5 4 L21 7 l-3.5 3",
    ],
  },
  repeat: {
    paths: [
      "M4 11 v-1 a4 4 0 0 1 4 -4 h11",
      "M16.5 3.5 L19.5 6 l-3 2.5",
      "M20 13 v1 a4 4 0 0 1 -4 4 h-11",
      "M7.5 20.5 L4.5 18 l3 -2.5",
    ],
  },
  "repeat-one": {
    paths: [
      "M4 11 v-1 a4 4 0 0 1 4 -4 h11",
      "M16.5 3.5 L19.5 6 l-3 2.5",
      "M20 13 v1 a4 4 0 0 1 -4 4 h-11",
      "M7.5 20.5 L4.5 18 l3 -2.5",
      "M11.2 10.3 l1.1 -.8 v5",
    ],
  },
  queue: {
    paths: [
      "M4 6.5 h16",
      "M4 11.5 h12",
      "M4 16.5 h10",
      "M17 15.5 a1.5 1.5 0 1 0 0 3 a1.5 1.5 0 0 0 0 -3 z",
      "M18.5 17 v-4.5 l2 -.5",
    ],
  },
  lyrics: {
    paths: [
      "M4.5 5.5 h15 a1.5 1.5 0 0 1 1.5 1.5 v8.5 a1.5 1.5 0 0 1 -1.5 1.5 h-9.5 l-4.5 3.5 v-3.5 h-1 a1.5 1.5 0 0 1 -1.5 -1.5 v-8.5 a1.5 1.5 0 0 1 1.5 -1.5 z",
      "M8 9.8 h8",
      "M8 13 h5",
    ],
  },
  volume: {
    fills: ["M4 9.5 h3.5 l4.5 -4 v13 l-4.5 -4 h-3.5 z"],
    paths: ["M15.5 9.2 c1.5 1.5 1.5 4.1 0 5.6", "M18.2 6.8 c2.8 2.8 2.8 7.6 0 10.4"],
  },
  "volume-muted": {
    fills: ["M4 9.5 h3.5 l4.5 -4 v13 l-4.5 -4 h-3.5 z"],
    paths: ["M16 9.5 l5 5", "M21 9.5 l-5 5"],
  },
  more: {
    fills: [
      "M6 12 m-1.5 0 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0",
      "M12 12 m-1.5 0 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0",
      "M18 12 m-1.5 0 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0",
    ],
  },
  close: { paths: ["M6.5 6.5 l11 11", "M17.5 6.5 l-11 11"], strokeWidth: 2 },
  expand: {
    paths: ["M14 4 h6 v6", "M20 4 l-6.5 6.5", "M10 20 h-6 v-6", "M4 20 l6.5 -6.5"],
    strokeWidth: 2,
  },
  shrink: {
    paths: ["M4 14 h6 v6", "M10 14 l-6 6", "M20 10 h-6 v-6", "M14 10 l6 -6"],
    strokeWidth: 2,
  },
  "chevron-right": { paths: ["M9.5 6 l6 6 l-6 6"], strokeWidth: 2 },
  "arrow-left": { paths: ["M19 12 H5.5", "M11.5 5.8 L5.3 12 l6.2 6.2"], strokeWidth: 2 },
  "arrow-up-left": { paths: ["M17.5 17.5 L7 7", "M15.5 6.8 H6.8 V15.5"], strokeWidth: 2 },
  "chevron-left": { paths: ["M14.5 6 l-6 6 l6 6"], strokeWidth: 2 },
  clock: { paths: ["M12 4 a8 8 0 1 0 0 16 a8 8 0 0 0 0 -16 z", "M12 7.5 v4.8 l3.2 1.8"] },
  download: { paths: ["M12 4.5 v11", "M7.8 11.2 L12 15.5 l4.2 -4.3", "M5 19.5 h14"] },
  "play-next": { paths: ["M4 7 h10", "M4 12 h7", "M4 17 h10", "M16 10 l4 2.5 l-4 2.5 z"] },
  "playlist-add": { paths: ["M4 7 h11", "M4 12 h11", "M4 17 h7", "M17 13 v7", "M13.5 16.5 h7"] },
  share: { paths: ["M14 5 l6 6 l-6 6", "M20 11 h-9 c-3.8 0 -6 2.5 -6 6.5"] },
  note: {
    paths: ["M9 17.5 V5 L19 3 V15.5"],
    fills: [
      "M9 17.5 A3 2.6 0 1 1 3 17.5 A3 2.6 0 1 1 9 17.5 Z",
      "M19 15.5 A3 2.6 0 1 1 13 15.5 A3 2.6 0 1 1 19 15.5 Z",
    ],
    strokeWidth: 2.2,
  },
  disc: {
    paths: [
      "M12 3.5 a8.5 8.5 0 1 0 0 17 a8.5 8.5 0 0 0 0 -17 z",
      "M12 9.2 a2.8 2.8 0 1 0 0 5.6 a2.8 2.8 0 0 0 0 -5.6 z",
    ],
  },
  artist: {
    paths: [
      "M10 10.5 a3.2 3.2 0 1 0 0 -6.4 a3.2 3.2 0 0 0 0 6.4 z",
      "M3.5 19.5 c0 -3.2 2.9 -5.5 6.5 -5.5 s6.5 2.3 6.5 5.5",
      "M18 14.5 v-5 l3 -1",
      "M16.5 16 a1.6 1.6 0 1 0 0 -3.2 a1.6 1.6 0 0 0 0 3.2 z",
    ],
  },
  radio: {
    paths: [
      "M12 12 m-1.5 0 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0",
      "M8.5 8.5 a5 5 0 0 0 0 7",
      "M15.5 8.5 a5 5 0 0 1 0 7",
      "M5.6 5.6 a9 9 0 0 0 0 12.8",
      "M18.4 5.6 a9 9 0 0 1 0 12.8",
    ],
  },
  "queue-add": { paths: ["M4 7 h16", "M4 12 h16", "M4 17 h10", "M18 14.5 v5", "M15.5 17 h5"] },
  info: { paths: ["M12 4 a8 8 0 1 0 0 16 a8 8 0 0 0 0 -16 z", "M12 11 v5", "M12 8.2 v.1"] },
  video: { fills: ["M7 5.5 L19 12 L7 18.5 Z"] },
  sparkle: {
    fills: [
      "M12 3 C12.8 8.3 15.7 11.2 21 12 C15.7 12.8 12.8 15.7 12 21 C11.2 15.7 8.3 12.8 3 12 C8.3 11.2 11.2 8.3 12 3 Z",
    ],
  },
  moon: { paths: ["M18.5 14.5 A7 7 0 0 1 9.5 5.5 A7.5 7.5 0 1 0 18.5 14.5 Z"] },
  speaker: {
    paths: [
      "M6.5 3.5 h11 a1.5 1.5 0 0 1 1.5 1.5 v14 a1.5 1.5 0 0 1 -1.5 1.5 h-11 a1.5 1.5 0 0 1 -1.5 -1.5 v-14 a1.5 1.5 0 0 1 1.5 -1.5 z",
      "M12 11.5 a3 3 0 1 0 0 6 a3 3 0 0 0 0 -6 z",
      "M12 7.2 v.1",
    ],
  },
  device: { paths: ["M8 5 v14", "M5 8 L8 5 l3 3", "M16 19 v-14", "M13 16 l3 3 l3 -3"] },
  sliders: { paths: ["M6 4 v16", "M12 4 v16", "M18 4 v16", "M4 9 h4", "M10 15 h4", "M16 10 h4"] },
  layers: { paths: ["M12 3 l9 5 l-9 5 l-9 -5 z", "M3 13 l9 5 l9 -5", "M3 17 l9 5 l9 -5"] },
  flask: {
    paths: [
      "M9.5 3.5 h5",
      "M10.5 3.5 v5.5 l-5 9 a1.5 1.5 0 0 0 1.3 2.2 h10.4 a1.5 1.5 0 0 0 1.3 -2.2 l-5 -9 v-5.5",
      "M7.8 15 h8.4",
    ],
  },
  database: {
    paths: [
      "M5 6.5 c0 1.5 3.1 2.7 7 2.7 s7 -1.2 7 -2.7 s-3.1 -2.7 -7 -2.7 s-7 1.2 -7 2.7 z",
      "M5 6.5 v11 c0 1.5 3.1 2.7 7 2.7 s7 -1.2 7 -2.7 v-11",
      "M5 12 c0 1.5 3.1 2.7 7 2.7 s7 -1.2 7 -2.7",
    ],
  },
  check: { paths: ["M5 12.5 l4.8 4.8 L19.5 7"], strokeWidth: 2.2 },
  minus: { paths: ["M6 12 h12"], strokeWidth: 1.8 },
  square: { paths: ["M6.5 6.5 h11 v11 h-11 z"], strokeWidth: 1.6 },
  "app-window": {
    paths: [
      "M4 5.5 h16 a1.5 1.5 0 0 1 1.5 1.5 v10 a1.5 1.5 0 0 1 -1.5 1.5 h-16 a1.5 1.5 0 0 1 -1.5 -1.5 v-10 a1.5 1.5 0 0 1 1.5 -1.5 z",
      "M2.5 9.5 h19",
    ],
  },
};

export function Icon(props: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** The filled form of an icon that has one, for the place the app is at. */
  solid?: boolean;
}) {
  return (
    <Canvas
      style={{ width: props.size ?? 18, height: props.size ?? 18, flexShrink: 0 }}
      draw={(cx, size) => {
        const def = ICONS[props.name];
        if (!def) return;
        const color = props.color ?? "#f5f5f5";
        const shape = (props.solid && def.solid) || def;
        const sw = props.strokeWidth ?? shape.strokeWidth ?? def.strokeWidth ?? 1.8;
        cx.clearRect(0, 0, size.width, size.height);
        cx.save();
        cx.scale(size.width / 24, size.height / 24);
        cx.lineCap = "round";
        cx.lineJoin = "round";
        cx.lineWidth = sw;
        cx.strokeStyle = color;
        cx.fillStyle = color;
        for (const d of shape.fills ?? []) cx.fill(new Path2D(d));
        for (const d of shape.paths ?? []) cx.stroke(new Path2D(d));
        if (props.solid && def.solid?.cuts) {
          cx.globalCompositeOperation = "destination-out";
          for (const d of def.solid.cuts) cx.stroke(new Path2D(d));
        }
        cx.restore();
      }}
    />
  );
}

export function EqMiniCurve(props: { bands: number[]; width?: number; height?: number }) {
  return (
    <Canvas
      style={{ width: props.width ?? 62, height: props.height ?? 24, flexShrink: 0 }}
      draw={(cx, size) => {
        const w = size.width;
        const h = size.height;
        const bands = props.bands;
        cx.clearRect(0, 0, w, h);
        const mid = h / 2;
        const hasCurve = bands.some((b) => Math.abs(b) > 0.1);

        cx.beginPath();
        cx.moveTo(0, mid);
        cx.lineTo(w, mid);
        cx.strokeStyle = "rgba(255,255,255,0.18)";
        cx.lineWidth = 1;
        cx.stroke();

        cx.beginPath();
        const count = Math.max(2, bands.length);
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * w;
          const gain = hasCurve ? bands[i] : 0;
          const y = mid - (gain / 12) * (h * 0.42);
          if (i === 0) cx.moveTo(x, y);
          else {
            const prevX = ((i - 1) / (count - 1)) * w;
            const prevGain = hasCurve ? bands[i - 1] : 0;
            const prevY = mid - (prevGain / 12) * (h * 0.42);
            cx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
            cx.lineTo(x, y);
          }
        }
        cx.strokeStyle = "#ffffff";
        cx.lineWidth = 1.6;
        cx.lineCap = "round";
        cx.stroke();
      }}
    />
  );
}

export function TransitionMiniWave(props: { mode: string; width?: number; height?: number }) {
  return (
    <Canvas
      style={{ width: props.width ?? 52, height: props.height ?? 24, flexShrink: 0 }}
      draw={(cx, size) => {
        const w = size.width;
        const h = size.height;
        const mid = h / 2;
        cx.clearRect(0, 0, w, h);

        const bars = 20;
        const gap = props.mode === "Off" ? 5 : props.mode === "Gapless" ? 2 : 0;
        const isCross = props.mode.startsWith("Crossfade");
        const step = (w - gap) / bars;
        const heights = [
          0.3, 0.55, 0.85, 0.45, 0.72, 0.92, 0.6, 0.8, 0.5, 0.68, 0.72, 0.52, 0.88, 0.62, 0.95,
          0.48, 0.76, 0.58, 0.82, 0.35,
        ];

        for (let i = 0; i < bars; i++) {
          const isRight = i >= bars / 2;
          const x = i * step + (isRight ? gap : 0);
          let amp = heights[i % heights.length];
          if (isCross && i >= 7 && i <= 12) amp *= 0.82;
          const bh = Math.max(3, amp * (h * 0.78));
          cx.fillStyle =
            isCross && i >= 8 && i <= 11
              ? "rgba(255,255,255,0.92)"
              : isRight
                ? "rgba(255,255,255,0.55)"
                : "rgba(255,255,255,0.82)";
          cx.fillRect(x, mid - bh / 2, Math.max(1.2, step * 0.55), bh);
        }
        cx.fillStyle = "#ffffff";
        cx.fillRect(w / 2 - 0.75, 2, 1.5, h - 4);
      }}
    />
  );
}
