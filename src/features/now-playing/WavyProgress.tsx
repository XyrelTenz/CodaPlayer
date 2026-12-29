import {
  Animated,
  Canvas,
  Easing,
  Text,
  View,
  computed,
  createAnimatedValue,
  effect,
  keymap,
  reduceMotion,
  signal,
} from "nsh";
import { Slider } from "nsh/base";
import { EASE_EMPHASIZED } from "../../core/motion";
import {
  activeMatugen,
  currentTime,
  duration,
  isPlaying,
  nowPlayingOpen,
  nudge,
  seekTo,
} from "../../core/state";
import { formatTime } from "../../core/utils/format";
import { NudgePill } from "./NudgePill";

const WAVELENGTH = 36;
const WAVE_HEIGHT = 5;
const WAVE_PERIOD_MS = 1500;
const STROKE = 4;
const HEIGHT = 36;
const HANDLE_WIDTH = 4;
/** Between the handle and the track on either side of it. */
const HANDLE_GAP = 5;

/**
 * Material 3 Expressive's wavy playback bar: the played part ripples along while music plays
 * and settles flat when it pauses. Dragging previews the time, and seeks once on release.
 */
export function WavyProgress() {
  const width = signal(0);
  const scrub = signal<number | null>(null);
  const total = () => Math.max(1, duration());
  const shown = () => scrub() ?? currentTime();
  // In whole points: playing moves it far less between two ticks, and each move is a layout
  const handleX = computed(() =>
    Math.round(Math.max(0, Math.min(1, shown() / total())) * width()),
  );
  const handleValue = () => (width() > 0 ? (handleX() / width()) * total() : 0);
  const playedWidth = () => Math.max(0, handleX() - HANDLE_WIDTH / 2 - HANDLE_GAP);
  const restStart = () => handleX() + HANDLE_WIDTH / 2 + HANDLE_GAP;

  // A click leaves the keyboard focus on the slider, whose own arrow keys barely move the song
  const focused = signal(false);
  effect(() => {
    if (!focused()) return;
    const options = { overFocused: true, repeat: true };
    const unbind = [
      keymap.bind("left", () => nudge(-1), options),
      keymap.bind("right", () => nudge(1), options),
    ];
    return () => unbind.forEach((off) => off());
  });

  // Rippling moves the drawn wave along; only settling and rising draw it again
  const amplitude = createAnimatedValue(0);
  const phase = createAnimatedValue(0);
  const rippling = computed(() => isPlaying() && nowPlayingOpen() && scrub() === null);
  effect(() => {
    if (reduceMotion()) {
      amplitude.set(0);
      return;
    }
    amplitude.timing(rippling() ? 1 : 0, { duration: 420, easing: EASE_EMPHASIZED });
    if (!rippling()) return;
    phase.set(0);
    const ripple = Animated.loop(
      Animated.timing(phase, { toValue: 1, duration: WAVE_PERIOD_MS, easing: Easing.linear }),
    );
    ripple.start();
    return () => ripple.stop();
  });

  const time = (seconds: () => number) => {
    const text = computed(() => formatTime(seconds()));
    return (
      <Text
        style={{
          color: activeMatugen().onSurfaceVariant,
          fontSize: 12,
          fontWeight: "500",
          fontVariant: ["tabular-nums"],
        }}
      >
        {text()}
      </Text>
    );
  };

  return (
    <View>
      <View
        style={{ height: HEIGHT, position: "relative" }}
        onLayout={(e) => width.set(e.bounds.size.width)}
        onFocusIn={() => focused.set(true)}
        onFocusOut={() => focused.set(false)}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: playedWidth(),
            height: HEIGHT,
            borderRadius: STROKE / 2,
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          <Canvas
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: width() + WAVELENGTH,
              height: HEIGHT,
              transform: [
                {
                  translateX: phase.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-WAVELENGTH, 0],
                  }),
                },
              ],
            }}
            draw={(cx, size) => {
              const mid = HEIGHT / 2;
              const crest = amplitude.interpolate({
                inputRange: [0, 1],
                outputRange: [mid, mid - WAVE_HEIGHT],
              });
              const trough = amplitude.interpolate({
                inputRange: [0, 1],
                outputRange: [mid, mid + WAVE_HEIGHT],
              });
              const half = WAVELENGTH / 2;
              cx.clearRect(0, 0, size.width, size.height);
              cx.beginPath();
              cx.moveTo(0, mid);
              for (let i = 0; i * half < size.width; i++) {
                cx.quadraticCurveTo((i + 0.5) * half, i % 2 ? trough : crest, (i + 1) * half, mid);
              }
              cx.strokeStyle = activeMatugen().primary;
              cx.lineWidth = STROKE;
              cx.lineCap = "round";
              cx.stroke();
            }}
          />
        </View>
        <View
          style={{
            position: "absolute",
            left: restStart(),
            right: 0,
            top: (HEIGHT - STROKE) / 2,
            height: STROKE,
            borderRadius: STROKE / 2,
            backgroundColor: "rgba(255, 255, 255, 0.24)",
            alignItems: "flex-end",
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          <View
            style={{
              width: STROKE,
              height: STROKE,
              borderRadius: STROKE / 2,
              backgroundColor: activeMatugen().primary,
            }}
          />
        </View>
        <Slider
          testID="np-progress"
          value={scrub() ?? handleValue()}
          min={0}
          max={total()}
          step={0.5}
          accessibilityLabel="Playback progress"
          onChange={(e) => scrub.set(Array.isArray(e.value) ? e.value[0] : e.value)}
          onChangeEnd={(e) => {
            seekTo(Array.isArray(e.value) ? e.value[0] : e.value);
            scrub.set(null);
          }}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: HEIGHT }}
          trackClass="justify-center cursor-pointer"
          trackStyle={{ height: HEIGHT }}
          indicatorStyle={{ height: STROKE, backgroundColor: "transparent" }}
          rangeStyle={{ backgroundColor: "transparent" }}
          thumbStyle={{
            width: HANDLE_WIDTH,
            height: 24,
            borderRadius: HANDLE_WIDTH / 2,
            backgroundColor: activeMatugen().primary,
          }}
        />
        <NudgePill x={handleX()} y={HEIGHT / 2} height={26} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {time(shown)}
        {time(duration)}
      </View>
    </View>
  );
}
