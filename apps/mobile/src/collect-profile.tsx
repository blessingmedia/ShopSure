import React, { useState } from "react";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Collect from "@shopsure/core/domain/collect.js";
import { useDemo, context } from "./state";
import {
  Card,
  Heading,
  Label,
  Field,
  Button,
  Notice,
  Empty,
  Photo,
} from "./ui";

export function CollectEmployeePanel({
  onParcel,
}: {
  onParcel: (id?: string) => void;
}) {
  const { state, mutate, busy } = useDemo(),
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
    [notice, setNotice] = useState("");
  if (!state || !profile || !user) return null;
  const notifications = Collect.collectNotifications(state, user);
  const save = async () => {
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
    }
  };
  const photo = async () => {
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
    }
  };
  return (
    <>
      <Card>
        <Heading>Personal profile</Heading>
        <Label meta>
          Use fictional demo details. Assignment changes require your
          supervisor.
        </Label>
        {form.avatarUrl && <Photo name={form.avatarUrl} height={160} />}
        <Button
          title="Choose profile photo"
          variant="secondary"
          onPress={() => void photo()}
        />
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
        {error && <Notice message={error} retry={() => void save()} />}
        {notice && <Label>{notice}</Label>}
        <Button
          title="Save personal profile"
          disabled={busy}
          onPress={() => void save()}
        />
      </Card>
      <Heading>Staff notifications</Heading>
      {!notifications.length ? (
        <Empty
          title="No centre updates"
          action="Review parcels"
          onPress={() => onParcel()}
        />
      ) : (
        notifications.map((n) => (
          <Card key={n.id}>
            <Label strong>{n.title}</Label>
            <Label>{n.body}</Label>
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
          </Card>
        ))
      )}
    </>
  );
}
