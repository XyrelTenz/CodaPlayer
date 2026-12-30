import {
  Scroll,
  Text,
  View,
  batch,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  untracked,
  type InputRef,
} from "nsh";
import { Input } from "nsh/base";
import { SPRING_SPATIAL, createPresence } from "../../core/motion";
import {
  MOBILE_EDGE,
  mobileFoot,
  mobileTop,
  activeSearchFilter,
  addSearchHistory,
  mostPlayedTracks,
  performOnlineSearch,
  playTrack,
  removeSearchHistory,
  scheduleOnlineSearch,
  searchHistory,
  searchOpen,
  searchQuery,
  showView,
  songsToTry,
} from "../../core/state";
import { Icon, type IconName } from "../../shared/components/Icons";
import { PageTitle, RoundButton, TrackLength, TrackRow } from "../../shared/components/Page";
import { GLASS } from "../../shared/glass";
import { GridTitle, MoodCards } from "./MoodCards";
import { FilterChip, LinkCard, isYoutubeLink } from "./parts";
import { SearchResults } from "./SearchResults";

const TITLE_HEIGHT = 62;
const FIELD_HEIGHT = 48;
const PROFILE_SIZE = 36;
/** What the profile takes from the field's row once it has come down beside it. */
const PROFILE_ROOM = PROFILE_SIZE + 12;
const HISTORY_SHOWN = 5;
/** Scrolled past the first, the title folds away; back above the second, it returns. */
const FOLDS_AT = 24;
const UNFOLDS_AT = 6;
const FOLD_SPRING = `spring(${SPRING_SPATIAL.stiffness}, ${SPRING_SPATIAL.damping})` as const;

function Glyph(props: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <RoundButton icon={props.icon} label={props.label} size={34} onPress={props.onPress} />
  );
}

function PastSearch(props: { term: string; onUse: (term: string) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", height: 48 }}>
      <View
        role="button"
        accessibilityLabel={`Search for ${props.term}`}
        onPress={() => {
          props.onUse(props.term);
          performOnlineSearch(props.term);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          height: "100%",
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          cursor: "pointer",
        }}
        activeStyle={{ opacity: 0.7 }}
      >
        <Icon name="clock" size={19} color={GLASS.icon} />
        <Text
          style={{
            flex: 1,
            color: GLASS.text,
            fontSize: 15,
            lineHeight: 21,
            fontWeight: "500",
            numberOfLines: 1,
          }}
        >
          {props.term}
        </Text>
      </View>
      <Glyph
        icon="close"
        label={`Remove ${props.term}`}
        onPress={() => removeSearchHistory(props.term)}
      />
      <Glyph
        icon="arrow-up-left"
        label={`Edit ${props.term}`}
        onPress={() => props.onUse(props.term)}
      />
    </View>
  );
}

/** Before a word is typed: what was looked for, and what is heard the most. */
function Suggestions(props: { onUse: (term: string) => void }) {
  const hasPlayed = () => mostPlayedTracks().length > 0;
  return (
    <View testID="search-suggestions" style={{ gap: 28 }}>
      <If when={searchHistory().length > 0}>
        <View>
          <GridTitle title="Search history" />
          <Each of={searchHistory().slice(0, HISTORY_SHOWN)} key={(term) => term}>
            {(term) => <PastSearch term={term()} onUse={props.onUse} />}
          </Each>
        </View>
      </If>
      <View>
        <GridTitle title={hasPlayed() ? "Played the most" : "Songs to try"} />
        <Each of={hasPlayed() ? mostPlayedTracks() : songsToTry()} key={(track) => track.id}>
          {(track) => (
            <TrackRow
              track={track()}
              subtitle={track().artist}
              onPress={() => playTrack(track().id)}
              trailing={<TrackLength track={track()} />}
            />
          )}
        </Each>
      </View>
    </View>
  );
}

/**
 * The search in the mobile view. The field in use glides to the top, over the title, and what
 * was looked for comes up under it in place of the moods; scrolling the moods folds the title
 * away too.
 */
export function PhoneSearch() {
  let input: InputRef | null = null;
  const isActive = () => searchOpen() || Boolean(activeSearchFilter());
  const isScrolled = signal(false);
  const isFolded = () => isActive() || isScrolled();
  const isEmpty = () => searchQuery().length === 0 && !activeSearchFilter();

  const presence = createPresence(isActive, { exitDuration: 260 });
  const active = createAnimatedValue(isActive() ? 1 : 0);
  const fold = createAnimatedValue(isFolded() ? 1 : 0);
  effect(() => {
    const to = isActive() ? 1 : 0;
    if (reduceMotion()) active.set(to);
    else active.spring(to, SPRING_SPATIAL);
  });
  effect(() => {
    const to = isFolded() ? 1 : 0;
    if (reduceMotion()) fold.set(to);
    else fold.spring(to, SPRING_SPATIAL);
  });

  // Opened from elsewhere, as by its tab, the field is ready to type in; come back to, it is not
  let wasOpen = searchOpen();
  effect(() => {
    const isOpen = searchOpen();
    if (isOpen && !wasOpen) untracked(() => input?.focus());
    wasOpen = isOpen;
  });

  const use = (term: string) => {
    batch(() => {
      searchQuery.set(term);
      activeSearchFilter.set(null);
      searchOpen.set(true);
    });
    scheduleOnlineSearch(term);
  };
  const leave = () => {
    input?.blur();
    batch(() => {
      searchOpen.set(false);
      activeSearchFilter.set(null);
    });
  };

  const lifts = fold.interpolate({ inputRange: [0, 1], outputRange: [0, -TITLE_HEIGHT] });

  return (
    <View testID="search-screen" style={{ flex: 1, backgroundColor: "#000000" }}>
      <View
        accessibilityElementsHidden={isActive()}
        style={{
          flex: 1,
          opacity: active.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          pointerEvents: isActive() ? "none" : "auto",
        }}
      >
        <Scroll
          testID="search-moods"
          style={{ flex: 1 }}
          onScroll={(e) => {
            const y = e.offset.y;
            if (y > FOLDS_AT) isScrolled.set(true);
            else if (y < UNFOLDS_AT) isScrolled.set(false);
          }}
          contentStyle={{
            paddingTop: mobileTop() + TITLE_HEIGHT + FIELD_HEIGHT + 32,
            paddingHorizontal: MOBILE_EDGE,
            paddingBottom: mobileFoot(),
          }}
        >
          <MoodCards />
        </Scroll>
      </View>

      <If when={presence.mounted()}>
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            pointerEvents: isActive() ? "auto" : "none",
            opacity: active,
            // Locked under the field on its way up
            transformOrigin: "center top",
            transform: [
              {
                translateY: active.interpolate({
                  inputRange: [0, 1],
                  outputRange: [TITLE_HEIGHT, 0],
                }),
              },
              { scale: active.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
            ],
          }}
        >
          <Scroll
            style={{ flex: 1 }}
            contentStyle={{
              paddingTop: mobileTop() + FIELD_HEIGHT + 24,
              paddingHorizontal: MOBILE_EDGE,
              paddingBottom: mobileFoot(),
              gap: 18,
            }}
          >
            <If when={!isEmpty()} else={<Suggestions onUse={use} />}>
              <LinkCard />
              <FilterChip />
              <If when={!isYoutubeLink()}>
                <SearchResults />
              </If>
            </If>
          </Scroll>
        </View>
      </If>

      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: mobileTop() + FIELD_HEIGHT + 28,
          backgroundImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.86) 55%, rgba(0,0,0,0.4) 82%, rgba(0,0,0,0) 100%)",
          opacity: fold,
          pointerEvents: "none",
        }}
      />

      <View
        style={{
          position: "absolute",
          top: mobileTop(),
          left: MOBILE_EDGE,
          height: TITLE_HEIGHT,
          justifyContent: "center",
          pointerEvents: "none",
          opacity: fold.interpolate({ inputRange: [0, 0.625, 1], outputRange: [1, 0, 0] }),
          transformOrigin: "left center",
          transform: [
            { translateY: lifts },
            { scale: fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }) },
          ],
        }}
      >
        <PageTitle title="Search" />
      </View>

      <View
        style={{
          position: "absolute",
          top: mobileTop() + TITLE_HEIGHT,
          left: MOBILE_EDGE,
          right: MOBILE_EDGE,
          height: FIELD_HEIGHT,
          transform: [{ translateY: lifts }],
        }}
      >
        <View
          onFocusIn={() => searchOpen.set(true)}
          style={{
            flex: 1,
            paddingLeft: isActive() ? 7 : 18,
            // Its end is cut off for the profile, not laid out again on every frame
            paddingRight: 7 + (isFolded() ? PROFILE_ROOM : 0),
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: isActive() ? "#1e1e21" : "#141416",
            clipPath: `inset(0px ${isFolded() ? PROFILE_ROOM : 0}px 0px 0px round ${FIELD_HEIGHT / 2}px)`,
            transitionProperty: reduceMotion() ? "none" : "clip-path, background-color",
            transitionTimingFunction: FOLD_SPRING,
          }}
        >
          <If when={isActive()}>
            <RoundButton
              testID="search-back"
              icon="arrow-left"
              label="Back to the moods"
              size={34}
              onPress={leave}
            />
          </If>
          <Input
            testID="search-input"
            ref={(node) => {
              input = node;
            }}
            value={searchQuery()}
            onChange={(e) => {
              searchQuery.set(e.value);
              if (e.value.trim()) activeSearchFilter.set(null);
              scheduleOnlineSearch(e.value);
            }}
            onSubmit={() => {
              const q = searchQuery();
              addSearchHistory(q);
              performOnlineSearch(q);
              input?.blur();
            }}
            placeholder="Search for tracks, albums, artists…"
            style={{
              flex: 1,
              color: "#ffffff",
              placeholderColor: "#77777d",
              fontSize: 15,
              height: 40,
            }}
          />
          <If when={!isEmpty()}>
            <RoundButton
              testID="search-clear"
              icon="close"
              label="Clear search"
              size={34}
              onPress={() => {
                use("");
                input?.focus();
              }}
            />
          </If>
        </View>
      </View>

      <View
        style={{
          position: "absolute",
          top: mobileTop() + (TITLE_HEIGHT - PROFILE_SIZE) / 2,
          right: MOBILE_EDGE,
          transform: [
            {
              translateY: fold.interpolate({
                inputRange: [0, 1],
                outputRange: [0, (FIELD_HEIGHT - TITLE_HEIGHT) / 2],
              }),
            },
          ],
        }}
      >
        <RoundButton
          testID="search-profile"
          icon="user"
          label="Profile"
          filled
          size={PROFILE_SIZE}
          onPress={() => showView("profile")}
        />
      </View>
    </View>
  );
}
