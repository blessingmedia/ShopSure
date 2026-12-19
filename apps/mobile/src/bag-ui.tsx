import React, { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Heading, Label, Photo, useTokens } from "./ui";

export function PriceRow({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  const t = useTokens();
  return <View testID={"price-"+label.toLowerCase().replace(/[^a-z0-9]+/g,"-")} style={{flexDirection:"row",alignItems:"baseline",justifyContent:"space-between",gap:8,
    ...(total ? {borderTopWidth:1,borderColor:t.border,paddingTop:10} : {})}}>
    <Text style={{flex:1,fontSize:total?16:14,fontFamily:total?"Inter-SemiBold":"Inter-Regular",color:total?t.foreground:t.muted}}>{label}</Text>
    <Text style={{flexShrink:1,textAlign:"right",fontSize:total?20:14,fontFamily:"Inter-SemiBold",color:t.foreground}}>{value}</Text>
  </View>;
}

export function BagLine({name,photo,variant,amount,unit,quantity,unavailable,disabled=false,canIncrease,
  onDecrease,onIncrease,onRemove,onEdit,onOpen}:{
  name:string;photo?:string;variant:string;amount?:string;unit?:string;quantity:number;
  unavailable?:string;disabled?:boolean;canIncrease:boolean;
  onDecrease:()=>void;onIncrease:()=>void;onRemove:()=>void;onEdit?:()=>void;onOpen?:()=>void;
}) {
  const t=useTokens(),[removing,setRemoving]=useState(false);
  const step=(label:string,icon:"remove"|"add",blocked:boolean,onPress:()=>void)=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:blocked}} disabled={blocked} onPress={onPress}
      style={({pressed})=>({width:44,height:44,alignItems:"center",justifyContent:"center",opacity:blocked?0.36:pressed?0.65:1})}>
      <View style={{width:32,height:32,borderRadius:8,backgroundColor:t.accent,alignItems:"center",justifyContent:"center"}}>
        <Ionicons name={icon} size={19} color={t.foreground} />
      </View>
    </Pressable>;
  return <View style={{gap:10,paddingBottom:14,borderBottomWidth:1,borderColor:t.border}}>
    <View style={{flexDirection:"row",gap:12,alignItems:"flex-start"}}>
      <Pressable disabled={!onOpen} accessibilityRole={onOpen?"button":undefined} accessibilityLabel={onOpen?"View "+name:undefined} onPress={onOpen}
        style={{width:88,height:110,borderRadius:10,overflow:"hidden",backgroundColor:t.accent}}>
        {photo?<Photo name={photo} height={110} fit="cover" label={name}/>:<View style={{flex:1,alignItems:"center",justifyContent:"center"}}><Ionicons name="image-outline" size={24} color={t.muted}/></View>}
      </Pressable>
      <View style={{flex:1,minWidth:0,gap:5}}>
        <Label strong>{name}</Label>
        {onEdit ? <Pressable accessibilityRole="button" accessibilityLabel="Edit size / color" onPress={onEdit} disabled={disabled}
          style={{minHeight:44,justifyContent:"center"}}><Text style={{color:t.primary,fontSize:13,fontFamily:"Inter-Medium"}}>{variant} · Edit</Text></Pressable>:<Label meta>{variant}</Label>}
        {!!amount && <Text style={{fontSize:17,lineHeight:22,color:t.foreground,fontFamily:"Inter-SemiBold"}}>{amount}</Text>}
        {!!unit && <Label meta>{unit} each</Label>}
        {!!unavailable && <Text accessibilityLiveRegion="polite" style={{fontSize:13,lineHeight:19,color:t.danger}}>{unavailable}</Text>}
        <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:2}}>
          {step("Decrease quantity","remove",disabled||quantity<=1,onDecrease)}
          <Text accessibilityLabel={"Quantity "+quantity} style={{minWidth:18,textAlign:"center",fontSize:14,color:t.foreground,fontFamily:"Inter-SemiBold"}}>{quantity}</Text>
          {step("Increase quantity","add",disabled||!canIncrease,onIncrease)}
          <View style={{flex:1}}/>
          <Pressable accessibilityRole="button" accessibilityLabel={"Remove "+name} disabled={disabled} onPress={()=>setRemoving(true)}
            style={{width:44,height:44,alignItems:"center",justifyContent:"center",opacity:disabled?0.4:1}}><Ionicons name="trash-outline" size={20} color={t.muted}/></Pressable>
        </View>
      </View>
    </View>
    {removing && (
      <Modal transparent animationType="none" onRequestClose={() => setRemoving(false)}>
        <SafeAreaView accessibilityViewIsModal
          style={{flex:1,justifyContent:"center",padding:20,backgroundColor:t.overlay}}>
          <Card>
            <Heading>Remove from bag?</Heading>
            <Label>{name}</Label>
            <Button title="Keep item" variant="outline" onPress={() => setRemoving(false)} />
            <Button title="Remove item" disabled={disabled} onPress={() => {
              setRemoving(false);
              onRemove();
            }} />
          </Card>
        </SafeAreaView>
      </Modal>
    )}
  </View>;
}

export function CheckoutProgress({step}:{step:1|2|3}) {
  const t=useTokens();
  return <View accessibilityLabel={"Checkout step "+step+" of 3"} style={{flexDirection:"row",gap:6,paddingVertical:4}}>
    {["Details","Review","Confirmed"].map((label,index)=><View key={label} style={{flex:1,alignItems:"center",gap:6}}>
      <View style={{width:"100%",flexDirection:"row",alignItems:"center",gap:4}}>
        <View style={{flex:1,height:2,backgroundColor:index===0?"transparent":index<step?t.primary:t.border}}/>
        <View style={{width:30,height:30,borderRadius:15,alignItems:"center",justifyContent:"center",backgroundColor:index<step?t.primary:t.card,borderWidth:1,borderColor:index<step?t.primary:t.border}}>
          {index+1<step?<Ionicons name="checkmark" size={17} color={t.onPrimary}/>:<Text style={{fontFamily:"Inter-SemiBold",fontSize:13,color:index<step?t.onPrimary:t.muted}}>{index+1}</Text>}
        </View>
        <View style={{flex:1,height:2,backgroundColor:index===2?"transparent":index+1<step?t.primary:t.border}}/>
      </View>
      <Text style={{fontSize:12,color:index+1===step?t.foreground:t.muted,fontFamily:index+1===step?"Inter-SemiBold":"Inter-Regular"}}>{label}</Text>
    </View>)}
  </View>;
}
export function ReviewItem({name,photo,variant,amount}:{name:string;photo?:string;variant:string;amount:string}){
 const t=useTokens();
 return <View testID="checkout-review-item" style={{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:6}}>
  <View style={{width:54,height:66,borderRadius:8,overflow:"hidden",backgroundColor:t.accent}}>
    {photo?<Photo name={photo} height={66} fit="cover" label={name}/>:<View style={{flex:1,alignItems:"center",justifyContent:"center"}}><Ionicons name="image-outline" size={20} color={t.muted}/></View>}
  </View>
  <View style={{flex:1,minWidth:0,gap:3}}>
    <Label strong>{name}</Label><Label meta>{variant}</Label><Label strong>{amount}</Label>
  </View>
 </View>;
}
