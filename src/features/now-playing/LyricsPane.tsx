import { Scroll, Text, View, computed, effect, reduceMotion } from "nsh";
import {
  WORD_LEAD_SECS,
  activeLineIndex,
  lineActivationTimes,
  lineEnd,
} from "../../core/services/lyrics";
import { activeMatugen, currentTrack, lyricTime, seekTo, settings } from "../../core/state";
import type { LyricLine, LyricWord } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";

const INTERLUDE_SECS = 4.0;
const HANDS_OFF_MS = 3500;
/** Where the active line rests, as a fraction of the viewport from its top. */
const ACTIVE_LINE_ANCHOR = 0.3;
const LINE_TRANSITION_MS = 240;
const LINE_EASE = "cubic-bezier(0.2, 0, 0, 1)";
const UNSUNG_ALPHA = 0.4;

type ScrollHandle = {
  scrollTo(options: { x?: number; y?: number; animated?: boolean }): void;
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function InterludeDots(props: { progress: number; stacked: boolean }) {
  const dotSize = props.stacked ? 8.5 : 11;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: props.stacked ? 7 : 10,
        paddingVertical: 6,
      }}
    >
      {[0, 1, 2].map((i) => {
        // Steps coarse enough that a dot only restyles when the change shows
        const lit = computed(() => Math.round(clamp01(props.progress * 3 - i) * 20) / 20);
        return (
          <View
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: "#f4f2f7",
              opacity: 0.3 + lit() * 0.62,
              transform: [{ scale: 0.94 + lit() * 0.12 }],
              transitionProperty: "opacity, transform",
              transitionDuration: "180ms",
            }}
          />
        );
      })}
    </View>
  );
}

/** One word of the line being sung: a span, so filling it never moves the text around it. */
function SungWord(props: { word: LyricWord }) {
  // Rounded so that only the word being sung restyles each frame, not the whole line
  const fill = computed(() => {
    const { start, end } = props.word;
    const t = lyricTime() + WORD_LEAD_SECS;
    return Math.round(clamp01((t - start) / Math.max(0.05, end - start)) * 40) / 40;
  });
  const singing = () => fill() > 0 && fill() < 1;
  return (
    <Text
      style={{
        color: `rgba(248, 246, 251, ${UNSUNG_ALPHA + fill() * (1 - UNSUNG_ALPHA)})`,
        textShadow:
          settings().lyricsBloom && singing() ? `0 0 18px ${activeMatugen().lyricGlow}` : "none",
      }}
    >
      {props.word.text + (props.word.spaceAfter ? " " : "")}
    </Text>
  );
}

export function LyricsPane(props: { stacked: boolean; winW: number; winH: number }) {
  const track = () => currentTrack();
  const lines = computed<LyricLine[]>(() =>
    settings().moduleLyrics ? (track().lyrics ?? []) : [],
  );
  const isSynced = computed(() => lines().some((l) => l.time >= 0));

  const baseFs = () =>
    props.stacked ? 26 : Math.round(Math.min(54, Math.max(30, props.winW * 0.0305)));
  const topPad = () => (props.stacked ? 30 : Math.round(props.winH * 0.24));
  const lineGap = () => (props.stacked ? 22 : Math.round(baseFs() * 0.72));

  const activations = computed(() => (isSynced() ? lineActivationTimes(lines()) : []));
  const activeIdx = computed(() => activeLineIndex(activations(), lyricTime()));

  let scrollEl: ScrollHandle | null = null;
  const lineYs = new Map<number, number>();
  let viewportH = props.winH || 680;
  let manualScrollUntil = 0;
  let lastLines = lines();
  let scrolledTo: { idx: number; y: number } | null = null;

  /** Brings the active line to its anchor; again if its place changed since. */
  const followActiveLine = () => {
    const idx = activeIdx();
    if (idx < 0 || !scrollEl || Date.now() < manualScrollUntil) return;
    const y = lineYs.get(idx);
    if (y === undefined) return;
    if (scrolledTo && scrolledTo.idx === idx && Math.abs(scrolledTo.y - y) < 1) return;
    // Opening mid-song starts at the line being sung instead of travelling to it
    const animated = scrolledTo !== null && !reduceMotion();
    scrolledTo = { idx, y };
    scrollEl.scrollTo({ y: Math.max(0, y - viewportH * ACTIVE_LINE_ANCHOR), animated });
  };

  effect(() => {
    const current = lines();
    if (current !== lastLines) {
      lastLines = current;
      lineYs.clear();
      manualScrollUntil = 0;
      scrolledTo = null;
      scrollEl?.scrollTo({ y: 0, animated: false });
    }
    activeIdx();
    followActiveLine();
  });

  const introProgress = () => {
    if (!isSynced() || activeIdx() >= 0) return null;
    const first = activations()[0];
    return first > 0 ? lyricTime() / first : null;
  };

  /** How far a long instrumental gap before line `idx` has played, while it plays. */
  const interludeProgress = (idx: number) => {
    if (idx <= 0 || idx !== activeIdx() + 1) return null;
    const list = lines();
    const from = lineEnd(list[idx - 1]) ?? list[idx - 1].time + 2.5;
    const gap = list[idx].time - from;
    if (gap < INTERLUDE_SECS) return null;
    const t = lyricTime();
    return t >= from ? (t - from) / gap : null;
  };

  return (
    <If
      when={lines().length > 0}
      else={
        <View
          testID="lyrics-empty"
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: props.stacked ? "center" : "flex-start",
            paddingTop: props.stacked ? 12 : Math.round(props.winH * 0.32),
            paddingHorizontal: 24,
          }}
        >
          <Text
            style={{
              color: "rgba(255,255,255,0.68)",
              fontSize: props.stacked ? 20 : 30,
              fontWeight: "600",
              textAlign: "center",
              letterSpacing: -0.5,
            }}
          >
            Pick a song to see its lyrics here.
          </Text>
        </View>
      }
    >
      <View
        style={{ flex: 1, position: "relative" }}
        onLayout={(e) => {
          if (e.bounds.size.height > 40) viewportH = e.bounds.size.height;
        }}
      >
        <Scroll
          ref={(el) => {
            scrollEl = el;
          }}
          testID="lyrics-list"
          scrollbar={false}
          onScrollDragStart={() => {
            manualScrollUntil = Date.now() + HANDS_OFF_MS;
          }}
          style={{ flex: 1 }}
          contentStyle={{
            paddingTop: topPad(),
            paddingBottom: props.stacked ? 160 : Math.round(props.winH * 0.45),
            paddingRight: props.stacked ? 8 : 34,
            gap: lineGap(),
          }}
        >
          {/* Only show a quiet note when lyrics are completely unsynced */}
          <If when={!isSynced() && Boolean(track().lyricsSource)}>
            <Text
              style={{
                color: "rgba(255,255,255,0.44)",
                fontSize: 11,
                fontWeight: "600",
                letterSpacing: 0.7,
              }}
            >
              PLAIN LYRICS · UNSYNCED
            </Text>
          </If>

          <If when={introProgress() !== null}>
            <InterludeDots progress={introProgress() ?? 0} stacked={props.stacked} />
          </If>

          <Each of={lines()} key={(l) => `${l.time}-${l.isBacking ? "b" : "m"}-${l.text}`}>
            {(line, idx) => {
              // Lines after the active one are positive; unsynced lines have no distance
              const offset = computed(() =>
                isSynced() ? idx() - Math.max(0, activeIdx()) : Number.NaN,
              );
              const active = computed(() => isSynced() && idx() === activeIdx());
              const backing = () => Boolean(line().isBacking);

              // Depth-of-field blur, capped so distant lines share one cheap radius
              const blur = () => {
                const d = Math.abs(offset());
                if (!(d > 0)) return "none";
                return d === 1 ? "blur(2px)" : d === 2 ? "blur(4.2px)" : "blur(6px)";
              };
              const opacity = () => {
                const d = offset();
                if (Number.isNaN(d)) return 0.88;
                if (active()) return backing() ? 0.84 : 0.96;
                if (d < 0) return d === -1 ? 0.42 : 0.22;
                if (d <= 1) return backing() ? 0.46 : 0.62;
                return d === 2 ? 0.38 : 0.22;
              };
              const fontSize = () => Math.round(baseFs() * (backing() ? 0.66 : 1));
              const words = () => (active() ? (line().words ?? []) : []);
              const gapProgress = () => interludeProgress(idx());

              return (
                <View
                  onLayout={(e) => {
                    lineYs.set(idx(), e.bounds.origin.y);
                    if (idx() === activeIdx()) followActiveLine();
                  }}
                  style={{ gap: 12, marginTop: backing() ? -Math.round(lineGap() * 0.45) : 0 }}
                >
                  <If when={gapProgress() !== null}>
                    <InterludeDots progress={gapProgress() ?? 0} stacked={props.stacked} />
                  </If>
                  <View
                    role="button"
                    onPress={() => {
                      if (line().time < 0) return;
                      manualScrollUntil = 0;
                      seekTo(line().time);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "baseline",
                      gap: 14,
                      cursor: line().time >= 0 ? "pointer" : "default",
                      opacity: opacity(),
                      filter: blur(),
                      // Emphasis scales the drawn line: a font size change would lay it out again
                      transformOrigin: "left center",
                      transform: [{ scale: active() || !isSynced() ? 1 : 0.95 }],
                      transitionProperty: "opacity, transform",
                      transitionDuration: `${LINE_TRANSITION_MS}ms`,
                      transitionTimingFunction: LINE_EASE,
                    }}
                  >
                    <If when={settings().showTimestamps && line().time >= 0}>
                      <Text
                        style={{
                          color: active() ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.34)",
                          fontSize: 10.5,
                          width: 32,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {formatTime(line().time)}
                      </Text>
                    </If>
                    <Text
                      style={{
                        flex: 1,
                        color: "#f4f2f7",
                        fontSize: fontSize(),
                        fontWeight: backing() ? "600" : isSynced() ? "700" : "500",
                        lineHeight: Math.round(fontSize() * 1.16),
                        letterSpacing: backing() ? -0.4 : -1.1,
                      }}
                    >
                      <If when={words().length > 0} else={line().text}>
                        <Each of={words()} key={(w, wi) => `${wi}-${w.start}-${w.text}`}>
                          {(word) => <SungWord word={word()} />}
                        </Each>
                      </If>
                    </Text>
                  </View>
                </View>
              );
            }}
          </Each>
        </Scroll>
      </View>
    </If>
  );
}
