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
export function ShoppingEmpty({kind="catalogue",title,description,action,onPress,secondary}:{kind?:"catalogue"|"wishlist"|"orders";title:string;description:string;action:string;onPress:()=>void;secondary?:{title:string;onPress:()=>void}}){
 const t=useTokens();
 const icon=kind==="orders"?"receipt-outline":kind==="wishlist"?"heart-outline":"search-outline";
 return <View style={{alignItems:"center",gap:12,paddingVertical:28,paddingHorizontal:12}}>
  <View style={{width:88,height:88,borderRadius:44,backgroundColor:t.accent,alignItems:"center",justifyContent:"center"}}><Ionicons name={icon} size={40} color={t.primary}/><View style={{position:"absolute",right:2,bottom:2,width:27,height:27,borderRadius:14,backgroundColor:t.card,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:t.border}}><Ionicons name="sparkles-outline" size={15} color={t.primary}/></View></View>
  <Text accessibilityRole="header" style={{fontSize:20,lineHeight:26,textAlign:"center",fontFamily:"Inter-SemiBold",color:t.foreground}}>{title}</Text>
  <Text style={{fontSize:14,lineHeight:21,textAlign:"center",color:t.muted,fontFamily:"Inter-Regular",maxWidth:300}}>{description}</Text>
  <View style={{alignSelf:"stretch",maxWidth:300,gap:8,marginTop:4}}><Button title={action} shape="pill" onPress={onPress}/>{secondary&&<Button title={secondary.title} variant="outline" shape="pill" onPress={secondary.onPress}/>}</View>
 </View>;
}
