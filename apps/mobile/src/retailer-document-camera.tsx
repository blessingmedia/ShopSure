import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { discardCustomerPhoto } from "./customer-photo";
import { Button, Card, Heading, Label, Notice, Screen } from "./ui";

export type IdentityPhoto = { mime: "image/jpeg"; bytes: ArrayBuffer };

function discard(uri: string | null) {
  try {
    discardCustomerPhoto(uri);
  } catch {
    // The image remains in the app-private temporary cache until OS eviction.
  }
}

export function RetailerDocumentCamera({
  passport,
  uploading,
  notice,
  onClose,
  onConfirm,
}: {
  passport: boolean;
  uploading: boolean;
  notice: string;
  onClose: () => void;
  onConfirm: (photo: IdentityPhoto) => Promise<void>;
}) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [active, setActive] = useState(AppState.currentState === "active");
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const camera = useRef<CameraView>(null);
  const file = useRef<string | null>(null);
  const mounted = useRef(true);
  const generation = useRef(0);
  const lock = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const events = AppState.addEventListener("change", (state) => {
      setActive(state === "active");
      if (state === "active") {
        void getPermission().catch(() =>
          setError("Camera access could not be checked."),
        );
      } else {
        generation.current++;
        setReady(false);
      }
    });
    return () => {
      mounted.current = false;
      generation.current++;
      events.remove();
      discard(file.current);
      file.current = null;
    };
  }, [getPermission]);

  async function capture() {
    if (!camera.current || !active || !ready || lock.current) return;
    lock.current = true;
    setCapturing(true);
    setError("");
    const current = generation.current;
    let original: string | null = null;
    let pending: string | null = null;
    try {
      const photo = await camera.current.takePictureAsync({
        quality: 0.85,
        exif: false,
        skipProcessing: false,
        shutterSound: true,
      });
      if (!photo) throw new Error();
      original = photo.uri;
      if (current !== generation.current || !mounted.current) return;
      const context = ImageManipulator.manipulate(original);
      if (Math.max(photo.width, photo.height) > 2000) {
        context.resize(
          photo.width >= photo.height ? { width: 2000 } : { height: 2000 },
        );
      }
      const image = await context.renderAsync();
      const encoded = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.86,
      });
      pending = encoded.uri;
      if (current !== generation.current || !mounted.current) return;
      const captured = new File(pending);
      if (!captured.size || captured.size > 5 * 1024 * 1024) {
        setError("This photo could not be used. Retake it in even light.");
        return;
      }
      file.current = pending;
      pending = null;
      setReady(false);
      setPreview(file.current);
    } catch {
      if (mounted.current && current === generation.current)
        setError("The camera did not take a photo. Try again.");
    } finally {
      discard(original);
      discard(pending);
      lock.current = false;
      if (mounted.current) setCapturing(false);
    }
  }

  async function confirm() {
    if (!file.current || lock.current || uploading) return;
    lock.current = true;
    setError("");
    try {
      const bytes = await new File(file.current).arrayBuffer();
      if (mounted.current) await onConfirm({ mime: "image/jpeg", bytes });
    } catch {
      if (mounted.current)
        setError("Could not prepare this photo. Retake it and try again.");
    } finally {
      lock.current = false;
    }
  }

  function retake() {
    if (lock.current || uploading) return;
    discard(file.current);
    file.current = null;
    setPreview(null);
    setError("");
  }

  function close() {
    if (!uploading && !lock.current) onClose();
  }

  const name = passport ? "passport details page" : "front of your national ID";
  return (
    <Modal visible onRequestClose={close}>
      <Screen
        title={preview ? "Review photo" : "Capture document"}
        back={false}
        density="compact"
      >
        <Card>
          <Heading>
            {preview ? "Check that it’s readable" : "Position your document"}
          </Heading>
          <Label>
            {preview
              ? "Make sure all four corners and every line of text are visible."
              : `Place the ${name} inside the guide. Keep it flat and avoid glare.`}
          </Label>
          {preview ? (
            <Image
              source={{ uri: preview }}
              contentFit="contain"
              cachePolicy="none"
              accessibilityLabel="Captured identity document preview"
              accessible
              style={{ width: "100%", aspectRatio: 1 }}
            />
          ) : Platform.OS === "web" ? (
            <Label>
              Open ShopSure on Android or iPhone to take this photo.
            </Label>
          ) : !permission?.granted ? (
            <>
              <Label>Allow camera access to photograph your document.</Label>
              <Button
                title={
                  permission?.canAskAgain === false
                    ? "Open camera settings"
                    : "Allow camera"
                }
                disabled={!permission}
                onPress={() => {
                  const action =
                    permission?.canAskAgain === false
                      ? Linking.openSettings()
                      : requestPermission();
                  void action.catch(() =>
                    setError("Camera access could not be opened. Try again."),
                  );
                }}
              />
            </>
          ) : active ? (
            <>
              <View
                style={{ width: "100%", aspectRatio: 1, overflow: "hidden" }}
              >
                <CameraView
                  key={attempt}
                  ref={camera}
                  facing="back"
                  flash={flash ? "on" : "off"}
                  style={StyleSheet.absoluteFill}
                  onCameraReady={() => setReady(true)}
                  onMountError={() => {
                    setReady(false);
                    setError(
                      "The camera could not start. Try opening it again.",
                    );
                  }}
                />
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[
                    StyleSheet.absoluteFill,
                    { justifyContent: "center", alignItems: "center" },
                  ]}
                >
                  <View
                    style={{
                      width: "87%",
                      aspectRatio: passport ? 1.38 : 1.59,
                      borderWidth: 2,
                      borderColor: "white",
                    }}
                  />
                </View>
              </View>
              <Button
                title={flash ? "Turn flash off" : "Turn flash on"}
                variant="outline"
                disabled={!ready || capturing}
                onPress={() => setFlash(!flash)}
              />
              <Button
                title={capturing ? "Taking photo…" : "Take photo"}
                disabled={!ready || capturing}
                onPress={() => void capture()}
              />
            </>
          ) : (
            <Label meta>Return to ShopSure to continue with the camera.</Label>
          )}
          {(error || notice) && (
            <Notice
              message={error || notice}
              retry={
                !preview && permission?.granted && !ready
                  ? () => {
                      setError("");
                      setAttempt((value) => value + 1);
                    }
                  : undefined
              }
              retryLabel="Restart camera"
            />
          )}
          {preview && (
            <>
              <Button
                title={uploading ? "Uploading photo…" : "Confirm photo"}
                disabled={uploading}
                onPress={() => void confirm()}
              />
              <Button
                title="Retake photo"
                variant="outline"
                disabled={uploading}
                onPress={retake}
              />
            </>
          )}
          <Button
            title="Back to application"
            variant="outline"
            disabled={capturing || uploading}
            onPress={close}
          />
        </Card>
      </Screen>
    </Modal>
  );
}
