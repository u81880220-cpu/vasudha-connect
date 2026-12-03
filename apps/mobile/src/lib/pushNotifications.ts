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

let activePushToken:string|null=null;
let activePushUserId:string|null=null;

export async function registerForPushNotifications(userId:string){
 if(Platform.OS!=="android"&&Platform.OS!=="ios")return null;
 const Notifications=nativeNotifications();
 const Constants=nativeConstants();
 Notifications.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:true,shouldShowBanner:true,shouldShowList:true})});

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

 try{
  // Android uses its native FCM registration token for direct Firebase delivery.
  // iOS retains Expo delivery until APNs direct delivery is configured separately.
  const isAndroid=Platform.OS==="android";
  const tokenResult=isAndroid
   ? await Notifications.getDevicePushTokenAsync()
   : await Notifications.getExpoPushTokenAsync({
      projectId:(Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId
     });
  const token=tokenResult.data;
  const provider=isAndroid?"fcm":"expo";
  // Use the authenticated RPC because the same physical device token may
  // already be registered to a different account on this phone. The RPC
  // safely transfers ownership to the account currently signed in.
  const{error}=await supabase.rpc("register_push_token",{
   p_token:token,
   p_platform:Platform.OS,
   p_provider:provider
  });
  if(error){
   console.error("KAMPRO push token save failed:",error.message);
   return null;
  }

  // Once Android's native FCM token is saved for this account, remove only
  // that account's obsolete Expo Android tokens. This keeps customer and
  // professional accounts on the same direct-FCM delivery path without
  // touching another user's tokens or deleting the working token on failure.
  if(isAndroid){
   const{error:cleanupError}=await supabase
    .from("push_tokens")
    .delete()
    .eq("user_id",userId)
    .eq("platform","android")
    .eq("provider","expo");
   if(cleanupError){
    console.warn("KAMPRO obsolete Expo token cleanup failed:",cleanupError.message);
   }
  }

  activePushToken=token;
  activePushUserId=userId;
  console.info("KAMPRO native push token registered successfully");
  return token;
 }catch(error){
  console.error("KAMPRO push token registration failed:",error);
  return null;
 }
}

export async function unregisterForPushNotifications(userId:string){
 if(Platform.OS!=="android"&&Platform.OS!=="ios")return;
 try{
  let token=activePushUserId===userId?activePushToken:null;
  if(!token){
   const Notifications=nativeNotifications();
   const Constants=nativeConstants();
   const tokenResult=Platform.OS==="android"
    ? await Notifications.getDevicePushTokenAsync()
    : await Notifications.getExpoPushTokenAsync({
       projectId:(Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId
      });
   token=tokenResult.data;
  }
  if(token){
   const{error}=await supabase.from("push_tokens").delete().eq("user_id",userId).eq("token",token);
   if(error)console.warn("KAMPRO push token cleanup failed:",error.message);
  }
 }catch(error){
  console.warn("KAMPRO push token cleanup failed:",error);
 }finally{
  if(activePushUserId===userId){activePushToken=null;activePushUserId=null;}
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
