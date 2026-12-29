import {
  Animated,
  Scroll,
  Text,
  View,
  computed,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  type TextStyle,
} from "nsh";
import {
  WORD_LEAD_SECS,
  activeLineIndex,
  lineActivationTimes,
  lineEnd,
  progressBetween,
  timedWords,
} from "../../core/services/lyrics";
import { activeMatugen, currentTrack, lyricTime, nudged, seekTo, settings } from "../../core/state";
import type { LyricLine, LyricWord } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { Icon } from "../../shared/components/Icons";
import { Sweep } from "./Sweep";
import { createLyricsFlow } from "./lyricsFlow";

const INTERLUDE_SECS = 4.0;
const HANDS_OFF_MS = 3500;
/** Where the active line rests, as a fraction of the viewport from its top. */
const ACTIVE_LINE_ANCHOR = 0.3;
/** A far seek slides in by at most this fraction of the viewport. */
const FARTHEST_SLIDE = 0.5;
/** The line being sung swells into place, a touch past its size. */
const LINE_SPRING = "spring(210, 17)";
const NOTE_STAGGER_MS = 70;
const NOTE_SPRING = { stiffness: 260, damping: 17.7, mass: 1 } as const;
const SUNG_COLOR = "#f8f6fb";
const UNSUNG_COLOR = "rgba(248, 246, 251, 0.42)";
const RTL_RE = /[\u0590-\u08ff]/;

/** Where a row is in the list, and where its line starts in it, below the notes of a gap. */
type RowPlace = { idx: () => number; y?: number; inset?: number };

type ScrollHandle = {
  scrollTo(options: { x?: number; y?: number; animated?: boolean }): void;
};

const NOTES = [0, 1, 2];

/**
 * Three notes that fill one after the other while nothing is sung. Their room stays when they
 * are gone, so the lines around them never jump.
 */
function InterludeNotes(props: { progress: number | null; stacked: boolean }) {
  const size = () => (props.stacked ? 22 : 30);
  const shown = computed(() => props.progress !== null);
  const pops = NOTES.map(() => createAnimatedValue(0));
  effect(() => {
    if (reduceMotion()) {
      for (const pop of pops) pop.set(shown() ? 1 : 0);
      return;
    }
    Animated.stagger(
      shown() ? NOTE_STAGGER_MS : 0,
      pops.map((pop) =>
        shown()
          ? Animated.spring(pop, { toValue: 1, ...NOTE_SPRING })
          : Animated.timing(pop, { toValue: 0, duration: 160 }),
      ),
    ).start();
  });
  return (
    <View
      testID={shown() ? "lyrics-interlude" : undefined}
      accessibilityElementsHidden
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: props.stacked ? 10 : 14,
        paddingVertical: 4,
      }}
    >
      {NOTES.map((i) => (
        <View
          style={{
            opacity: pops[i].interpolate({
              inputRange: [0, 0.6],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            transform: [
              { scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            ],
          }}
        >
          <Sweep
            fill={progressBetween(i, i + 1, (props.progress ?? 1) * NOTES.length)}
            dim={() => <Icon name="note" size={size()} color={UNSUNG_COLOR} />}
            lit={() => <Icon name="note" size={size()} color={SUNG_COLOR} />}
          />
        </View>
      ))}
    </View>
  );
}

/** One word of the line being sung, lit as far as it has been sung. */
function SungWord(props: { word: LyricWord; style: TextStyle; rtl: boolean }) {
  const fill = computed(() =>
    progressBetween(props.word.start, props.word.end, lyricTime() + WORD_LEAD_SECS),
  );
  const glow = computed(() => settings().lyricsBloom && fill() > 0 && fill() < 1);
  return (
    <Sweep
      fill={fill()}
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
  const lineGap = () => (props.stacked ? 22 : Math.round(baseFs() * 0.72));

  const activations = computed(() => (isSynced() ? lineActivationTimes(lines()) : []));
  const activeIdx = computed(() => activeLineIndex(activations(), lyricTime()));

  let scrollEl: ScrollHandle | null = null;
  // Kept by the rows themselves: the same lyrics arriving again lay nothing out, so a row
  // would never tell its place a second time
  const rows = new Set<RowPlace>();
  const viewportH = signal(props.winH || 680);
  const flow = createLyricsFlow();
  let manualScrollUntil = 0;
  let lastLines = lines();
  let lastTrackId = track().id;
  let scrollY = 0;
  let scrolledTo: { idx: number; y: number } | null = null;

  /** Brings the active line to its anchor; again if its place changed since. */
  const followActiveLine = () => {
    const idx = activeIdx();
    if (idx < 0 || !scrollEl || Date.now() < manualScrollUntil) return;
    const row = [...rows].find((r) => r.idx() === idx);
    if (row?.y === undefined || row.inset === undefined) return;
    const y = row.y + row.inset;
    const target = Math.max(0, y - viewportH() * ACTIVE_LINE_ANCHOR);
    if (scrolledTo && scrolledTo.idx === idx && Math.abs(scrolledTo.y - target) < 1) return;
    // Opening mid-song starts at the line being sung, and a resized window keeps it in place
    const travels = scrolledTo !== null && scrolledTo.idx !== idx && !reduceMotion();
    if (travels) {
      const farthest = viewportH() * FARTHEST_SLIDE;
      flow.follow(target - scrollY, idx, farthest, nudged() !== 0);
    }
    scrolledTo = { idx, y: target };
    scrollY = target;
    scrollEl.scrollTo({ y: target, animated: false });
  };

  effect(() => {
    const current = lines();
    if (current !== lastLines) {
      lastLines = current;
      scrolledTo = null;
    }
    // Better lyrics of the same song replace the ones shown without starting over
    if (track().id !== lastTrackId) {
      lastTrackId = track().id;
      manualScrollUntil = 0;
      scrolledTo = null;
      scrollY = 0;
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

  /** The long instrumental gap before line `idx`, if there is one. */
  const interlude = (idx: number) => {
    if (idx <= 0 || !isSynced()) return null;
    const list = lines();
    const from = lineEnd(list[idx - 1]) ?? list[idx - 1].time + 2.5;
    const length = list[idx].time - from;
    return length >= INTERLUDE_SECS ? { from, length } : null;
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
          if (e.bounds.size.height > 40) viewportH.set(e.bounds.size.height);
        }}
      >
        <Scroll
          ref={(el) => {
            scrollEl = el;
          }}
          testID="lyrics-list"
          scrollbar={false}
          onScroll={(e) => {
            scrollY = e.offset.y;
          }}
          onScrollDragStart={() => {
            manualScrollUntil = Date.now() + HANDS_OFF_MS;
          }}
          style={{ flex: 1 }}
          contentStyle={{
            // Room for the first and the last line to rest where every other does
            paddingTop: Math.round(viewportH() * ACTIVE_LINE_ANCHOR),
            paddingBottom: Math.round(viewportH() * (1 - ACTIVE_LINE_ANCHOR)),
            paddingRight: props.stacked ? 8 : 34,
            gap: lineGap(),
          }}
        >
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

          <If when={activations()[0] > 0}>
            <InterludeNotes progress={introProgress()} stacked={props.stacked} />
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
              const gap = computed(() => interlude(idx()));
              /** How far that gap has played, while it plays. */
              const gapProgress = () => {
                const rest = gap();
                if (!rest || idx() !== activeIdx() + 1 || lyricTime() < rest.from) return null;
                return (lyricTime() - rest.from) / rest.length;
              };
              const slide = flow.row(idx);
              const place: RowPlace = { idx };
              effect(() => {
                rows.add(place);
                return () => rows.delete(place);
              });

              return (
                <View
                  onLayout={(e) => {
                    place.y = e.bounds.origin.y;
                    if (idx() === activeIdx()) followActiveLine();
                  }}
                  style={{
                    gap: 12,
                    marginTop: backing() ? -Math.round(lineGap() * 0.45) : 0,
                    transform: [{ translateY: slide }],
                  }}
                >
                  <If when={gap() !== null}>
                    <InterludeNotes progress={gapProgress()} stacked={props.stacked} />
                  </If>
                  <View
                    testID={active() ? "lyrics-active" : undefined}
                    onLayout={(e) => {
                      place.inset = e.bounds.origin.y;
                      if (idx() === activeIdx()) followActiveLine();
                    }}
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
                      transform: [{ scale: active() || !isSynced() ? 1 : 0.93 }],
                      transitionProperty: "opacity, transform",
                      transitionTimingFunction: LINE_SPRING,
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
                                [rtl() ? "marginLeft" : "marginRight"]: word().spaceAfter
                                  ? Math.round(fontSize() * 0.22)
                                  : 0,
                              }}
                            >
                              <If
                                when={active()}
                                else={<Text style={textStyle()}>{word().text}</Text>}
                              >
                                <SungWord
                                  word={word()}
                                  style={textStyle()}
                                  rtl={rtl()}
                                />
                              </If>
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
