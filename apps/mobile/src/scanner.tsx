import React, { useEffect, useRef, useState } from "react";
import { AppState, Modal, View, Linking } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Screen, Label, Button, Field, Notice } from "./ui";
export function Scanner({
  purpose,
  onCode,
  manualLabel = "Manual credential",
}: {
  purpose: string;
  onCode: (code: string) => Promise<void>;
  manualLabel?: string;
}) {
  const [open, setOpen] = useState(false),
    [permission, requestPermission] = useCameraPermissions(),
    [manual, setManual] = useState(""),
    [error, setError] = useState(""),
    [active, setActive] = useState(AppState.currentState === "active"),
    [busy, setBusy] = useState(false),
    locked = useRef(false);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  const submit = async (value: string) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await onCode(value);
      setOpen(false);
      setManual("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Label meta>
        {purpose}. Scan the matching QR or enter its manual credential.
      </Label>
      <Field
        label={manualLabel}
        value={manual}
        autoCapitalize="none"
        onChangeText={(value) => {
          setManual(value);
          locked.current = false;
        }}
        multiline
      />
      <Button
        title={busy ? "Checking…" : "Verify manual code"}
        disabled={busy || !manual.trim()}
        onPress={() => void submit(manual)}
      />
      <Button
        title="Scan QR with camera"
        variant="secondary"
        onPress={() => {
          locked.current = false;
          setError("");
          setOpen(true);
        }}
      />
      {error && (
        <Notice
          message={error}
          retry={() => {
            locked.current = false;
            void submit(manual);
          }}
        />
      )}
      <Modal
        visible={open}
        onRequestClose={() => setOpen(false)}
        animationType="slide"
      >
        <Screen title="Scan credential" back={false}>
          <Label>{purpose}</Label>
          {!permission?.granted ? (
            <>
              <Label>
                Camera access is needed for scanning. Manual entry remains
                available.
              </Label>
              <Button
                title={
                  permission?.canAskAgain === false
                    ? "Open camera settings"
                    : "Allow camera"
                }
                onPress={() => {
                  if (permission?.canAskAgain === false)
                    void Linking.openSettings();
                  else void requestPermission();
                }}
              />
            </>
          ) : (
            open &&
            active && (
              <CameraView
                style={{ height: 320, width: "100%" }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={
                  busy || locked.current
                    ? undefined
                    : ({ data }) => void submit(data)
                }
                onMountError={() =>
                  setError(
                    "Camera unavailable. Close the scanner and use manual entry.",
                  )
                }
              />
            )
          )}
          {error && <Notice message={error} />}
          <Button
            title="Scan again"
            variant="secondary"
            onPress={() => {
              locked.current = false;
              setError("");
            }}
          />
          <Button title="Close scanner" onPress={() => setOpen(false)} />
        </Screen>
      </Modal>
    </View>
  );
}
