import React from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Label, Heading, useTokens } from "./ui";
import { router } from "expo-router";
type Icon=React.ComponentProps<typeof Ionicons>["name"];
export type OrderGroup="processing"|"transit"|"collection"|"completed";
const groups:{key:OrderGroup;label:string;icon:Icon}[]=[
 {key:"processing",label:"Processing",icon:"cube-outline"},
 {key:"transit",label:"On the way",icon:"car-outline"},
 {key:"collection",label:"To collect",icon:"storefront-outline"},
 {key:"completed",label:"Completed",icon:"checkmark-circle-outline"},
];
export function orderGroup(status:string):OrderGroup|undefined{
 const s=status.toLowerCase();
 if(["placed","confirmed","preparing for shopsure collection","preparing","packing","handed over","collected by shopsure","processing at shopsure","pilot_confirmed","pilot_packed","pilot_assigned","pending","processing"].includes(s))return "processing";
 if(["dispatched","in transit","out for delivery","pilot_in_transit"].includes(s))return "transit";
 if(["ready for pickup","ready_for_pickup","pilot_ready_for_pickup"].includes(s))return "collection";
 if(["collected","delivered","pilot_released","completed"].includes(s))return "completed";
}
export function orderGroupTitle(value?:string){return groups.find(g=>g.key===value)?.label;}
export function AccountHero({name,email,onSignIn,onEdit}:{name?:string;email?:string;onSignIn?:()=>void;onEdit?:()=>void}){
 const t=useTokens(),initials=name?.trim().split(/\s+/).slice(0,2).map(v=>v[0]?.toUpperCase()).join("");
 return <View style={{backgroundColor:t.accent,borderRadius:16,padding:16,gap:14}}>
  <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
   <View style={{width:56,height:56,borderRadius:28,backgroundColor:t.card,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:t.border}}>
    {initials?<Text style={{fontSize:20,fontFamily:"Inter-SemiBold",color:t.primary}}>{initials}</Text>:<Ionicons name="person-outline" size={28} color={t.primary}/>}
   </View>
   <View style={{flex:1,minWidth:0,gap:3}}>
    <Heading>{name||"Your style starts here"}</Heading>
    <Label meta>{name?(email||"Your ShopSure account"):"Save your favourites. Keep every order close."}</Label>
   </View>
   {onEdit&&<Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={onEdit} style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}><Ionicons name="create-outline" size={23} color={t.primary}/></Pressable>}
  </View>
  {onSignIn&&<><Button title="Sign in / Sign Up" shape="pill" icon="arrow-forward" onPress={onSignIn}/><View style={{flexDirection:"row",justifyContent:"space-around",gap:8}}>
   {[{icon:"heart-outline",title:"Save styles"},{icon:"bag-handle-outline",title:"Shop easily"},{icon:"receipt-outline",title:"Track orders"}].map(v=><View key={v.title} style={{flex:1,alignItems:"center",gap:4}}><Ionicons name={v.icon as Icon} size={20} color={t.primary}/><Text style={{fontSize:12,color:t.foreground,textAlign:"center",fontFamily:"Inter-Medium"}}>{v.title}</Text></View>)}
  </View></>}
 </View>;
}
export function ProfileRow({title,icon,onPress,detail,count,disabled=false}:{title:string;icon:Icon;onPress:()=>void;detail?:string;count?:number;disabled?:boolean}){
 const t=useTokens();
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={count?count+" updates":undefined} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>({minHeight:48,flexDirection:"row",alignItems:"center",gap:10,opacity:disabled?0.55:pressed?0.65:1})}>
  <Ionicons name={icon} size={21} color={t.primary}/><Text style={{flex:1,color:t.foreground,fontSize:14,fontFamily:"Inter-Medium"}}>{title}</Text>
  {!!detail&&<Text style={{maxWidth:"35%",fontSize:12,color:t.muted,textAlign:"right"}}>{detail}</Text>}
  {!!count&&<View style={{minWidth:20,height:20,borderRadius:10,paddingHorizontal:4,backgroundColor:t.primary,alignItems:"center",justifyContent:"center"}}><Text style={{color:t.onPrimary,fontSize:11,fontFamily:"Inter-SemiBold"}}>{count>99?"99+":count}</Text></View>}
  <Ionicons name="chevron-forward" size={17} color={t.muted}/>
 </Pressable>;
}
export function OrderShortcuts({orders,onOpen}:{orders?:readonly {status:string}[];onOpen?:(group?:OrderGroup)=>void}){
 const t=useTokens();
 const open=onOpen||((group?:OrderGroup)=>router.push({pathname:"/orders",params:group?{group}:{}}));
 return <Card spacing="compact">
  <ProfileRow title="Orders & collection codes" icon="receipt-outline" onPress={()=>open()} count={orders?.filter(o=>orderGroup(o.status)==="collection").length}/>
  <View style={{flexDirection:"row",gap:4}}>
   {groups.map(g=>{const count=orders?.filter(o=>orderGroup(o.status)===g.key).length;return <Pressable key={g.key} accessibilityRole="button" accessibilityLabel={g.label} onPress={()=>open(g.key)} style={({pressed})=>({flex:1,minHeight:68,alignItems:"center",justifyContent:"center",gap:5,opacity:pressed?0.65:1})}>
    <View style={{position:"relative"}}><Ionicons name={g.icon} size={25} color={t.primary}/>{!!count&&<View style={{position:"absolute",top:-5,right:-9,backgroundColor:t.primary,borderRadius:9,minWidth:18,height:18,alignItems:"center",justifyContent:"center",paddingHorizontal:3}}><Text style={{fontSize:10,color:t.onPrimary,fontFamily:"Inter-SemiBold"}}>{count>99?"99+":count}</Text></View>}</View>
    <Text style={{fontSize:11,color:t.foreground,textAlign:"center",fontFamily:"Inter-Medium"}}>{g.label}</Text>
   </Pressable>})}
  </View>
 </Card>;
}
