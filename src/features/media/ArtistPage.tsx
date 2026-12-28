import { Image, Scroll, Text, View, signal } from "nsh";
import { playAll, preloadOnHover } from "../../core/state";
import type { MediaItem, MediaPage } from "../../core/types/media";
import { MediaArt } from "../../shared/components/MediaArt";
import { MediaRow } from "../../shared/components/MediaRow";
import { SectionTitle, TrackRow } from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";
import {
  Arrive,
  BackButton,
  Facts,
  PlayButtons,
  Shelves,
  Waiting,
  bottomInset,
  contentOf,
  isNarrow,
  leftInset,
  rightInset,
} from "./parts";

const BANNER_HEIGHT = 500;

/** The newest record, a single before an album of the same year. */
function latestRelease(page: MediaPage): MediaItem | undefined {
  const year = (item: MediaItem) => Number(item.subtitle.match(/\b(?:19|20)\d\d\b/)?.[0] ?? 0);
  const age = (item: MediaItem) => year(item) * 2 + (item.label === "Album" ? 0 : 1);
  return page.shelves
    .flatMap((shelf) => shelf.items)
    .filter((item) => item.kind === "album" && year(item) > 0)
    .sort((a, b) => age(b) - age(a))[0];
}

function About(props: { text: string }) {
  const open = signal(false);
  return (
    <View
      role="button"
      accessibilityLabel={open() ? "Show less about the artist" : "Show more about the artist"}
      onPress={() => open.update((v) => !v)}
      style={[glassPane(26), { flex: isNarrow() ? undefined : 1, padding: 22, gap: 8, cursor: "pointer" }]}
      hoverStyle={{ backgroundColor: GLASS.fill }}
    >
      <Text style={{ color: GLASS.text, fontSize: 17, lineHeight: 24, fontWeight: "700" }}>About</Text>
      <Text
        style={{
          color: GLASS.textQuiet,
          fontSize: 14,
          lineHeight: 20,
          numberOfLines: open() ? undefined : 4,
        }}
      >
        {props.text}
      </Text>
    </View>
  );
}

export function ArtistPage(props: { item: MediaItem }) {
  const page = () => contentOf(props.item.id);

  return (
    <View testID="media-page" style={{ flex: 1, backgroundColor: "#000000" }}>
      <Scroll style={{ flex: 1 }} contentStyle={{ paddingBottom: bottomInset(), gap: 30 }}>
        <View style={{ height: isNarrow() ? 400 : BANNER_HEIGHT, justifyContent: "flex-end" }}>
          <If when={page()?.bannerUrl}>
            {(src) => (
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                <Image
                  src={src()}
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
                />
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundImage:
                      "linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.16) 26%, rgba(0,0,0,0.28) 48%, rgba(0,0,0,0.72) 76%, #000000 100%)",
                  }}
                />
              </View>
            )}
          </If>
          <View
            style={{
              paddingLeft: leftInset(),
              paddingRight: rightInset(),
              gap: 16,
            }}
          >
            <MediaArt item={props.item} size={isNarrow() ? 96 : 124} />
            <Arrive delay={60}>
              <View
                style={{
                  flexDirection: isNarrow() ? "column" : "row",
                  alignItems: isNarrow() ? "flex-start" : "flex-end",
                  justifyContent: "space-between",
                  gap: 16,
                }}
              >
                <View style={{ flexShrink: 1, minWidth: 0, gap: 4 }}>
                  <Text
                    style={{
                      color: GLASS.text,
                      fontSize: isNarrow() ? 34 : 50,
                      lineHeight: isNarrow() ? 40 : 56,
                      fontWeight: "700",
                      letterSpacing: -1.4,
                      numberOfLines: 1,
                    }}
                  >
                    {props.item.title}
                  </Text>
                  <Facts>{page()?.subtitle ?? props.item.subtitle}</Facts>
                </View>
                <PlayButtons tracks={page()?.tracks} />
              </View>
            </Arrive>
          </View>
        </View>

        <View style={{ paddingLeft: leftInset(), paddingRight: rightInset() }}>
          <If when={page()} else={<Waiting id={props.item.id} />}>
            {(content) => (
              <Arrive>
                <View style={{ gap: 34 }}>
                  <View style={{ flexDirection: isNarrow() ? "column" : "row", gap: 18 }}>
                    <If when={content().description}>{(text) => <About text={text()} />}</If>
                    <If when={latestRelease(content())}>
                      {(release) => (
                        <View
                          style={[
                            glassPane(26),
                            { flex: isNarrow() ? undefined : 1, padding: 22, gap: 10 },
                          ]}
                        >
                          <Text
                            style={{ color: GLASS.text, fontSize: 17, lineHeight: 24, fontWeight: "700" }}
                          >
                            Latest release
                          </Text>
                          <MediaRow item={release()} place={`${props.item.id}/latest`} />
                        </View>
                      )}
                    </If>
                  </View>

                  <If when={content().tracks.length > 0}>
                    <View style={{ gap: 12 }}>
                      <SectionTitle title="Top songs" />
                      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 32, rowGap: 2 }}>
                        <Each of={content().tracks} key={(track) => track.id}>
                          {(track, index) => (
                            <View style={{ width: isNarrow() ? "100%" : "47%" }}>
                              <TrackRow
                                track={track()}
                                subtitle={track().album}
                                onMouseEnter={() => preloadOnHover(track())}
                                onPress={() => playAll(content().tracks, index())}
                              />
                            </View>
                          )}
                        </Each>
                      </View>
                    </View>
                  </If>

                  <Shelves shelves={content().shelves} pageId={props.item.id} />
                </View>
              </Arrive>
            )}
          </If>
        </View>
      </Scroll>
      <BackButton />
    </View>
  );
}
