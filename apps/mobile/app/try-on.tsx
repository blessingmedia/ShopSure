import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useDemo } from "../src/state";
import { canShop, CustomerAccess } from "../src/customer-access";
import { useCustomerPhoto } from "../src/customer-photo";
import { eligibleForPreview, tryOnPreviewService } from "../src/try-on-service";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Photo,
  Row,
  Notice,
  Empty,
} from "../src/ui";

function TryOn() {
  const { productId, size, color, edit } = useLocalSearchParams<{
    productId: string;
    size?: string;
    color?: string;
    edit?: string;
  }>();
  const { state } = useDemo(),
    media = useCustomerPhoto(),
    [preview, setPreview] = useState(false);
  useEffect(() => setPreview(false), [media.photo]);
  if (!canShop(state))
    return (
      <CustomerAccess
        intent={{ next: "try-on", productId, size, color, edit }}
      />
    );
  const product = state?.catalog.find(
    (p) => p.id === productId && eligibleForPreview(p),
  );
  if (!product)
    return (
      <Screen title="Try It On Me">
        <Empty title="Preview is available for clothing styles" />
      </Screen>
    );
  const result =
    preview && media.photo
      ? tryOnPreviewService.create(product, media.photo, color)
      : null;
  return (
    <Screen
      title="Try It On Me"
      footer={
        <Button
          title="Back to product"
          onPress={() =>
            router.dismissTo({
              pathname: "/product/[id]",
              params: {
                id: product.id,
                size: size || "",
                color: color || "",
                edit: edit || "",
              },
            })
          }
        />
      }
    >
      <Card>
        <Heading>Demo style board</Heading>
        <Label>
          Compare your photo beside {product.name}. This preview does not apply
          clothing to your body or calculate fit.
        </Label>
        <Label meta>
          Use a clear photo you’re comfortable viewing on this phone. Crop it in
          the native picker. Nothing is uploaded, and the temporary preview is
          cleared when you leave.
        </Label>
        <Label meta>This is not an AI try-on or a size guarantee.</Label>
        <Row>
          <Button
            title="Camera"
            disabled={media.picking}
            variant="secondary"
            onPress={() => void media.choose("camera")}
          />
          <Button
            title="Choose photo from gallery"
            disabled={media.picking}
            onPress={() => void media.choose("gallery")}
          />
        </Row>
        {media.picking && <Label meta>Choose and crop your photo.</Label>}
        {!!media.error && (
          <Notice
            message={media.error}
            retry={() => void media.choose("gallery")}
          />
        )}
      </Card>
      {!!media.photo && (
        <>
          <Photo
            name={media.photo}
            height={220}
            fit="contain"
            label="Your selected preview photograph"
          />
          <Button title="Show demo preview" onPress={() => setPreview(true)} />
          <Button
            title="Remove my photo"
            variant="secondary"
            onPress={media.clear}
          />
        </>
      )}
      {result && (
        <Card>
          <Label strong>Local style comparison</Label>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1, gap: 8 }}>
              <Photo
                name={result.personalPhoto}
                aspectRatio={0.75}
                fit="contain"
                label="Your cropped photograph"
              />
              <Label meta>Your photo</Label>
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Photo
                name={result.productImage}
                aspectRatio={0.75}
                fit="contain"
                label={product.name}
              />
              <Label meta>Your selected style</Label>
            </View>
          </View>
          <Label meta>
            Compare the styling, then use the product’s sizing guide before
            choosing a size.
          </Label>
        </Card>
      )}
    </Screen>
  );
}

export default function Page() { return apiOrigin ? <LiveProtected title="Try it on" reason="Sign in to explore try-on when available." /> : <TryOn />; }
