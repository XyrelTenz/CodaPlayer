import { Scroll, Text, View, reduceMotion, windowSize } from "nsh";
import { Input } from "nsh/base";
import { OUTPUT_DEVICES } from "../../core/data/catalog";
import { ACCENT_THEMES } from "../../core/data/themes";
import { createKeyedEntrance, createPresence } from "../../core/motion";
import {
  MOBILE_EDGE,
  mobileTop,
  safeBottom,
  formattedListenedTime,
  isMobile,
  removeSearchHistory,
  resetLocalStats,
  searchHistory,
  settings,
  settingsFromList,
  settingsListOpen,
  settingsOpen,
  settingsSearch,
  settingsSection,
  settingsSubView,
  showToast,
  totalPlays,
  updateSettings,
} from "../../core/state";
import type { AccentThemeId, SettingsSectionId } from "../../core/types/settings";
import { Glide } from "../../shared/components/Glide";
import { CardRow } from "../../shared/components/CardRow";
import { Icon, type IconName } from "../../shared/components/Icons";
import { PageTitle, RoundButton, Shelf } from "../../shared/components/Page";
import { MORPH_CLOSE_MS, Morph } from "../../shared/components/Morph";
import { Backdrop } from "../../shared/overlays/Dialog";
import { GLASS } from "../../shared/glass";
import { AboutPane } from "./AboutPane";
import { AudioLabPane } from "./AudioLabPane";

interface NavDef {
  id: SettingsSectionId;
  label: string;
  icon: IconName;
  group: 1 | 2;
  keywords: string;
}

const NAV_ITEMS: NavDef[] = [
  {
    id: "audio-lab",
    label: "Audio Lab",
    icon: "volume",
    group: 1,
    keywords: "eq equalizer quality transition crossfade",
  },
  {
    id: "playback",
    label: "Playback",
    icon: "play",
    group: 1,
    keywords: "autoplay normalize keys",
  },
  {
    id: "now-playing",
    label: "Now playing",
    icon: "lyrics",
    group: 1,
    keywords: "lyrics backdrop glow timestamps",
  },
  {
    id: "app-behaviour",
    label: "App behaviour",
    icon: "play",
    group: 1,
    keywords: "tray sidebar launch scroll",
  },
  {
    id: "customisation",
    label: "Customisation",
    icon: "sparkle",
    group: 1,
    keywords: "accent theme cards",
  },
  {
    id: "integrations",
    label: "Integrations",
    icon: "share",
    group: 1,
    keywords: "discord lastfm mcp",
  },
  {
    id: "modules",
    label: "Modules",
    icon: "flask",
    group: 1,
    keywords: "youtube lyrics scanner sponsorblock",
  },
  {
    id: "storage",
    label: "Storage",
    icon: "download",
    group: 2,
    keywords: "stats cache history reset",
  },
  {
    id: "device-integration",
    label: "Device integration",
    icon: "device",
    group: 2,
    keywords: "mpris smtc dac output",
  },
  {
    id: "profiles",
    label: "Profiles",
    icon: "artist",
    group: 2,
    keywords: "name greeting profile",
  },
  {
    id: "about",
    label: "About",
    icon: "info",
    group: 2,
    keywords: "version update check release source code",
  },
];

const FIRST_OF_SECOND_GROUP = NAV_ITEMS.find((item) => item.group === 2)?.id;

const TITLES: Record<SettingsSectionId, string> = {
  "audio-lab": "Audio Lab",
  playback: "Playback",
  "now-playing": "Now playing",
  "app-behaviour": "App behaviour",
  customisation: "Customisation",
  integrations: "Integrations",
  modules: "Modules",
  storage: "Storage",
  "device-integration": "Device integration",
  profiles: "Profiles",
  about: "About",
};

function ToggleRow(props: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <View
      role="button"
      onPress={() => props.onChange(!props.checked)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: GLASS.fill,
        borderRadius: 18,
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 14,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ color: "#ffffff", fontSize: 14, lineHeight: 19, fontWeight: "600" }}>{props.title}</Text>
        <Text style={{ color: GLASS.textQuiet, fontSize: 12, lineHeight: 17 }}>{props.description}</Text>
      </View>
      <View
        style={{
          width: 46,
          height: 28,
          borderRadius: 14,
          backgroundColor: props.checked ? "#ffffff" : "rgba(255,255,255,0.16)",
          flexShrink: 0,
          transitionProperty: "background-color",
          transitionDuration: "180ms",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: props.checked ? GLASS.ink : GLASS.cream,
            transform: [{ translateX: props.checked ? 18 : 0 }],
            transitionProperty: "transform, background-color",
            transitionDuration: reduceMotion() ? "0ms" : "220ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      </View>
    </View>
  );
}

function SectionBody() {
  const sec = () => settingsSection();
  const themeEntries = Object.entries(ACCENT_THEMES) as Array<
    [AccentThemeId, { label: string; hex: string }]
  >;

  return (
    <View style={{ gap: 10 }}>
      <If when={sec() === "audio-lab"}>
        <AudioLabPane />
      </If>

      <If when={sec() === "playback"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="Autoplay similar music"
            description="Keep playing recommended songs after your queue ends"
            checked={settings().autoplay}
            onChange={(v) => updateSettings({ autoplay: v })}
          />
          <ToggleRow
            title="Normalize volume"
            description="Balance loudness across different albums and tracks"
            checked={settings().normalizeVolume}
            onChange={(v) => updateSettings({ normalizeVolume: v })}
          />
          <ToggleRow
            title="Hardware media keys"
            description="Control playback with system Play/Pause and Skip keys"
            checked={settings().hardwareMediaKeys}
            onChange={(v) => updateSettings({ hardwareMediaKeys: v })}
          />
        </View>
      </If>

      <If when={sec() === "now-playing"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="Lyrics bloom glow"
            description="Highlight active synced lyrics with a soft ambient glow"
            checked={settings().lyricsBloom}
            onChange={(v) => updateSettings({ lyricsBloom: v })}
          />
          <ToggleRow
            title="Ambient backdrop"
            description="Blend cover artwork colors across Now Playing"
            checked={settings().ambientBackdrop}
            onChange={(v) => updateSettings({ ambientBackdrop: v })}
          />
          <ToggleRow
            title="Show lyric timestamps"
            description="Display cue times alongside clickable lyric lines"
            checked={settings().showTimestamps}
            onChange={(v) => updateSettings({ showTimestamps: v })}
          />
          <ToggleRow
            title="YouTube video mode"
            description="Switch eligible tracks to music video playback when available"
            checked={settings().youtubeVideoMode}
            onChange={(v) => updateSettings({ youtubeVideoMode: v })}
          />
        </View>
      </If>

      <If when={sec() === "app-behaviour"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="Start with collapsed sidebar"
            description="Keep navigation minimal on launch for maximum artwork space"
            checked={settings().startCollapsedSidebar}
            onChange={(v) => updateSettings({ startCollapsedSidebar: v })}
          />
          <ToggleRow
            title="Minimize to tray"
            description="Keep playback running when closing the main window"
            checked={settings().minimizeToTray}
            onChange={(v) => updateSettings({ minimizeToTray: v })}
          />
          <ToggleRow
            title="Launch at login"
            description="Start automatically in the background when you sign in"
            checked={settings().launchAtLogin}
            onChange={(v) => updateSettings({ launchAtLogin: v })}
          />
          <ToggleRow
            title="Smooth scrolling"
            description="Ease trackpad and scroll wheel motion across shelves"
            checked={settings().smoothScrolling}
            onChange={(v) => updateSettings({ smoothScrolling: v })}
          />
        </View>
      </If>

      <If when={sec() === "customisation"}>
        <View style={{ gap: 10 }}>
          <View style={{ backgroundColor: GLASS.fill, borderRadius: 18, padding: 15, gap: 10 }}>
            <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
              Accent theme
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Each of={themeEntries} key={([id]) => id}>
                {(entry) => {
                  const id = () => entry()[0];
                  const meta = () => entry()[1];
                  const active = () => settings().accentTheme === id();
                  return (
                    <View
                      role="button"
                      onPress={() => {
                        updateSettings({ accentTheme: id() });
                        showToast(`Accent: ${meta().label}`);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 7,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        backgroundColor: active()
                          ? "rgba(255,255,255,0.16)"
                          : "rgba(255,255,255,0.06)",
                        borderWidth: 1,
                        borderColor: active() ? meta().hex : "transparent",
                        cursor: "pointer",
                      }}
                    >
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: meta().hex,
                        }}
                      />
                      <Text style={{ color: "#f4f4f5", fontSize: 12, fontWeight: "600" }}>
                        {meta().label}
                      </Text>
                    </View>
                  );
                }}
              </Each>
            </View>
          </View>
          <ToggleRow
            title="Compact home cards"
            description="Show slightly smaller album cards in horizontal shelves"
            checked={settings().compactCards}
            onChange={(v) => updateSettings({ compactCards: v })}
          />
        </View>
      </If>

      <If when={sec() === "integrations"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="Discord Rich Presence"
            description="Share what you are listening to on Discord"
            checked={settings().discordRpc}
            onChange={(v) => updateSettings({ discordRpc: v })}
          />
          <ToggleRow
            title="Last.fm scrobbling"
            description="Submit played tracks to your Last.fm profile"
            checked={settings().lastFmScrobble}
            onChange={(v) => updateSettings({ lastFmScrobble: v })}
          />
          <ToggleRow
            title="Local MCP server"
            description="Expose playback controls to local tools over localhost"
            checked={settings().mcpServer}
            onChange={(v) => updateSettings({ mcpServer: v })}
          />
        </View>
      </If>

      <If when={sec() === "modules"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="YouTube stream module"
            description="Enable YouTube link detection and stream lookup in Search"
            checked={settings().moduleYoutube}
            onChange={(v) => updateSettings({ moduleYoutube: v })}
          />
          <ToggleRow
            title="Synced lyrics module"
            description="Render clickable timed lyrics inside Now Playing"
            checked={settings().moduleLyrics}
            onChange={(v) => updateSettings({ moduleLyrics: v })}
          />
          <ToggleRow
            title="Local folder scanner"
            description="Scan MP3, M4A, WAV, FLAC, AAC, and OGG files from disk"
            checked={settings().moduleLocalScanner}
            onChange={(v) => updateSettings({ moduleLocalScanner: v })}
          />
          <ToggleRow
            title="SponsorBlock skipping"
            description="Automatically skip non-music intros on video streams"
            checked={settings().moduleSponsorBlock}
            onChange={(v) => updateSettings({ moduleSponsorBlock: v })}
          />
        </View>
      </If>

      <If when={sec() === "storage"}>
        <View style={{ gap: 10 }}>
          <View
            style={{
              backgroundColor: GLASS.fill,
              borderRadius: 18,
              padding: 15,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "600" }}>
                Listening stats
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, lineHeight: 17 }}>
                {totalPlays()} plays · {formattedListenedTime()} listened
              </Text>
            </View>
            <View
              role="button"
              onPress={() => resetLocalStats()}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.1)",
                cursor: "pointer",
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "600" }}>Reset</Text>
            </View>
          </View>

          <View
            style={{
              backgroundColor: GLASS.fill,
              borderRadius: 18,
              padding: 15,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "600" }}>
                Search history
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, lineHeight: 17 }}>
                {searchHistory().length} recent searches stored locally
              </Text>
            </View>
            <View
              role="button"
              onPress={() => {
                for (const t of [...searchHistory()]) removeSearchHistory(t);
                showToast("Search history cleared");
              }}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.1)",
                cursor: "pointer",
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "600" }}>Clear</Text>
            </View>
          </View>
        </View>
      </If>

      <If when={sec() === "device-integration"}>
        <View style={{ gap: 10 }}>
          <ToggleRow
            title="MPRIS / System media controls"
            description="Mirror cover art and playback controls to the desktop OS"
            checked={settings().mprisEnabled}
            onChange={(v) => updateSettings({ mprisEnabled: v })}
          />
          <View style={{ backgroundColor: GLASS.fill, borderRadius: 18, padding: 14, gap: 6 }}>
            <Text
              style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700", paddingHorizontal: 4 }}
            >
              Output device
            </Text>
            <Each of={OUTPUT_DEVICES} key={(d) => d}>
              {(dev) => {
                const active = () => settings().outputDevice === dev();
                return (
                  <View
                    role="button"
                    onPress={() => {
                      updateSettings({ outputDevice: dev() });
                      showToast(`Output: ${dev()}`);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      backgroundColor: active() ? "rgba(255,255,255,0.12)" : "transparent",
                      cursor: "pointer",
                    }}
                  >
                    <Text style={{ color: active() ? "#ffffff" : "#d4d4d8", fontSize: 12.5 }}>
                      {dev()}
                    </Text>
                    <If when={active()}>
                      <Icon name="check" size={14} color="#ffffff" />
                    </If>
                  </View>
                );
              }}
            </Each>
          </View>
        </View>
      </If>

      <If when={sec() === "profiles"}>
        <View style={{ backgroundColor: GLASS.fill, borderRadius: 18, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#e6e2da",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="user" size={20} color="#18181b" />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700" }}>
                Profile name
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, lineHeight: 17 }}>
                Displayed on Home as “Hello, {settings().profileName || "You"}”
              </Text>
            </View>
          </View>
          <Input
            value={settings().profileName}
            placeholder="Your name"
            onChange={(e) => updateSettings({ profileName: e.value })}
            style={{
              height: 40,
              borderRadius: 14,
              backgroundColor: "rgba(0,0,0,0.32)",
              color: "#ffffff",
              placeholderColor: "rgba(255,255,255,0.5)",
              paddingHorizontal: 14,
              fontSize: 13.5,
            }}
          />
        </View>
      </If>

      <If when={sec() === "about"}>
        <AboutPane />
      </If>
    </View>
  );
}

/** The sections as a list of cards, for a window with room for only the list or one of them. */
function SectionList(props: { items: NavDef[] }) {
  return (
    <Scroll scrollbar={false} style={{ flex: 1 }} contentStyle={{ gap: 10, paddingBottom: 24 + safeBottom() }}>
      <Each of={props.items} key={(item) => item.id}>
        {(item) => (
          <CardRow
            testID={`settings-nav-${item().id}`}
            icon={item().icon}
            label={item().label}
            onPress={() => {
              settingsSection.set(item().id);
              settingsSubView.set("root");
              settingsFromList.set(true);
              settingsListOpen.set(false);
            }}
          />
        )}
      </Each>
    </Scroll>
  );
}

function BackTo(props: { testID: string; label: string; onPress: () => void }) {
  return (
    <RoundButton
      testID={props.testID}
      icon="chevron-left"
      label={props.label}
      filled
      size={38}
      onPress={props.onPress}
    />
  );
}

export function SettingsSheet() {
  const isStacked = isMobile;
  /** A desktop window with no room for the sections beside what they hold: they go above it. */
  const isNarrow = () => !isMobile() && (windowSize().width || 1280) < 720;
  const showsList = () => isStacked() && settingsListOpen();
  const modalPresence = createPresence(settingsOpen, {
    exitDuration: MORPH_CLOSE_MS,
  });

  const paneAnim = createKeyedEntrance(() => `${showsList()}:${settingsSection()}:${settingsSubView()}`, 220);

  const filtered = () => {
    const q = settingsSearch().trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q),
    );
  };

  const sections = () => (
    <Glide
      items={filtered()}
      value={settingsSection()}
      onChange={(id) => {
        settingsSection.set(id);
        settingsSubView.set("root");
      }}
      radius={18}
      testID={(item) => `settings-nav-${item.id}`}
      label={(item) => item.label}
      startsGroup={(item) => !isNarrow() && item.id === FIRST_OF_SECOND_GROUP}
      style={{ flexDirection: isNarrow() ? "row" : "column", gap: 2 }}
      itemStyle={{
        height: 36,
        paddingHorizontal: 13,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      {(item, marked) => (
        <>
          <Icon name={item.icon} size={15} color={marked ? GLASS.ink : GLASS.icon} />
          <Text
            style={{
              color: marked ? GLASS.ink : GLASS.text,
              fontSize: 13,
              lineHeight: 18,
              fontWeight: "600",
            }}
          >
            {item.label}
          </Text>
        </>
      )}
    </Glide>
  );

  const content = () => (
    <>
      <If when={!isStacked() || showsList()}>
        <View
          style={{
            width: isStacked() || isNarrow() ? "100%" : 236,
            flex: isStacked() ? 1 : undefined,
            backgroundColor: isStacked() ? undefined : "rgba(0,0,0,0.30)",
            borderRightWidth: isStacked() || isNarrow() ? 0 : 1,
            borderRightColor: GLASS.hairline,
            borderBottomWidth: isNarrow() ? 1 : 0,
            borderBottomColor: GLASS.hairline,
            paddingTop: isStacked() ? mobileTop() : isNarrow() ? 18 : 24,
            paddingHorizontal: isStacked() ? MOBILE_EDGE : 14,
            paddingBottom: isStacked() ? 0 : isNarrow() ? 10 : 14,
            gap: 12,
            flexShrink: isStacked() ? 1 : 0,
          }}
        >
          <If when={isStacked()}>
            <BackTo
              testID="settings-close"
              label="Close settings"
              onPress={() => settingsOpen.set(false)}
            />
          </If>
          <If when={!isStacked()} else={<PageTitle title="Settings" />}>
            <Text
              style={{
                color: "#ffffff",
                fontSize: isNarrow() ? 22 : 28,
                fontWeight: "700",
                letterSpacing: -0.5,
                paddingHorizontal: 6,
              }}
            >
              Settings
            </Text>
          </If>

          <View
            style={{
              height: 38,
              borderRadius: 19,
              backgroundColor: GLASS.fill,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 13,
              gap: 9,
            }}
          >
            <Icon name="search" size={15} color={GLASS.icon} />
            <Input
              value={settingsSearch()}
              placeholder="Search settings"
              onChange={(e) => settingsSearch.set(e.value)}
              style={{
                flex: 1,
                color: "#ffffff",
                placeholderColor: "rgba(255,255,255,0.5)",
                fontSize: 13,
                height: 34,
              }}
            />
          </View>

          <If
            when={isStacked()}
            else={
              <If
                when={isNarrow()}
                else={
                  <Scroll scrollbar={false} style={{ flex: 1 }}>
                    {sections()}
                  </Scroll>
                }
              >
                <Shelf>{sections()}</Shelf>
              </If>
            }
          >
            <SectionList items={filtered()} />
          </If>
        </View>
      </If>
      <If when={!isStacked() || !showsList()}>
        <View
          style={{
            flex: 1,
            paddingTop: isStacked() ? mobileTop() : isNarrow() ? 18 : 26,
            paddingHorizontal: isStacked() ? MOBILE_EDGE : isNarrow() ? 20 : 26,
            paddingBottom: isStacked() ? 0 : 20,
            gap: isStacked() ? 14 : 18,
            position: "relative",
          }}
        >
          <If when={isStacked()}>
            <BackTo
              testID="settings-back"
              label={settingsFromList() ? "All settings" : "Close settings"}
              onPress={() => {
                if (settingsFromList()) settingsListOpen.set(true);
                else settingsOpen.set(false);
              }}
            />
          </If>
          <If when={!isStacked()} else={<PageTitle title={TITLES[settingsSection()]} />}>
            <Text
              style={{
                color: "#ffffff",
                fontSize: 24,
                fontWeight: "700",
                letterSpacing: -0.3,
              }}
            >
              {TITLES[settingsSection()]}
            </Text>
          </If>

          <Scroll style={{ flex: 1 }} contentStyle={{ paddingBottom: isStacked() ? 24 + safeBottom() : 16 }}>
            <View
              style={{
                opacity: paneAnim,
                transform: [
                  {
                    translateX: paneAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [isStacked() ? 28 : 12, 0],
                    }),
                  },
                ],
              }}
            >
              <SectionBody />
            </View>
          </Scroll>
        </View>
      </If>
    </>
  );

  return (
    <If when={modalPresence.mounted()}>
      <If
        when={isStacked()}
        else={
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              zIndex: 80,
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
              pointerEvents: modalPresence.interactive() ? "auto" : "none",
            }}
          >
            <Backdrop
              testID="settings-backdrop"
              presence={modalPresence}
              onPress={() => settingsOpen.set(false)}
            />
            <Morph
              presence={modalPresence}
              testID="settings-modal"
              radius={32}
              shadow="0 28px 68px rgba(0,0,0,0.75)"
              style={{ width: 780, maxWidth: "96%", height: 600, maxHeight: "90%" }}
              surface={{
                flexDirection: isNarrow() ? "column" : "row",
                backgroundColor: GLASS.panel,
                backgroundImage: GLASS.sheen,
                borderWidth: 1,
                borderColor: GLASS.hairline,
              }}
            >
              <View style={{ position: "absolute", top: 18, right: 18, zIndex: 10 }}>
                <RoundButton
                  testID="settings-close"
                  icon="close"
                  label="Close settings"
                  filled
                  size={34}
                  onPress={() => settingsOpen.set(false)}
                />
              </View>
              {content()}
            </Morph>
          </View>
        }
      >
        <View
          testID="settings-modal"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 80,
            backgroundColor: "#000000",
            pointerEvents: modalPresence.interactive() ? "auto" : "none",
            transform: [
              {
                translateX: modalPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [windowSize().width, 0],
                }),
              },
            ],
          }}
        >
          {content()}
        </View>
      </If>
    </If>
  );
}
