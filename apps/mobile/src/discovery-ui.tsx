import React from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Field, Label, Heading, useTokens } from "./ui";
import { router } from "expo-router";

export function SearchHeader({query,onChange,label="Search styles"}:{query:string;onChange:(value:string)=>void;label?:string}){
 const t=useTokens();
 return <View style={{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:12,paddingVertical:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)")} style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}><Ionicons name="arrow-back" size={22} color={t.foreground}/></Pressable>
   <View style={{flex:1,minWidth:0,position:"relative"}}>
     <View pointerEvents="none" style={{position:"absolute",left:12,top:14,zIndex:1}}><Ionicons name="search-outline" size={19} color={t.muted}/></View>
     <Field label={label} hideLabel value={query} onChangeText={onChange} placeholder="What are you looking for?" returnKeyType="search" maxLength={80} style={{paddingLeft:38}}
       trailing={query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={()=>onChange("")} style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}><Ionicons name="close-circle" size={20} color={t.muted}/></Pressable>:undefined}/>
   </View>
 </View>;
}
export function SearchSuggestions({onSelect}:{onSelect:(term:string)=>void}){
 const t=useTokens();
 const terms=["Dress","Blazer","Handbag","Hoodie","Shoes","Sunglasses"];
 return <View style={{gap:18}}>
  <View style={{gap:4}}><Heading>Find your next look</Heading><Label>Discover something that feels like you.</Label></View>
  <View style={{gap:8}}><Label strong>Explore by style</Label>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {terms.map(term=><Pressable key={term} accessibilityRole="button" accessibilityLabel={term.toLowerCase()} onPress={()=>onSelect(term.toLowerCase())} style={({pressed})=>({minHeight:44,paddingHorizontal:12,flexDirection:"row",alignItems:"center",gap:7,borderWidth:1,borderColor:t.border,borderRadius:22,backgroundColor:t.card,opacity:pressed?0.65:1})}><Ionicons name="search-outline" size={15} color={t.muted}/><Text style={{fontSize:14,color:t.foreground,fontFamily:"Inter-Medium"}}>{term}</Text></Pressable>)}
   </View>
  </View>
 </View>;
}
export function CatalogueGridSkeleton() {
  const { accent } = useTokens();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading products" style={{ flexDirection: "row", gap: 10 }}>
      {[0, 1].map((column) => (
        <View key={column} style={{ flex: 1, gap: 8 }}>
          <View style={{ aspectRatio: 0.83, borderRadius: 12, backgroundColor: accent }} />
          <View style={{ width: "80%", height: 14, borderRadius: 4, backgroundColor: accent }} />
          <View style={{ width: "45%", height: 14, borderRadius: 4, backgroundColor: accent }} />
        </View>
      ))}
    </View>
  );
}

const shoppingStateIcons = {
  catalogue: "storefront-outline",
  search: "search-outline",
  connection: "cloud-offline-outline",
  wishlist: "heart-outline",
  orders: "receipt-outline",
} as const;

export function ShoppingEmpty({
  kind = "catalogue",
  title,
  description,
  action,
  onPress,
  secondary,
}: {
  kind?: keyof typeof shoppingStateIcons;
  title: string;
  description: string;
  action: string;
  onPress: () => void;
  secondary?: { title: string; onPress: () => void };
}) {
  const t = useTokens();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ alignItems: "center", gap: 16, paddingVertical: 28, paddingHorizontal: 12 }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: t.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={shoppingStateIcons[kind]} size={30} color={t.primary} aria-hidden />
      </View>
      <View style={{ alignItems: "center", gap: 6, maxWidth: 300 }}>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 20, lineHeight: 26, textAlign: "center", fontFamily: "Inter-SemiBold", color: t.foreground }}
        >
          {title}
        </Text>
        <Text style={{ fontSize: 14, lineHeight: 21, textAlign: "center", color: t.muted, fontFamily: "Inter-Regular" }}>
          {description}
        </Text>
      </View>
      <View style={{ alignSelf: "stretch", maxWidth: 300, gap: 8 }}>
        <Button title={action} shape="pill" onPress={onPress} />
        {secondary && <Button title={secondary.title} variant="outline" shape="pill" onPress={secondary.onPress} />}
      </View>
    </View>
  );
}
