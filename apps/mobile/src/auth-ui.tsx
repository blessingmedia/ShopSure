import React from "react";
import { Pressable, Text, View, type TextInputProps } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandLogo, Field, useTokens } from "./ui";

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

// Only configured, functioning providers belong on customer-facing screens.
// Provider integration is tracked in Linear, not advertised as a disabled button.
export function PasswordField({ visible, onToggle, ...props }: TextInputProps & {visible:boolean;onToggle:()=>void}) {
  const t=useTokens();
  return <Field {...props} label="Password" secureTextEntry={!visible}
    trailing={<Pressable accessibilityRole="button" accessibilityLabel={visible?"Hide password":"Show password"}
      accessibilityState={{selected:visible}} onPress={onToggle}
      style={{width:44,minHeight:44,alignItems:"center",justifyContent:"center"}}>
      <Ionicons name={visible?"eye-off-outline":"eye-outline"} size={21} color={t.muted} accessible={false} />
    </Pressable>} />;
}
