import React from "react";
import { Pressable, Text, View, type TextInputProps } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Path } from "react-native-svg";
import { BrandLogo, Field, Label, useTokens } from "./ui";

function GoogleMark() {
  return <Svg width={20} height={20} viewBox="0 0 48 48" accessible={false}>
    <Path fill="#4285F4" d="M43.61 20.46H42V20H24v8h11.3a12 12 0 0 1-4.39 6.36l6.19 4.8C40.72 35.82 44 30.9 44 24c0-1.19-.14-2.37-.39-3.54Z" />
    <Path fill="#34A853" d="M24 44c5.17 0 9.52-1.71 12.69-4.64l-6.19-4.8A12 12 0 0 1 12.7 28l-6.4 4.97A20 20 0 0 0 24 44Z" />
    <Path fill="#FBBC05" d="M12.7 28a12 12 0 0 1 0-8l-6.4-4.97a20 20 0 0 0 0 17.94L12.7 28Z" />
    <Path fill="#EA4335" d="M24 12c3.13 0 5.94 1.08 8.15 3.2l6.11-6.11C34.58 5.66 29.17 4 24 4A20 20 0 0 0 6.3 15.03L12.7 20A12 12 0 0 1 24 12Z" />
  </Svg>;
}

export function AuthHeader({ onBack, disabled = false }: { onBack: () => void; disabled?: boolean }) {
  const t = useTokens();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 4 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" disabled={disabled} onPress={onBack}
      style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name="arrow-back" size={22} color={t.foreground} />
    </Pressable>
    <BrandLogo style={{ width: 128, height: 44 }} />
  </View>;
}

export function AuthLink({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const t = useTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 44, alignSelf: "center", justifyContent: "center", opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
    <Text style={{ fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20, color: t.primary, textAlign: "center" }}>{title}</Text>
  </Pressable>;
}

export function PasswordField({ visible, onToggle, ...props }: TextInputProps & {visible:boolean;onToggle:()=>void}) {
  const t=useTokens();
  return <Field {...props} label="Password" secureTextEntry={!visible}
    trailing={<Pressable accessibilityRole="button" accessibilityLabel={visible?"Hide password":"Show password"}
      accessibilityState={{selected:visible}} onPress={onToggle}
      style={{width:44,minHeight:44,alignItems:"center",justifyContent:"center"}}>
      <Ionicons name={visible?"eye-off-outline":"eye-outline"} size={21} color={t.muted} accessible={false} />
    </Pressable>} />;
}

// DR-214: visible branded placeholders, disabled until verified OAuth integration.
export function AuthSocialOptions() {
  const t = useTokens();
  return <View style={{ gap: 8 }}>
    {(["Google", "Apple"] as const).map(provider => (
      <Pressable key={provider} disabled accessible accessibilityRole="button" accessibilityLabel={"Continue with " + provider}
        accessibilityState={{ disabled: true }}
        style={{ minHeight: 44, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, opacity: 0.75, borderRadius: 10, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 12 }}>
        <View style={{ width: 24, alignItems: "center" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {provider === "Google" ? <GoogleMark /> : <Ionicons name="logo-apple" size={22} color={t.foreground} />}
        </View>
        <View style={{ flex: 1 }}><Text style={{ fontFamily: "Inter-SemiBold", fontSize: 14, color: t.muted, textAlign: "center" }}>Continue with {provider}</Text></View>
        <View style={{ width: 24 }} />
      </Pressable>
    ))}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
      <Label meta>OR</Label>
      <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
    </View>
  </View>;
}
