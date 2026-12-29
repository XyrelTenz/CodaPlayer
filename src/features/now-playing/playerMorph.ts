import {
  Animated,
  Easing,
  LayoutAnimation,
  batch,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  untracked,
  windowSize,
} from "nsh";
import { EASE_EMPHASIZED, EASE_IN_EXIT, SPRING_POP, SPRING_SPATIAL } from "../../core/motion";
import {
  MINI_PLAYER_GAP,
  TAB_BAR_HEIGHT,
  TAB_BAR_MARGIN,
  closePlayerMenus,
  dismissPlayer,
  isMobile,
  nowPlayingOpen,
  nowPlayingPanelOpen,
  playerStarted,
  tabBarWidth,
} from "../../core/state";

/*
 * The pill opening into Now Playing, one native timeline from the press:
 *
 *    0ms  pill squeezes to a bead at its own height, contents fade, color turns tonal
 *  150ms  the bead is swapped for the flower, drawn as the same circle
 *  150ms  it falls to the center, growing petals and turning as it goes
 *  270ms  still falling, it blooms past every corner, deepening to the player's surface
 *  430ms  the player fades in over the bloom and its content rises into place
 *  640ms  done
 */
const SQUEEZE_MS = 170;
const HANDOFF_MS = 150;
const FALL_MS = 260;
const BLOOM_DELAY_MS = 270;
const BLOOM_MS = 330;
const REVEAL_DELAY_MS = 430;
const REVEAL_MS = 170;
const CLOSE_MS = 180;

/*
 * In the mobile view the pill itself grows into the player: its edges run out to the window's,
 * its cover travels to the large one's place, and the rest of the player comes into view on it.
 * All of it follows one value, how far open the player is, which a spring moves, or the finger
 * that pulls the player down or the pill up.
 */
/** Its pace, as an angular speed; a faster finger raises it, up to the other. Never bouncing. */
const SETTLE_PACE = (2 * Math.PI) / 0.46;
const MOST_PACE = 42;
/** Let go at this speed, it goes the way the finger went; slower, past this distance. */
const RELEASE_FLICK = 300;
const RELEASE_AT = 36;
/** The pill pulled down this far is put away, and the music with it. */
const DISMISS_AT = 48;
/** What moves is drawn once where it starts, for its transition to start from. */
const FIRST_FRAME_MS = 20;
const CONTENT_RISE = 28;
/** Let go farther down than this, or flicked, the player closes; otherwise it goes back up. */
const CLOSE_AT = 140;
const FLICK = 450;
/** The rest of the way down, at the speed it was let go. */
const SPRING_AWAY = { stiffness: 240, damping: 32, mass: 1 } as const;

/**
 * The flower's box, and how far its outline reaches from the center. Under 256 points the
 * canvas stays one texture: larger ones are tiled, and the seams show as it scales.
 */
export const FLOWER_SIZE = 250;
export const FLOWER_DIMPLE_RADIUS = FLOWER_SIZE * 0.35;
export const FLOWER_PETAL_RADIUS = FLOWER_SIZE * 0.42;

const FALL_EASE = Easing.bezier(0.3, 0, 0.1, 1);
const BLOOM_EASE = Easing.bezier(0.45, 0, 0.2, 1);

/** The pill's cover on top of the tab bar, and how far in from its left end. */
export const DOCKED_COVER = 44;
export const PILL_PADDING = 6;

/** Where the pill rests, by window width: on top of the tab bar in the mobile view. */
export function pillMetrics() {
  const w = windowSize().width || 1280;
  const h = windowSize().height || 760;
  const docked = isMobile();
  const medium = !docked && w < 900;
  const width = docked ? tabBarWidth() : medium ? 380 : 468;
  const height = docked ? 56 : 48;
  const top = docked ? h - TAB_BAR_MARGIN - TAB_BAR_HEIGHT - MINI_PLAYER_GAP - height : 10;
  return { docked, medium, width, height, top };
}

/** Whether the pill is squeezed to a bead, which LayoutAnimation animates. */
export const pillSqueezed = signal(false);
/** Whether the pill takes part at all: not before a song is played, nor behind an open player. */
export const pillShown = signal(false);
/** Whether the player is on screen, its exit included. */
export const playerMounted = signal(false);

export const pillOpacity = createAnimatedValue(1);
export const pillContentOpacity = createAnimatedValue(1);
export const pillScale = createAnimatedValue(1);
/** 0: the resting pill's color, 1: the track's tonal color. */
export const pillTint = createAnimatedValue(0);

export const scrimOpacity = createAnimatedValue(0);
export const flowerOpacity = createAnimatedValue(0);
export const flowerY = createAnimatedValue(0);
export const flowerScale = createAnimatedValue(1);
export const flowerTurn = createAnimatedValue(0);
/** 0: a circle, 1: six petals. */
export const flowerPetals = createAnimatedValue(0);
/** 0: the pill's tonal color, 1: the player's surface, so the bloom never flashes. */
export const flowerDepth = createAnimatedValue(0);

export const sheetOpacity = createAnimatedValue(0);
/**
 * How far the player's content is from its place. It only ever moves: scaling a surface this
 * large draws all of it again at each size, which costs frames.
 */
export const contentY = createAnimatedValue(0);

/** Whether the pill is on its way into the player or back, or held between the two. */
export const pillGrows = signal(false);
/** Whether its cover travels: not while lyrics or the queue are where the large one would be. */
export const coverTravels = signal(false);
/** 0: the pill, 1: the player. */
export const openness = createAnimatedValue(0);
/** The same for the edges, which only transitions can move: where they are going to. */
export const edgesAt = signal(0);
/** Whether a finger has it, which the edges then follow at once. */
export const isHeld = signal(false);
const pace = signal(SETTLE_PACE);
export const settleCurve = () => `spring(${Math.round(pace() ** 2)}, ${(pace() * 2).toFixed(1)})` as const;

/** The player's own content, on the grown pill. */
export const revealed = openness.interpolate({ inputRange: [0.25, 0.85], outputRange: [0, 1] });
/** 1: the grown pill still has the pill's color, 0: the player's backdrop. */
export const pillCoat = openness.interpolate({ inputRange: [0, 0.35], outputRange: [1, 0] });
/** The pill's contents and the tab bar, gone before the player's content comes. */
export const restingOpacity = openness.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0] });
/** How far the pill is pulled down, away. */
export const pillPull = createAnimatedValue(0);

/** How far the player is pulled down; the drag itself drives it. */
export const dragY = createAnimatedValue(0);
export const isPulled = signal(false);
/** The grab line without a pull: -1 as the player comes up, 0 at rest, 1 as it goes down. */
export const gripBend = createAnimatedValue(0);

let thrown: { velocity: number } | null = null;

let running: { stop(): void } | null = null;
let runId = 0;

function rest(open: boolean) {
  pillSqueezed.set(false);
  pillShown.set(!open && playerStarted());
  playerMounted.set(open);
  pillOpacity.set(open ? 0 : 1);
  pillContentOpacity.set(open ? 0 : 1);
  pillScale.set(1);
  pillTint.set(0);
  scrimOpacity.set(0);
  flowerOpacity.set(0);
  sheetOpacity.set(open ? 1 : 0);
  contentY.set(0);
  dragY.set(0);
  isPulled.set(false);
  gripBend.set(0);
  pillGrows.set(false);
  coverTravels.set(false);
  isHeld.set(false);
  edgesAt.set(open ? 1 : 0);
  openness.set(open ? 1 : 0);
  pace.set(SETTLE_PACE);
  pillPull.set(0);
}

export function pickUp() {
  if (!nowPlayingOpen()) return;
  closePlayerMenus();
  isPulled.set(true);
}

export function letGo(distance: number, velocity: number, cancelled: boolean) {
  if (!nowPlayingOpen()) return;
  const isFlicked = velocity > FLICK;
  const isFarDown = distance > CLOSE_AT && velocity > -FLICK;
  const closes = !cancelled && distance > 0 && (isFlicked || isFarDown);
  if (closes) {
    thrown = { velocity: Math.max(0, velocity) };
    nowPlayingOpen.set(false);
    return;
  }
  Animated.spring(dragY, { toValue: 0, velocity, ...SPRING_SPATIAL }).start(({ finished }) => {
    if (finished) isPulled.set(false);
  });
}

function play(id: number, animation: ReturnType<typeof Animated.parallel>, done: () => void) {
  running = animation;
  animation.start(({ finished }) => {
    if (!finished || id !== runId) return;
    running = null;
    done();
  });
}

/** Has pill and player drawn as one, at the end it leaves from. */
function stage(isOpen: boolean) {
  if (pillGrows()) return;
  batch(() => {
    rest(isOpen);
    coverTravels.set(!nowPlayingPanelOpen());
    pillShown.set(true);
    pillOpacity.set(1);
    pillContentOpacity.set(1);
    playerMounted.set(true);
    sheetOpacity.set(1);
    pillGrows.set(true);
  });
}

/** Goes on to one end from wherever it is. */
function travel(id: number, toOpen: boolean) {
  const isFresh = !pillGrows();
  stage(!toOpen);
  if (isFresh && toOpen) gripBend.set(-1);
  setTimeout(() => {
    if (id !== runId) return;
    batch(() => {
      isHeld.set(false);
      edgesAt.set(toOpen ? 1 : 0);
    });
    play(
      id,
      Animated.parallel([
        Animated.spring(openness, {
          toValue: toOpen ? 1 : 0,
          stiffness: Math.round(pace() ** 2),
          damping: pace() * 2,
          mass: 1,
        }),
        Animated.spring(dragY, { toValue: 0, ...SPRING_SPATIAL }),
        Animated.spring(gripBend, { toValue: 0, ...SPRING_POP }),
      ]),
      () => rest(toOpen),
    );
  }, FIRST_FRAME_MS);
}

/** Without a move for this long, the finger rests: it is told the speed of its last move still. */
const RESTS_AFTER_MS = 90;

let grab: { from: number | null; dy: number; movedAt: number } | null = null;

function follow() {
  if (!grab || grab.from === null) return;
  const at = Math.min(1, Math.max(0, grab.from - grab.dy / pillMetrics().top));
  openness.set(at);
  edgesAt.set(at);
}

/** A finger takes the player, or the pill, from where it is. */
export function take() {
  const isOpen = nowPlayingOpen();
  const taken = { from: null as number | null, dy: 0, movedAt: Date.now() };
  grab = taken;
  runId++;
  running?.stop();
  running = null;
  closePlayerMenus();
  if (!isOpen) nowPlayingPanelOpen.set(false);
  stage(isOpen);
  openness.stop().then(({ value }) => {
    taken.from = value;
    if (grab !== taken) return;
    batch(() => {
      isHeld.set(true);
      follow();
    });
  });
}

export function pullTo(dy: number) {
  if (!grab) return;
  grab.dy = dy;
  grab.movedAt = Date.now();
  // The line bends with it; the pill has none
  if (nowPlayingOpen()) dragY.set(dy);
  follow();
}

export function release(dy: number, lastVelocity: number, cancelled: boolean) {
  if (!grab) return;
  const velocity = Date.now() - grab.movedAt > RESTS_AFTER_MS ? 0 : lastVelocity;
  const at = Math.min(1, Math.max(0, (grab.from ?? 1) - dy / pillMetrics().top));
  grab = null;
  const wasOpen = nowPlayingOpen();
  // The way it is taken: down from the player, up from the pill
  const along = wasOpen ? dy : -dy;
  const speed = wasOpen ? velocity : -velocity;
  const isLeaving =
    !cancelled && (speed > RELEASE_FLICK || (along > RELEASE_AT && speed > -RELEASE_FLICK));
  const toOpen = isLeaving ? !wasOpen : wasOpen;
  const left = Math.abs((toOpen ? 1 : 0) - at) * pillMetrics().top;
  const toward = toOpen ? -velocity : velocity;
  pace.set(Math.min(MOST_PACE, Math.max(SETTLE_PACE, left > 1 ? toward / left : 0)));
  if (toOpen !== wasOpen) nowPlayingOpen.set(toOpen);
  else if (reduceMotion()) rest(toOpen);
  else travel(++runId, toOpen);
}

/** The pill follows a pull down with some resistance; far enough, it is gone. */
export function pullAway(dy: number): boolean {
  if (dy < DISMISS_AT) {
    pillPull.set(Math.max(0, dy) * 0.6);
    return false;
  }
  play(
    ++runId,
    Animated.parallel([
      Animated.timing(pillPull, { toValue: 150, duration: 200, easing: EASE_IN_EXIT }),
      Animated.timing(pillOpacity, { toValue: 0, duration: 180, easing: EASE_IN_EXIT }),
    ]),
    () => {
      dismissPlayer();
      rest(false);
    },
  );
  return true;
}

export function pullBack() {
  Animated.spring(pillPull, { toValue: 0, ...SPRING_SPATIAL }).start();
}

function open(id: number) {
  const pill = pillMetrics();
  if (pill.docked) {
    travel(id, true);
    return;
  }
  const { width, height } = windowSize();
  const bead = pill.height / 2 / FLOWER_DIMPLE_RADIUS;
  // Past all four corners even at the dimples between petals
  const cover = (Math.hypot(width, height) / 2 / FLOWER_DIMPLE_RADIUS) * 1.06;

  rest(false);
  playerMounted.set(true);
  contentY.set(CONTENT_RISE);
  flowerY.set(pill.top + pill.height / 2 - height / 2);
  flowerScale.set(bead);
  flowerTurn.set(0);
  flowerPetals.set(0);
  flowerDepth.set(0);
  gripBend.set(-1);

  LayoutAnimation.configureNext({
    duration: SQUEEZE_MS,
    update: { type: "bezier", bezier: [0.3, 0, 0.1, 1] },
  });
  pillSqueezed.set(true);

  const at = (
    delay: number,
    value: typeof flowerY,
    toValue: number,
    duration: number,
    easing = EASE_EMPHASIZED,
  ) => Animated.timing(value, { toValue, duration, easing, delay });

  play(
    id,
    Animated.parallel([
      at(0, pillContentOpacity, 0, 80, EASE_IN_EXIT),
      at(0, pillTint, 1, HANDOFF_MS),
      at(0, scrimOpacity, 0.92, 260),
      at(HANDOFF_MS, flowerOpacity, 1, 1),
      at(HANDOFF_MS + 16, pillOpacity, 0, 1),
      at(HANDOFF_MS, flowerY, 0, FALL_MS, FALL_EASE),
      at(HANDOFF_MS + 20, flowerPetals, 1, FALL_MS),
      at(HANDOFF_MS, flowerTurn, 150, BLOOM_DELAY_MS + BLOOM_MS - HANDOFF_MS, FALL_EASE),
      at(BLOOM_DELAY_MS, flowerDepth, 1, BLOOM_MS - 90, Easing.linear),
      Animated.sequence([
        at(HANDOFF_MS, flowerScale, bead * 2.4, BLOOM_DELAY_MS - HANDOFF_MS, Easing.linear),
        at(0, flowerScale, cover, BLOOM_MS, BLOOM_EASE),
      ]),
      at(REVEAL_DELAY_MS, sheetOpacity, 1, REVEAL_MS),
      Animated.sequence([
        Animated.delay(REVEAL_DELAY_MS),
        Animated.spring(contentY, { toValue: 0, ...SPRING_SPATIAL }),
      ]),
      Animated.sequence([
        Animated.delay(REVEAL_DELAY_MS + REVEAL_MS),
        Animated.spring(gripBend, { toValue: 0, ...SPRING_POP }),
      ]),
    ]),
    () => rest(true),
  );
}

function close(id: number) {
  if (pillMetrics().docked) {
    travel(id, false);
    return;
  }
  pillSqueezed.set(false);
  pillShown.set(true);
  pillTint.set(0);
  scrimOpacity.set(0);
  flowerOpacity.set(0);
  pillScale.set(0.88);

  const throwing = thrown;
  thrown = null;
  // Pulled down, the player goes on down; otherwise it slips back toward the pill. Either way
  // the pill springs up to meet it
  const leaves = throwing
    ? [
        Animated.spring(dragY, {
          toValue: windowSize().height,
          velocity: throwing.velocity,
          ...SPRING_AWAY,
        }),
      ]
    : [
        Animated.timing(sheetOpacity, { toValue: 0, duration: CLOSE_MS, easing: EASE_IN_EXIT }),
        Animated.timing(contentY, {
          toValue: -CONTENT_RISE,
          duration: CLOSE_MS,
          easing: EASE_IN_EXIT,
        }),
        Animated.timing(gripBend, { toValue: 1, duration: 120 }),
      ];
  play(
    id,
    Animated.parallel([
      ...leaves,
      Animated.timing(pillOpacity, { toValue: 1, duration: 120, delay: 60 }),
      Animated.timing(pillContentOpacity, { toValue: 1, duration: 140, delay: 80 }),
      Animated.sequence([
        Animated.delay(60),
        Animated.spring(pillScale, { toValue: 1, ...SPRING_SPATIAL }),
      ]),
    ]),
    () => rest(false),
  );
}

/** The pill arriving with the first song. */
function appear(id: number) {
  rest(false);
  pillOpacity.set(0);
  pillScale.set(0.94);
  play(
    id,
    Animated.parallel([
      Animated.timing(pillOpacity, { toValue: 1, duration: 160, easing: EASE_EMPHASIZED }),
      Animated.spring(pillScale, { toValue: 1, ...SPRING_SPATIAL }),
    ]),
    () => rest(false),
  );
}

/** Plays the morph as `nowPlayingOpen` changes; a change mid-way takes over from where it is. */
export function usePlayerMorph() {
  let lastOpen = nowPlayingOpen();
  let started = playerStarted();
  rest(lastOpen);
  effect(() => {
    const next = nowPlayingOpen();
    const arrives = playerStarted() && !started;
    if (!playerStarted()) started = false;
    if (next === lastOpen && !arrives) return;
    started ||= arrives;
    const moves = next !== lastOpen;
    lastOpen = next;
    untracked(() => {
      const id = ++runId;
      running?.stop();
      running = null;
      if (reduceMotion()) rest(next);
      else if (!moves) appear(id);
      else if (next) open(id);
      else close(id);
    });
  });
}
