import React,{useState,useCallback} from "react";
import {router,useLocalSearchParams,useFocusEffect} from "expo-router";
import {liveRequest,apiOrigin} from "../../src/live-api";
import {LookShopping} from "../../src/look-shopping";
import {type TrendLook,TrendPhoto} from "../../src/trend-presentation";
import {Screen,Skeleton,Notice,Button} from "../../src/ui";
import {View} from "react-native";
export default function SharedOutfit(){
 const {id}=useLocalSearchParams<{id:string}>();
 const [look,setLook]=useState<TrendLook>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useFocusEffect(useCallback(()=>{
   const ctrl=new AbortController();
   setLook(undefined);setFailed(false);
   void liveRequest<TrendLook>("/api/trends/outfits/"+encodeURIComponent(id),"GET",undefined,{signal:ctrl.signal})
    .then(item=>{if(ctrl.signal.aborted)return;if(!item?.items?.length||item.id!==id)throw Error();setLook(item)})
    .catch(()=>{if(!ctrl.signal.aborted)setFailed(true)});
   return ()=>ctrl.abort();
 },[id,retry]));
 return <Screen title="Shop the look">
 {failed?<Notice message="This outfit could not be opened. It may no longer be available." retry={()=>setRetry(v=>v+1)}/>:look&&apiOrigin?<><View style={{aspectRatio:look.width/look.height}}><TrendPhoto uri={new URL(look.image_url,apiOrigin).href} label={look.title} contain/></View><LookShopping look={look} open={p=>router.push("/product/"+p.id)}/></>:<Skeleton/>}
 <Button title="Explore Trends" variant="outline" onPress={()=>router.replace("/(tabs)/trends")}/>
 </Screen>
}
