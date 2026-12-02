import React, { useRef, useState } from "react";
import { View } from "react-native";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Collect from "@shopsure/core/domain/collect.js";
import { useDemo, context } from "./state";
import { Card, Heading, Label, Field, Button, Notice, Photo, Row } from "./ui";

export function CollectEmployeePanel({
  onParcel,
  section = "all",
}: {
  onParcel: (id?: string) => void;
  section?: "all" | "edit" | "notifications";
}) {
  const { state, mutate, busy, reload } = useDemo(),
    user = state?.session;
  const profile =
    state && user?.role === "pickup"
      ? Collect.employeeProfile(state, user)
      : null;
  const [form, setForm] = useState({
      fullName: profile?.fullName || user?.name || "",
      email: profile?.email || "",
      phone: profile?.phone || "",
      avatarUrl: profile?.avatarUrl || "",
    }),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [picking, setPicking] = useState(false);
  const pending = useRef(false),
    retry = useRef<"save" | "photo">("save");
  if (!state || !profile || !user) return null;
  const notifications = Collect.collectNotifications(state, user);
  const save = async () => {
    if (pending.current || picking) return;
    pending.current = true;
    retry.current = "save";
    try {
      await mutate((s) =>
        Collect.saveCollectEmployeeProfile(s, user, form, context()),
      );
      setError("");
      setNotice(
        "Personal profile saved. Your assigned centre and permissions are unchanged.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  const photo = async () => {
    if (pending.current || picking) return;
    setPicking(true);
    retry.current = "photo";
    try {
      const permission = await Picker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw Error(
          "Photo access denied. Allow access in Android settings and retry.",
        );
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;
      const manipulation = ImageManipulator.manipulate(result.assets[0].uri);
      manipulation.resize({ width: 512 });
      const rendered = await manipulation.renderAsync();
      const encoded = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.8,
        base64: true,
      });
      if (!encoded.base64) throw Error("Could not read the selected photo.");
      setForm((f) => ({
        ...f,
        avatarUrl: "data:image/jpeg;base64," + encoded.base64,
      }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPicking(false);
    }
  };
  return (
    <>
      {section === "notifications" && error && (
        <Notice
          message={error}
          retry={() => {
            setError("");
            void reload();
          }}
        />
      )}
      {section !== "notifications" && (
        <Card>
          <Heading>Personal profile</Heading>
          <Label meta>
            Use fictional demo details. Assignment changes require your
            supervisor.
          </Label>
          {form.avatarUrl && (
            <Photo
              name={form.avatarUrl}
              label="Staff photo preview"
              height={160}
            />
          )}
          {form.avatarUrl && (
            <View style={{ alignItems: "flex-start" }}>
              <Button
                title="Remove profile photo"
                icon="trash-outline"
                variant="outline"
                disabled={busy || picking}
                onPress={() =>
                  setForm((current) => ({ ...current, avatarUrl: "" }))
                }
              />
            </View>
          )}
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title="Choose profile photo"
              variant="secondary"
              disabled={busy || picking}
              onPress={() => void photo()}
            />
          </View>
          <Field
            label="Full name"
            value={form.fullName}
            onChangeText={(fullName) => setForm((f) => ({ ...f, fullName }))}
          />
          <Field
            label="Staff email (optional)"
            value={form.email}
            onChangeText={(email) => setForm((f) => ({ ...f, email }))}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            label="Staff phone (optional)"
            value={form.phone}
            onChangeText={(phone) => setForm((f) => ({ ...f, phone }))}
            keyboardType="phone-pad"
          />
          {error && (
            <Notice
              message={error}
              retry={() =>
                retry.current === "photo" ? void photo() : void save()
              }
            />
          )}
          {!!notice && <Notice tone="success" message={notice} />}
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title="Save personal profile"
              disabled={busy || picking}
              onPress={() => void save()}
            />
          </View>
        </Card>
      )}
      {section !== "edit" && (
        <>
          <Heading>Staff notifications</Heading>
          {!notifications.length ? (
            <Card>
              <Label strong>No centre updates</Label>
              <View style={{ alignItems: "flex-start" }}>
                <Button
                  title="Review parcels"
                  variant="outline"
                  onPress={() => onParcel()}
                />
              </View>
            </Card>
          ) : (
            notifications.map((n) => (
              <Card key={n.id}>
                <Label strong>{n.title}</Label>
                <Label>{n.body}</Label>
                <Row>
                  <Button
                    title="Open parcel"
                    variant="secondary"
                    onPress={() => onParcel(n.parcelId)}
                  />
                  <Button
                    title={n.read ? "Read" : "Mark read"}
                    variant="secondary"
                    disabled={n.read || busy}
                    onPress={() =>
                      void mutate((s) =>
                        Collect.markCollectNotificationsRead(
                          s,
                          user,
                          [n.id],
                          context(),
                        ),
                      ).catch((e) => setError(e.message))
                    }
                  />
                </Row>
              </Card>
            ))
          )}
        </>
      )}
    </>
  );
}
