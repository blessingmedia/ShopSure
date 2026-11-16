import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import qrcode from "qrcode-generator";

// Machine-readable artwork needs a fixed black/white contrast and quiet zone,
// independent of the application's light/dark surface colors.
export function CredentialQR({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const { dimension, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let path = "";
    for (let row = 0; row < count; row++)
      for (let column = 0; column < count; column++)
        if (qr.isDark(row, column)) path += `M${column + 4} ${row + 4}h1v1h-1z`;
    return { dimension: count + 8, path };
  }, [value]);
  return (
    <View style={{ alignItems: "center" }}>
      <Svg
        accessibilityRole="image"
        accessibilityLabel={label}
        width={240}
        height={240}
        viewBox={`0 0 ${dimension} ${dimension}`}
      >
        <Rect width={dimension} height={dimension} fill="white" />
        <Path d={path} fill="black" />
      </Svg>
    </View>
  );
}
