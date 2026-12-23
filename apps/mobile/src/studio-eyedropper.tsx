import Ionicons from "@expo/vector-icons/Ionicons";
import { IconAction } from "./catalog";
import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  Modal,
  View,
  Pressable,
  ScrollView,
  Image,
  GestureResponderEvent,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { requireOptionalNativeModule } from "expo-modules-core";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { Button, Field, Heading, Label, Notice, Row, useTokens } from "./ui";
import { fromHex, hsvHex, suggestion, validHex } from "./studio-colour";
import { pickStudioPhotos } from "./studio-photo-picker";
import Storage from "expo-sqlite/kv-store";

const sampler = requireOptionalNativeModule<{
  sample: (uri: string, x: number, y: number) => Promise<string>;
}>("StudioPhoto");
function Strip({
  hue,
  point,
  onPick,
}: {
  hue?: number;
  point: number[];
  onPick: (x: number, y: number) => void;
}) {
  const width = useRef(1),
    height = hue === undefined ? 48 : 248;
  function pick(e: GestureResponderEvent) {
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    onPick(
      clamp(e.nativeEvent.locationX / width.current),
      clamp(e.nativeEvent.locationY / height),
    );
  }
  const stops =
    hue === undefined
      ? Array.from({ length: 7 }, (_, i) => hsvHex(i / 6, 1, 1))
      : ["#ffffff", hsvHex(hue, 1, 1)];
  return (
    <View
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      style={{ height, overflow: "hidden", borderRadius: 12 }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={pick}
      onResponderMove={pick}
      onResponderTerminationRequest={() => false}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="tone" x1="0%" x2="100%" y1="0%" y2="0%">
              {stops.map((c, i) => (
                <Stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
              ))}
            </LinearGradient>
            <LinearGradient id="value" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor="black" stopOpacity={0} />
              <Stop offset="1" stopColor="black" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#tone)" />
          {hue !== undefined && (
            <Rect width="100%" height="100%" fill="url(#value)" />
          )}
        </Svg>
        <View
          style={{
            position: "absolute",
            left: `${point[0] * 100}%`,
            top: `${point[1] * 100}%`,
            margin: -11,
            width: 22,
            height: 22,
            borderRadius: 12,
            borderWidth: 3,
            borderColor: "white",
          }}
        />
      </View>
    </View>
  );
}
export function Eyedropper({
  scope,
  camera,
  close,
  choose,
  background = false,
  initialName,
  initial,
}: {
  scope: string;
  camera: boolean;
  close: () => void;
  choose: (v: string) => void;
  background?: boolean;
  initialName?: string;
  initial?: string;
}) {
  const viewport = useWindowDimensions();
  const t = useTokens(),
    ref = useRef<CameraView>(null),
    serial = useRef(0);
  const [mode, setMode] = useState(camera ? "Camera" : "Spectrum"),
    [permission, ask] = useCameraPermissions();
  const [active, setActive] = useState(AppState.currentState === "active"),
    [error, setError] = useState("");
  const [photo, setPhoto] = useState<{
      uri: string;
      width: number;
      height: number;
    }>(),
    [point, setPoint] = useState([0.5, 0.5]);
  const [hex, setHex] = useState(initial ?? "#FF0000"),
    [name, setName] = useState(initialName || suggestion(hex)),
    [custom, setCustom] = useState(!!initialName);
  const [hsv, setHsv] = useState(fromHex(hex)),
    [busy, setBusy] = useState(false);
  const [recent] = useState<string[]>(() => {
    try {
      return JSON.parse(Storage.getItemSync(scope + ".shades") ?? "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => {
      serial.current++;
      sub.remove();
    };
  }, []);
  useEffect(
    () => () => {
      if (photo)
        try {
          new File(photo.uri).delete();
        } catch {}
    },
    [photo],
  );
  function apply(value: string, coordinates = fromHex(value)) {
    setHex(value);
    setHsv(coordinates);
    if (!custom) setName(suggestion(value));
    setError("");
  }
  async function sample(uri: string, x: number, y: number) {
    const id = ++serial.current;
    setPoint([x, y]);
    setBusy(true);
    try {
      if (!sampler) throw Error();
      const result = await sampler.sample(uri, x, y);
      if (serial.current === id) apply(result);
    } catch {
      if (serial.current === id)
        setError(
          "Could not sample that area. Try a solid region or use Spectrum.",
        );
    } finally {
      if (serial.current === id) setBusy(false);
    }
  }
  async function capture() {
    let captured: string | undefined;
    setBusy(true);
    setError("");
    try {
      const image =
        mode === "Gallery"
          ? (await pickStudioPhotos(1))[0]
          : await ref.current?.takePictureAsync({
              quality: 1,
              shutterSound: false,
            });
      if (!image) return;
      if (mode === "Camera") captured = image.uri;
      const normalized = await manipulateAsync(
        image.uri,
        [
          {
            resize:
              image.width > image.height ? { width: 960 } : { height: 960 },
          },
        ],
        { format: SaveFormat.PNG },
      );
      setPhoto(normalized);
      await sample(normalized.uri, 0.5, 0.5);
    } catch {
      setError("Could not open the image. Try again or use Spectrum.");
    } finally {
      if (captured)
        try {
          new File(captured).delete();
        } catch {}
      setBusy(false);
    }
  }
  const [width, setWidth] = useState(1);
  return (
    <Modal visible onRequestClose={close}>
      <SafeAreaView
        style={{ flex: 1, backgroundColor: t.background, padding: 18, gap: 12 }}
      >
        <Row>
          <IconAction name="close" label="Close" onPress={close} />
          <Heading>
            {background
              ? "Background colour"
              : mode === "Spectrum"
                ? "Add colour"
                : "Sample colour"}
          </Heading>
        </Row>
        <Row>
          {["Spectrum", "Camera", "Gallery"].map((tab) => (
            <Pressable
              key={tab}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={tab}
              accessibilityState={{ selected: mode === tab }}
              style={{
                flex: 1,
                minHeight: 48,
                gap: 4,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
                backgroundColor: mode === tab ? t.accent : t.card,
              }}
              onPress={() => {
                setMode(tab);
                setError("");
                setPhoto(undefined);
              }}
            >
              <Ionicons
                size={18}
                color={mode === tab ? t.primary : t.foreground}
                name={
                  tab === "Gallery"
                    ? "image-outline"
                    : tab === "Camera"
                      ? "camera-outline"
                      : "water-outline"
                }
              />
              <Label meta strong={mode === tab}>
                {tab}
              </Label>
            </Pressable>
          ))}
        </Row>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 14 }}
        >
          {mode === "Spectrum" ? (
            <>
              <Strip
                hue={hsv.h}
                point={[hsv.s, 1 - hsv.v]}
                onPick={(s, y) =>
                  apply(hsvHex(hsv.h, s, 1 - y), { h: hsv.h, s, v: 1 - y })
                }
              />
              <Strip
                point={[hsv.h, 0.5]}
                onPick={(h) => apply(hsvHex(h, hsv.s, hsv.v), { ...hsv, h })}
              />
            </>
          ) : (
            <>
              {photo ? (
                <Pressable
                  accessibilityLabel="Sample a point on this photo"
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  style={{
                    alignSelf: "center",
                    width: Math.min(
                      viewport.width - 36,
                      (Math.max(150, viewport.height - 455) * photo.width) /
                        photo.height,
                    ),
                    aspectRatio: photo.width / photo.height,
                    overflow: "hidden",
                  }}
                  onPress={(e) =>
                    void sample(
                      photo.uri,
                      e.nativeEvent.locationX / width,
                      ((e.nativeEvent.locationY / width) * photo.width) /
                        photo.height,
                    )
                  }
                >
                  <View pointerEvents="none" style={{ flex: 1 }}>
                    <Image
                      source={photo}
                      style={{ width: "100%", height: "100%" }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        left: `${point[0] * 100}%`,
                        top: `${point[1] * 100}%`,
                        margin: -15,
                        width: 30,
                        height: 30,
                        borderWidth: 3,
                        borderColor: "white",
                        borderRadius: 15,
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        bottom: 8,
                        right: 8,
                        width: 82,
                        height: 82,
                        overflow: "hidden",
                        borderRadius: 41,
                        borderColor: "white",
                        borderWidth: 2,
                      }}
                    >
                      <Image
                        source={photo}
                        style={{
                          width: width * 3,
                          height: (width * 3 * photo.height) / photo.width,
                          left: 39 - point[0] * width * 3,
                          top:
                            39 -
                            (point[1] * width * 3 * photo.height) / photo.width,
                        }}
                      />
                    </View>
                  </View>
                </Pressable>
              ) : mode === "Camera" && active && permission?.granted ? (
                <View
                  style={{
                    height: Math.min(350, Math.max(160, viewport.height - 435)),
                    borderRadius: 12,
                    overflow: "hidden",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CameraView
                    facing="back"
                    ref={ref}
                    style={{ position: "absolute", inset: 0 }}
                  />
                  <View
                    pointerEvents="none"
                    style={{
                      width: 52,
                      height: 52,
                      borderColor: t.onPhoto,
                      borderWidth: 2,
                      borderRadius: 14,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: t.onPhoto,
                      }}
                    />
                  </View>
                </View>
              ) : null}
              {mode === "Camera" && !permission?.granted ? (
                <Button
                  title="Allow camera"
                  onPress={() =>
                    void ask().then((r) => {
                      if (!r.granted)
                        setError(
                          "Camera access is off. Use Gallery or Spectrum.",
                        );
                    })
                  }
                />
              ) : (
                <Button
                  title={
                    mode === "Gallery"
                      ? "Choose photo"
                      : photo
                        ? "Resample"
                        : "Freeze and sample"
                  }
                  disabled={busy}
                  onPress={() =>
                    photo && mode === "Camera"
                      ? setPhoto(undefined)
                      : void capture()
                  }
                />
              )}
              <Label meta>
                Tap the fabric in the still image. Lighting affects this
                approximate match.
              </Label>
              {photo && (
                <Button
                  title="Adjust shade"
                  variant="secondary"
                  onPress={() => setMode("Spectrum")}
                />
              )}
            </>
          )}
          {!!error && <Notice message={error} />}
          <Row>
            <View
              style={{
                height: 54,
                width: 54,
                borderRadius: 12,
                backgroundColor: validHex(hex) ? hex : t.border,
              }}
            />
            {!background && (
              <View style={{ flex: 1 }}>
                <Field
                  label="Colour name"
                  maxLength={32}
                  value={name}
                  onChangeText={(v) => {
                    setName(v);
                    setCustom(!!v);
                  }}
                />
              </View>
            )}
            <View style={background ? { flex: 1 } : { width: 116 }}>
              <Field
                label="Hex"
                value={hex}
                maxLength={7}
                onChangeText={(v) =>
                  validHex(v) ? apply(v.toUpperCase()) : setHex(v)
                }
              />
            </View>
          </Row>
          {!validHex(hex) && (
            <Notice message="Enter # followed by six hexadecimal digits." />
          )}
          {recent.length > 0 && (
            <>
              <Label>Recently used</Label>
              <Row>
                {recent.map((c) => (
                  <Pressable
                    key={c}
                    accessibilityLabel={c}
                    onPress={() => apply(c)}
                    style={{
                      backgroundColor: c,
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      borderWidth: 1,
                      borderColor: t.border,
                    }}
                  />
                ))}
              </Row>
            </>
          )}
        </ScrollView>
        <Button
          title="Use this colour"
          disabled={
            busy ||
            !validHex(hex) ||
            (!background && !name.trim()) ||
            !!error ||
            (mode !== "Spectrum" && !photo)
          }
          onPress={() => {
            try {
              Storage.setItemSync(
                scope + ".shades",
                JSON.stringify(
                  [hex, ...recent.filter((c) => c !== hex)].slice(0, 8),
                ),
              );
            } catch {}
            choose(background ? hex : name.trim() + " " + hex);
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}
