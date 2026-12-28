import { Scroll, Text, View, computed, effect, reduceMotion, type TextStyle } from "nsh";
import {
  WORD_LEAD_SECS,
  activeLineIndex,
  lineActivationTimes,
  lineEnd,
  progressBetween,
  syllables,
  timedWords,
} from "../../core/services/lyrics";
import { activeMatugen, currentTrack, lyricTime, seekTo, settings } from "../../core/state";
import type { LyricLine, LyricWord } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { Icon } from "../../shared/components/Icons";
import { Sweep } from "./Sweep";

const INTERLUDE_SECS = 4.0;
const HANDS_OFF_MS = 3500;
/** Where the active line rests, as a fraction of the viewport from its top. */
const ACTIVE_LINE_ANCHOR = 0.3;
const LINE_TRANSITION_MS = 240;
const LINE_EASE = "cubic-bezier(0.2, 0, 0, 1)";
const SUNG_COLOR = "#f8f6fb";
const UNSUNG_COLOR = "rgba(248, 246, 251, 0.42)";
const RTL_RE = /[\u0590-\u08ff]/;

type ScrollHandle = {
  scrollTo(options: { x?: number; y?: number; animated?: boolean }): void;
};

const NOTES = [0, 1, 2];

/** Three notes that fill one after the other while nothing is sung. */
function InterludeNotes(props: { progress: number; stacked: boolean }) {
  const size = () => (props.stacked ? 22 : 30);
  return (
    <View
      testID="lyrics-interlude"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: props.stacked ? 10 : 14,
        paddingVertical: 4,
      }}
    >
      {NOTES.map((i) => (
        <Sweep
          fill={progressBetween(i, i + 1, props.progress * NOTES.length)}
          lift={size() * 0.22}
          dim={() => <Icon name="note" size={size()} color={UNSUNG_COLOR} />}
          lit={() => <Icon name="note" size={size()} color={SUNG_COLOR} />}
        />
      ))}
    </View>
  );
}

/** A hop lasts about as long as its syllable, but never so short that it twitches. */
const hopMs = (sung: LyricWord) =>
  Math.max(340, Math.min(620, (sung.end - sung.start) * 1000 + 160));

/** One syllable of the line being sung, lit as far as it has been sung. */
function SungSyllable(props: { word: LyricWord; style: TextStyle; lift: number; rtl: boolean }) {
  const fill = computed(() =>
    progressBetween(props.word.start, props.word.end, lyricTime() + WORD_LEAD_SECS),
  );
  const glow = computed(() => settings().lyricsBloom && fill() > 0 && fill() < 1);
  return (
    <Sweep
      fill={fill()}
      lift={props.lift}
      hopMs={hopMs(props.word)}
      rtl={props.rtl}
      // The glow belongs to the layer that is not masked, which would cut it off at the word's box
      dim={() => (
        <Text
          style={[
            props.style,
            {
              color: UNSUNG_COLOR,
              textShadow: glow() ? `0 0 18px ${activeMatugen().lyricGlow}` : "none",
            },
          ]}
        >
          {props.word.text}
        </Text>
      )}
      lit={() => <Text style={[props.style, { color: SUNG_COLOR }]}>{props.word.text}</Text>}
    />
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
            <InterludeNotes progress={introProgress() ?? 0} stacked={props.stacked} />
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
              const words = computed(() =>
                isSynced() ? timedWords(line(), lines()[idx() + 1]) : [],
              );
              const rtl = () => RTL_RE.test(line().text);
              const textStyle = (): TextStyle => ({
                color: "#f4f2f7",
                fontSize: fontSize(),
                fontWeight: backing() ? "600" : isSynced() ? "700" : "500",
                lineHeight: Math.round(fontSize() * 1.16),
                letterSpacing: backing() ? -0.4 : -1.1,
              });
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
                    <InterludeNotes progress={gapProgress() ?? 0} stacked={props.stacked} />
                  </If>
                  <View
                    role="button"
                    accessibilityLabel={line().text}
                    onPress={() => {
                      if (line().time < 0) return;
                      manualScrollUntil = 0;
                      seekTo(line().time);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: settings().showTimestamps ? "baseline" : "stretch",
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
                    {/* Words are laid out alike sung or not, so lighting a line never moves it */}
                    <If
                      when={words().length > 0}
                      else={<Text style={[textStyle(), { flex: 1 }]}>{line().text}</Text>}
                    >
                      <View
                        style={{
                          flex: 1,
                          flexDirection: rtl() ? "row-reverse" : "row",
                          flexWrap: "wrap",
                        }}
                      >
                        <Each of={words()} key={(w, wi) => `${wi}-${w.start}-${w.text}`}>
                          {(word) => (
                            <View
                              style={{
                                flexDirection: "row",
                                [rtl() ? "marginLeft" : "marginRight"]: word().spaceAfter
                                  ? Math.round(fontSize() * 0.22)
                                  : 0,
                              }}
                            >
                              <Each of={syllables(word())} key={(s, si) => `${si}-${s.text}`}>
                                {(syllable) => (
                                  <If
                                    when={active()}
                                    else={<Text style={textStyle()}>{syllable().text}</Text>}
                                  >
                                    <SungSyllable
                                      word={syllable()}
                                      style={textStyle()}
                                      lift={fontSize() * 0.11}
                                      rtl={rtl()}
                                    />
                                  </If>
                                )}
                              </Each>
                            </View>
                          )}
                        </Each>
                      </View>
                    </If>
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
