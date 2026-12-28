import { Scroll, Text, View, windowSize } from "nsh";
import { Input } from "nsh/base";
import { OUTPUT_DEVICES } from "../../core/data/catalog";
import { ACCENT_THEMES } from "../../core/data/themes";
import { SPRING_EXPRESSIVE, createKeyedEntrance, createPresence } from "../../core/motion";
import {
  formattedListenedTime,
  removeSearchHistory,
  resetLocalStats,
  searchHistory,
  settings,
  settingsOpen,
  settingsSearch,
  settingsSection,
  settingsSubView,
  showToast,
  totalPlays,
  updateSettings,
} from "../../core/state";
import type { AccentThemeId, SettingsSectionId } from "../../core/types/settings";
import { Icon, type IconName } from "../../shared/components/Icons";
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
];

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
        backgroundColor: "#232325",
        borderRadius: 14,
        paddingVertical: 13,
        paddingHorizontal: 15,
        gap: 14,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: "#2a2a2d" }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "600" }}>{props.title}</Text>
        <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 11.5 }}>{props.description}</Text>
      </View>
      <View
        style={{
          width: 40,
          height: 22,
          borderRadius: 11,
          backgroundColor: props.checked ? "#ffffff" : "rgba(255,255,255,0.18)",
          padding: 2,
          justifyContent: "center",
          alignItems: props.checked ? "flex-end" : "flex-start",
          flexShrink: 0,
        }}
      >
        <View
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: props.checked ? "#111113" : "#e4e4e7",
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
          <View style={{ backgroundColor: "#232325", borderRadius: 14, padding: 15, gap: 10 }}>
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
              backgroundColor: "#232325",
              borderRadius: 14,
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
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 11.5 }}>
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
              backgroundColor: "#232325",
              borderRadius: 14,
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
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 11.5 }}>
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
          <View style={{ backgroundColor: "#232325", borderRadius: 14, padding: 14, gap: 6 }}>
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
        <View style={{ backgroundColor: "#232325", borderRadius: 14, padding: 16, gap: 12 }}>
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
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 11.5 }}>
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
              borderRadius: 10,
              backgroundColor: "#141416",
              color: "#ffffff",
              placeholderColor: "#71717a",
              paddingHorizontal: 14,
              fontSize: 13.5,
            }}
          />
        </View>
      </If>
    </View>
  );
}

export function SettingsSheet() {
  const isStacked = () => (windowSize().width || 1280) < 680;
  const modalPresence = createPresence(settingsOpen, {
    useSpring: true,
    spring: SPRING_EXPRESSIVE,
    exitDuration: 180,
  });

  const paneAnim = createKeyedEntrance(() => `${settingsSection()}:${settingsSubView()}`, 220);

  const filtered = () => {
    const q = settingsSearch().trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q),
    );
  };

  return (
    <If when={modalPresence.mounted()}>
      <View
        testID="settings-backdrop"
        onPress={() => settingsOpen.set(false)}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 80,
          backgroundColor: "rgba(0,0,0,0.62)",
          backdropFilter: "blur(6px)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          pointerEvents: modalPresence.interactive() ? "auto" : "none",
          opacity: modalPresence.progress,
        }}
      >
        <View
          testID="settings-modal"
          onPress={() => {}}
          style={{
            width: isStacked() ? "96%" : 720,
            maxWidth: "96%",
            height: isStacked() ? "90%" : 512,
            maxHeight: "90%",
            borderRadius: 22,
            overflow: "hidden",
            flexDirection: isStacked() ? "column" : "row",
            backgroundColor: "#1b1b1b",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
            boxShadow: "0 28px 68px rgba(0,0,0,0.75)",
            opacity: modalPresence.progress,
            transform: [
              {
                translateY: modalPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                }),
              },
              {
                scale: modalPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.94, 1],
                }),
              },
            ],
          }}
        >
          <View
            style={{
              width: isStacked() ? "100%" : 220,
              backgroundColor: "#131313",
              borderRightWidth: isStacked() ? 0 : 1,
              borderRightColor: "rgba(255,255,255,0.06)",
              borderBottomWidth: isStacked() ? 1 : 0,
              borderBottomColor: "rgba(255,255,255,0.06)",
              paddingTop: isStacked() ? 18 : 24,
              paddingHorizontal: 14,
              paddingBottom: isStacked() ? 10 : 14,
              gap: 12,
              flexShrink: 0,
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontSize: isStacked() ? 21 : 24,
                fontWeight: "700",
                letterSpacing: -0.5,
                paddingHorizontal: 6,
              }}
            >
              Settings
            </Text>

            <View
              style={{
                height: 32,
                borderRadius: 16,
                backgroundColor: "#242426",
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 10,
                gap: 7,
              }}
            >
              <Icon name="search" size={13} color="rgba(255,255,255,0.45)" />
              <Input
                value={settingsSearch()}
                placeholder="Search settings"
                onChange={(e) => settingsSearch.set(e.value)}
                style={{
                  flex: 1,
                  color: "#ffffff",
                  placeholderColor: "rgba(255,255,255,0.4)",
                  fontSize: 12,
                  height: 28,
                }}
              />
            </View>

            <If
              when={isStacked()}
              else={
                <Scroll
                  scrollbar={false}
                  style={{ flex: 1 }}
                  contentStyle={{ gap: 2, paddingBottom: 8 }}
                >
                  <Each of={filtered().filter((i) => i.group === 1)} key={(i) => i.id}>
                    {(item) => {
                      const active = () => settingsSection() === item().id;
                      return (
                        <View
                          testID={`settings-nav-${item().id}`}
                          role="button"
                          onPress={() => {
                            settingsSection.set(item().id);
                            settingsSubView.set("root");
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 11,
                            paddingVertical: 6,
                            paddingHorizontal: 8,
                            borderRadius: 12,
                            backgroundColor: active() ? "rgba(255,255,255,0.14)" : "transparent",
                            cursor: "pointer",
                          }}
                          hoverStyle={{
                            backgroundColor: active()
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(255,255,255,0.06)",
                          }}
                        >
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: active() ? "#ffffff" : "transparent",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Icon
                              name={item().icon}
                              size={12.5}
                              color={active() ? "#111113" : "rgba(255,255,255,0.7)"}
                            />
                          </View>
                          <Text
                            style={{
                              color: active() ? "#ffffff" : "rgba(255,255,255,0.78)",
                              fontSize: 12.5,
                              fontWeight: active() ? "600" : "500",
                            }}
                          >
                            {item().label}
                          </Text>
                        </View>
                      );
                    }}
                  </Each>

                  <View
                    style={{
                      height: 1,
                      backgroundColor: "rgba(255,255,255,0.07)",
                      marginVertical: 8,
                      marginHorizontal: 8,
                    }}
                  />

                  <Each of={filtered().filter((i) => i.group === 2)} key={(i) => i.id}>
                    {(item) => {
                      const active = () => settingsSection() === item().id;
                      return (
                        <View
                          testID={`settings-nav-${item().id}`}
                          role="button"
                          onPress={() => {
                            settingsSection.set(item().id);
                            settingsSubView.set("root");
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 11,
                            paddingVertical: 6,
                            paddingHorizontal: 8,
                            borderRadius: 12,
                            backgroundColor: active() ? "rgba(255,255,255,0.14)" : "transparent",
                            cursor: "pointer",
                          }}
                          hoverStyle={{
                            backgroundColor: active()
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(255,255,255,0.06)",
                          }}
                        >
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: active() ? "#ffffff" : "transparent",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Icon
                              name={item().icon}
                              size={12.5}
                              color={active() ? "#111113" : "rgba(255,255,255,0.7)"}
                            />
                          </View>
                          <Text
                            style={{
                              color: active() ? "#ffffff" : "rgba(255,255,255,0.78)",
                              fontSize: 12.5,
                              fontWeight: active() ? "600" : "500",
                            }}
                          >
                            {item().label}
                          </Text>
                        </View>
                      );
                    }}
                  </Each>
                </Scroll>
              }
            >
              <Scroll
                horizontal={true}
                scrollbar={false}
                contentStyle={{ flexDirection: "row", gap: 6 }}
              >
                <Each of={filtered()} key={(i) => i.id}>
                  {(item) => {
                    const active = () => settingsSection() === item().id;
                    return (
                      <View
                        testID={`settings-nav-${item().id}`}
                        role="button"
                        onPress={() => {
                          settingsSection.set(item().id);
                          settingsSubView.set("root");
                        }}
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 12,
                          borderRadius: 999,
                          backgroundColor: active() ? "#ffffff" : "#242426",
                          cursor: "pointer",
                        }}
                      >
                        <Text
                          style={{
                            color: active() ? "#000000" : "#e4e4e7",
                            fontSize: 12,
                            fontWeight: "600",
                          }}
                        >
                          {item().label}
                        </Text>
                      </View>
                    );
                  }}
                </Each>
              </Scroll>
            </If>
          </View>

          <View
            style={{
              flex: 1,
              backgroundColor: "#1b1b1b",
              paddingTop: isStacked() ? 18 : 42,
              paddingHorizontal: isStacked() ? 18 : 26,
              paddingBottom: 20,
              gap: 18,
              position: "relative",
            }}
          >
            <View
              testID="settings-close"
              role="button"
              accessibilityLabel="Close settings"
              onPress={() => settingsOpen.set(false)}
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: "rgba(255,255,255,0.14)",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 10,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "rgba(255,255,255,0.22)" }}
            >
              <Icon name="close" size={12.5} color="#ffffff" />
            </View>

            <Text
              style={{
                color: "#ffffff",
                fontSize: isStacked() ? 18 : 20,
                fontWeight: "700",
                letterSpacing: -0.3,
              }}
            >
              {TITLES[settingsSection()]}
            </Text>

            <Scroll style={{ flex: 1 }} contentStyle={{ paddingBottom: 16 }}>
              <View
                style={{
                  opacity: paneAnim,
                  transform: [
                    {
                      translateX: paneAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, 0],
                      }),
                    },
                  ],
                }}
              >
                <SectionBody />
              </View>
            </Scroll>
          </View>
        </View>
      </View>
    </If>
  );
}
