import React, { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { assets } from "./assets";
import { Label, Photo, useTokens } from "./ui";
import { useReducedMotion } from "./motion";

export function DetailGallery({ photos, name, available, onZoom }: {
  photos: string[]; name: string; available: boolean; onZoom?: (photo: string) => void;
}) {
  const t = useTokens(), reduced = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(0), [page, setPage] = useState(0);
  const rail = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const main = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const railWidth = 56, gap = 8, tile = 56;
  const mainWidth = Math.max(1, (width || windowWidth - 32) - (photos.length > 1 ? railWidth + gap : 0));
  const height = Math.min(300, mainWidth * 1.05);
  const current = Math.min(page, Math.max(0, photos.length - 1));
  function select(index: number) {
    setPage(index);
    main.current?.scrollTo({ x: index * mainWidth, animated: !reduced });
    rail.current?.scrollTo({ y: Math.max(0, index * (tile + gap) - height + tile), animated: !reduced });
  }
  return <View testID="detail-gallery" onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: "row", height, gap }}>
    <View testID="gallery-main" style={{ flex: 1, minWidth: 0, height, borderRadius: 12, overflow: "hidden", backgroundColor: t.accent }}>
      {photos.length ? <ScrollView ref={main} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={e => {
          const index = Math.max(0, Math.min(photos.length - 1, Math.round(e.nativeEvent.contentOffset.x / mainWidth)));
          setPage(index);
          rail.current?.scrollTo({y: Math.max(0, index * (tile + gap) - height + tile), animated: !reduced});
        }}>
        {photos.map((photo, i) => <Pressable key={photo + i} accessibilityRole={onZoom ? "button" : undefined}
          accessibilityLabel={onZoom ? "Zoom product photograph" : undefined}
          onPress={() => onZoom?.(photo)} style={{ width: mainWidth, height }}>
          <Photo name={photo} height={height} fit="contain" label={name + ", photograph " + (i + 1)} />
        </Pressable>)}
      </ScrollView> : <View style={{flex:1, alignItems:"center", justifyContent:"center"}}><Label meta>Photo unavailable</Label></View>}
      <View pointerEvents="none" style={{position:"absolute", top:8, left:8, borderRadius:12, paddingHorizontal:9, paddingVertical:5, backgroundColor:t.card, flexDirection:"row", alignItems:"center", gap:5}}>
        <View style={{width:7,height:7,borderRadius:4,backgroundColor:available?t.primary:t.danger}} />
        <Text style={{fontSize:12,fontFamily:"Inter-SemiBold",color:t.foreground}}>{available ? "In Stock" : "Out of stock"}</Text>
      </View>
      {photos.length > 1 && <View pointerEvents="none" style={{position:"absolute",bottom:8,right:8,borderRadius:12,paddingHorizontal:8,paddingVertical:4,backgroundColor:t.card}}>
        <Label meta>{current + 1} / {photos.length}</Label>
      </View>}
    </View>
    {photos.length > 1 && <ScrollView ref={rail} testID="gallery-thumbnails" nestedScrollEnabled showsVerticalScrollIndicator={false}
      style={{width:railWidth,height,flexGrow:0,flexShrink:0}} contentContainerStyle={{gap}}>
      {photos.map((photo,index)=><Pressable key={photo+index} accessibilityRole="button"
        accessibilityLabel={"View photograph "+(index+1)} accessibilityState={{selected:current===index}} onPress={()=>select(index)}
        style={{width:tile,height:tile,borderWidth:2,borderRadius:10,borderColor:current===index?t.primary:t.border,overflow:"hidden"}}>
        <Image source={assets[photo] || {uri:photo}} contentFit="cover" style={{width:"100%",height:"100%"}} accessibilityLabel={name+", thumbnail "+(index+1)} />
      </Pressable>)}
    </ScrollView>}
  </View>;
}

// Limit by characters so the same control works on native and web.
// Never truncate a short description or fabricate missing product facts.
export function ProductDescription({ text }: { text: string }) {
  const t = useTokens(), [expanded,setExpanded] = useState(false);
  const content = text.trim();
  if (!content) return null;
  const long = content.length > 150;
  const excerpt = content.slice(0, 150).replace(/\s+\S*$/, "") || content.slice(0,150);
  return <View style={{gap:4}}>
    <Label strong>Product details</Label>
    <Text style={{fontSize:14,lineHeight:21,color:t.foreground,fontFamily:"Inter-Regular"}}>
      {long && !expanded ? excerpt+"… " : content+" "}
      {long && <Text accessibilityRole="button" accessibilityLabel={expanded?"Read Less":"Read More"}
        accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)}
        style={{color:t.primary,fontFamily:"Inter-SemiBold"}}>{expanded?"Read Less":"Read More"}</Text>}
    </Text>
  </View>;
}
