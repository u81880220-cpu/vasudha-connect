import { Platform } from "react-native";
import { router } from "expo-router";
import { supabase } from "./supabase";

function nativeNotifications(){
  // Keep the native-only module out of the browser runtime.
  return require("expo-notifications") as typeof import("expo-notifications");
}
function nativeConstants(){
  return require("expo-constants").default as typeof import("expo-constants").default;
}

export async function registerForPushNotifications(userId:string){
 if(Platform.OS!=="android"&&Platform.OS!=="ios")return null;
 const Notifications=nativeNotifications();
 const Constants=nativeConstants();
 Notifications.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:true,shouldShowBanner:true,shouldShowList:true})});

 // Android 13+ may not show the notification permission prompt until a
 // notification channel exists. Create it BEFORE checking/requesting permission.
 if(Platform.OS==="android"){
  await Notifications.setNotificationChannelAsync("default",{
   name:"KAMPRO notifications",
   importance:Notifications.AndroidImportance.MAX,
   vibrationPattern:[0,250,250,250],
   sound:"default"
  });
 }

 const current=await Notifications.getPermissionsAsync();
 let status=current.status;
 if(status!=="granted"){
  const asked=await Notifications.requestPermissionsAsync();
  status=asked.status;
 }
 if(status!=="granted"){
  console.warn("KAMPRO push permission not granted:",status);
  return null;
 }

 // EAS exposes the project ID through either config path depending on build type.
 const projectId=
  (Constants.expoConfig?.extra as any)?.eas?.projectId ??
  (Constants as any).easConfig?.projectId;
 if(!projectId){
  console.error("KAMPRO push registration failed: EAS projectId is missing");
  return null;
 }

 try{
  const result=await Notifications.getExpoPushTokenAsync({projectId});
  const token=result.data;
  const{error}=await supabase.from("push_tokens").upsert(
   {user_id:userId,token,platform:Platform.OS,updated_at:new Date().toISOString()},
   {onConflict:"token"}
  );
  if(error){
   console.error("KAMPRO push token save failed:",error.message);
   return null;
  }
  console.info("KAMPRO push token registered successfully");
  return token;
 }catch(error){
  console.error("KAMPRO push token registration failed:",error);
  return null;
 }
}

export function registerNotificationTapHandler(){
 if(Platform.OS!=="android"&&Platform.OS!=="ios")return {remove:()=>{}};
 const Notifications=nativeNotifications();
 return Notifications.addNotificationResponseReceivedListener(response=>{
  const data=(response.notification.request.content.data||{}) as any;
  if(data.screen==="jobs")router.push("/jobs");
  else if(data.screen==="connections")router.push("/connections");
  else if(data.screen==="notifications")router.push("/notifications");
  else if(data.screen==="marketplace")router.push("/marketplace");
  else router.push("/notifications");
 });
}
