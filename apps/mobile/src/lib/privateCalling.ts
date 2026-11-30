import { Alert } from "react-native";
import { router } from "expo-router";
import { supabase } from "./supabase";

export function maskPhoneNumber(value?:string|null){
  const digits=String(value||"").replace(/\D/g,"");
  if(!digits)return "Number unavailable";
  return "•••• •••• "+digits.slice(-4);
}

export async function startPrivateCall(peerId:string,otherName?:string,conversationId?:string){
  if(!peerId){Alert.alert("Call unavailable","Contact details are not available.");return;}
  let activeConversationId=conversationId||"";
  if(!activeConversationId){
    const {data:{user}}=await supabase.auth.getUser();
    if(!user?.id){Alert.alert("Please sign in","Sign in to make a KAMPRO call.");return;}
    const {data:existing,error}=await supabase.from("conversations")
      .select("id,customer_id,professional_id")
      .or(`and(customer_id.eq.${user.id},professional_id.eq.${peerId}),and(customer_id.eq.${peerId},professional_id.eq.${user.id})`)
      .maybeSingle();
    if(error){Alert.alert("Call unavailable",error.message);return;}
    activeConversationId=existing?.id||"";
    if(!activeConversationId){
      const {data:created,error:createError}=await supabase.rpc("get_or_create_conversation",{p_professional_id:peerId});
      if(createError){Alert.alert("Call unavailable","An active KAMPRO connection is required before calling.");return;}
      activeConversationId=created;
    }
  }
  router.push({pathname:"/call",params:{conversationId:activeConversationId,peerId,role:"caller",otherName:otherName||"KAMPRO contact"}});
}
