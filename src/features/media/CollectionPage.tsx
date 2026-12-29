import { Scroll, Text, View } from "nsh";
import { activeMatugen, isMobile, mobileTop, openPage, playAll, preloadOnHover } from "../../core/state";
import type { MediaItem } from "../../core/types/media";
import { MediaArtLarge, MediaArtSource } from "../../shared/components/MediaArt";
import { TrackLength, TrackRow } from "../../shared/components/Page";
import { GLASS } from "../../shared/glass";
import {
  Arrive,
  BackButton,
  Facts,
  PlayButtons,
  Shelves,
  Waiting,
  bottomInset,
  contentOf,
  leftInset,
  rightInset,
} from "./parts";

/** An album or a playlist. */
export function CollectionPage(props: { item: MediaItem }) {
  const page = () => contentOf(props.item.id);
  const artSize = () => (isMobile() ? 168 : 232);
  const isAlbum = () => props.item.kind === "album";
  const artist = () => page()?.artist;
  const artistFrom = () => `${props.item.id}/artist`;

  return (
    <View testID="media-page" style={{ flex: 1, backgroundColor: "#000000" }}>
      <If when={!isMobile()}>
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 480,
            backgroundImage: `radial-gradient(ellipse at 24% 0%, ${activeMatugen().primaryDeep}4d 0%, ${activeMatugen().primaryDeep}24 36%, ${activeMatugen().primaryDeep}00 74%)`,
            pointerEvents: "none",
          }}
        />
      </If>
      <Scroll
        style={{ flex: 1 }}
        contentStyle={{
          paddingTop: isMobile() ? mobileTop() + 58 : 92,
          paddingLeft: leftInset(),
          paddingRight: rightInset(),
          paddingBottom: bottomInset(),
          gap: 34,
        }}
      >
        <View
          style={{
            flexDirection: isMobile() ? "column" : "row",
            alignItems: isMobile() ? "flex-start" : "flex-end",
            gap: isMobile() ? 20 : 30,
          }}
        >
          <MediaArtLarge item={props.item} url={page()?.artworkUrl} size={artSize()} />
          <Arrive delay={60} grow={!isMobile()}>
            <View style={{ gap: 14 }}>
              <View style={{ gap: 4 }}>
                <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
                  {page()?.label || props.item.label}
                </Text>
                <Text
                  style={{
                    color: GLASS.text,
                    fontSize: isMobile() ? 30 : 44,
                    lineHeight: isMobile() ? 36 : 50,
                    fontWeight: "700",
                    letterSpacing: -1.2,
                    numberOfLines: 2,
                  }}
                >
                  {props.item.title}
                </Text>
              </View>
              <If when={isAlbum()}>
                <View style={{ height: 28 }}>
                  <If when={artist()}>
                    {(by) => (
                      <View
                        testID="page-artist"
                        role="button"
                        accessibilityLabel={`Open ${by().title}`}
                        onPress={() => openPage(by(), artistFrom())}
                        style={{
                          alignSelf: "flex-start",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                          cursor: "pointer",
                          transitionProperty: "transform",
                          transitionDuration: "140ms",
                        }}
                        activeStyle={{ scale: 0.97 }}
                      >
                        <MediaArtSource item={by()} size={28} from={artistFrom()} />
                        <Text style={{ color: GLASS.text, fontSize: 15, lineHeight: 20, fontWeight: "600" }}>
                          {by().title}
                        </Text>
                      </View>
                    )}
                  </If>
                </View>
              </If>
              <Facts>{page()?.subtitle ?? props.item.subtitle}</Facts>
              <PlayButtons tracks={page()?.tracks} />
            </View>
          </Arrive>
        </View>

        <If when={page()} else={<Waiting id={props.item.id} />}>
          {(content) => (
            <Arrive>
              <View style={{ gap: 34 }}>
                <View style={{ gap: 2 }}>
                  <Each of={content().tracks} key={(track, index) => `${index}-${track.id}`}>
                    {(track, index) => (
                      <TrackRow
                        track={track()}
                        position={isAlbum() ? index() + 1 : undefined}
                        subtitle={track().artist}
                        onMouseEnter={() => preloadOnHover(track())}
                        onPress={() => playAll(content().tracks, index())}
                        trailing={<TrackLength track={track()} />}
                      />
                    )}
                  </Each>
                </View>
                <If when={content().description}>
                  {(about) => (
                    <Text
                      style={{
                        color: GLASS.textQuiet,
                        fontSize: 14,
                        lineHeight: 21,
                        maxWidth: 760,
                      }}
                    >
                      {about()}
                    </Text>
                  )}
                </If>
                <Shelves shelves={content().shelves} pageId={props.item.id} />
              </View>
            </Arrive>
          )}
        </If>
      </Scroll>
      <BackButton />
    </View>
  );
}
