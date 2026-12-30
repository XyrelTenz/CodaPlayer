import { Text, View, type JSX } from "nsh";
import { EQ_BAND_LABELS, EQUALIZER_PRESETS } from "../../core/data/catalog";
import {
  activeEqPreset,
  applyEqPreset,
  setEqBand,
  settings,
  settingsSubView,
  showToast,
  updateSettings,
} from "../../core/state";
import type { AudioQuality, TransitionMode } from "../../core/types/settings";
import { backendHealth, backendServerOnline } from "../../core/services/audioBackend";
import {
  EqMiniCurve,
  Icon,
  TransitionMiniWave,
  type IconName,
} from "../../shared/components/Icons";
import { GLASS } from "../../shared/glass";

function LabRow(props: {
  icon: IconName;
  title: string;
  subtitle: string;
  right?: JSX.Element;
  onPress: () => void;
  testID: string;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      onPress={props.onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: GLASS.fill,
        borderRadius: 20,
        paddingVertical: 14,
        paddingHorizontal: 14,
        gap: 14,
        borderWidth: 1,
        borderColor: GLASS.hairline,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.99 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1 }}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: GLASS.cream,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Icon name={props.icon} size={17} color="#18181b" />
        </View>
        <View style={{ gap: 1 }}>
          <Text style={{ color: "#ffffff", fontSize: 14, lineHeight: 19, fontWeight: "700" }}>{props.title}</Text>
          <Text style={{ color: GLASS.textQuiet, fontSize: 12, lineHeight: 17 }}>{props.subtitle}</Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {props.right}
        <Icon name="chevron-right" size={14} color="rgba(255,255,255,0.45)" />
      </View>
    </View>
  );
}

export function AudioLabPane() {
  return (
    <If
      when={settingsSubView() === "root"}
      else={
        <View style={{ gap: 14 }}>
          <View
            role="button"
            onPress={() => settingsSubView.set("root")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              alignSelf: "flex-start",
              paddingVertical: 5,
              paddingHorizontal: 10,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.08)",
              cursor: "pointer",
            }}
          >
            <Icon name="chevron-left" size={15} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "600" }}>
              Back to Audio Lab
            </Text>
          </View>

          <If when={settingsSubView() === "equalizer"}>
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Each of={EQUALIZER_PRESETS} key={(p) => p.id}>
                  {(preset) => {
                    const active = () => settings().eqPresetId === preset().id;
                    return (
                      <View
                        role="button"
                        onPress={() => applyEqPreset(preset().id)}
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 13,
                          borderRadius: 999,
                          backgroundColor: active() ? "#ffffff" : GLASS.fill,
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
                          {preset().name}
                        </Text>
                      </View>
                    );
                  }}
                </Each>
              </View>

              <View
                style={{
                  backgroundColor: GLASS.fill,
                  borderRadius: 18,
                  padding: 18,
                  gap: 16,
                }}
              >
                <View style={{ alignItems: "center" }}>
                  <EqMiniCurve bands={settings().eqBands} width={340} height={56} />
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    height: 120,
                    gap: 6,
                  }}
                >
                  <Each of={EQ_BAND_LABELS} key={(lbl) => lbl}>
                    {(label, idx) => {
                      const gain = () => settings().eqBands[idx()] ?? 0;
                      const pct = () => ((gain() + 12) / 24) * 100;
                      return (
                        <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                          <View
                            role="button"
                            accessibilityLabel={`EQ ${label()} Hz`}
                            onPress={(e) => {
                              const rel = 1 - Math.max(0, Math.min(1, e.position.y / 96));
                              setEqBand(idx(), rel * 24 - 12);
                            }}
                            style={{
                              width: 10,
                              height: 96,
                              borderRadius: 5,
                              backgroundColor: "rgba(255,255,255,0.12)",
                              justifyContent: "flex-end",
                              overflow: "hidden",
                              cursor: "pointer",
                            }}
                          >
                            <View
                              style={{
                                width: "100%",
                                height: `${pct()}%`,
                                borderRadius: 5,
                                backgroundColor: "#ffffff",
                              }}
                            />
                          </View>
                          <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10 }}>
                            {label()}
                          </Text>
                        </View>
                      );
                    }}
                  </Each>
                </View>
              </View>
            </View>
          </If>

          <If when={settingsSubView() === "quality"}>
            <View style={{ gap: 8 }}>
              <Each
                of={
                  [
                    { id: "Auto", desc: "Adapts quality seamlessly to connection speed" },
                    { id: "Lossless", desc: "FLAC / ALAC bit-perfect CD master" },
                    { id: "High", desc: "256 kbps transparent AAC / Opus" },
                    { id: "Normal", desc: "128 kbps lightweight playback" },
                  ] as Array<{ id: AudioQuality; desc: string }>
                }
                key={(q) => q.id}
              >
                {(item) => {
                  const active = () => settings().audioQuality === item().id;
                  return (
                    <View
                      role="button"
                      onPress={() => {
                        updateSettings({ audioQuality: item().id });
                        showToast(`Audio Quality: ${item().id}`);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: active() ? "rgba(255,255,255,0.14)" : GLASS.fill,
                        borderRadius: 18,
                        paddingVertical: 13,
                        paddingHorizontal: 15,
                        cursor: "pointer",
                      }}
                    >
                      <View style={{ gap: 2 }}>
                        <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                          {item().id}
                        </Text>
                        <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5 }}>
                          {item().desc}
                        </Text>
                      </View>
                      <If when={active()}>
                        <Icon name="check" size={16} color="#ffffff" />
                      </If>
                    </View>
                  );
                }}
              </Each>
            </View>
          </If>

          <If when={settingsSubView() === "transition"}>
            <View style={{ gap: 8 }}>
              <Each
                of={
                  [
                    { id: "Gapless", desc: "Seamless playback without silence between tracks" },
                    { id: "Crossfade 4s", desc: "Smooth 4-second overlap between songs" },
                    { id: "Crossfade 8s", desc: "Longer 8-second blend" },
                    { id: "Off", desc: "Standard silence boundary" },
                  ] as Array<{ id: TransitionMode; desc: string }>
                }
                key={(m) => m.id}
              >
                {(item) => {
                  const active = () => settings().transitionMode === item().id;
                  return (
                    <View
                      role="button"
                      onPress={() => {
                        updateSettings({ transitionMode: item().id });
                        showToast(`Transition: ${item().id}`);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: active() ? "rgba(255,255,255,0.14)" : GLASS.fill,
                        borderRadius: 18,
                        paddingVertical: 13,
                        paddingHorizontal: 15,
                        cursor: "pointer",
                      }}
                    >
                      <View style={{ gap: 2 }}>
                        <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                          {item().id}
                        </Text>
                        <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5 }}>
                          {item().desc}
                        </Text>
                      </View>
                      <TransitionMiniWave mode={item().id} width={48} height={22} />
                    </View>
                  );
                }}
              </Each>
            </View>
          </If>
        </View>
      }
    >
      <View style={{ gap: 10 }}>
        <LabRow
          testID="audio-lab-eq"
          icon="volume"
          title="Equalizer"
          subtitle={settings().eqPresetId === "custom" ? "Custom" : activeEqPreset().name}
          right={<EqMiniCurve bands={settings().eqBands} />}
          onPress={() => settingsSubView.set("equalizer")}
        />
        <LabRow
          testID="audio-lab-quality"
          icon="sparkle"
          title="Audio Quality"
          subtitle={settings().audioQuality}
          onPress={() => settingsSubView.set("quality")}
        />
        <LabRow
          testID="audio-lab-transition"
          icon="device"
          title="Transition"
          subtitle={settings().transitionMode}
          right={<TransitionMiniWave mode={settings().transitionMode} />}
          onPress={() => settingsSubView.set("transition")}
        />
        <View
          style={{
            marginTop: 4,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.04)",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: "rgba(255,255,255,0.58)", fontSize: 11.5 }}>
            {backendServerOnline() && backendHealth()?.engine === "native"
              ? "Enhanced audio active · live 10-band EQ"
              : "Built-in audio engine"}
          </Text>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 3.5,
              backgroundColor:
                backendServerOnline() && backendHealth()?.engine === "native"
                  ? "#34d399"
                  : "rgba(255,255,255,0.3)",
            }}
          />
        </View>
      </View>
    </If>
  );
}
