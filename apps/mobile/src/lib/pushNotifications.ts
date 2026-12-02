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
  const{error}=await supabase.from("push_tokens").upsert(
   {user_id:userId,token,platform:Platform.OS,provider,updated_at:new Date().toISOString()},
   {onConflict:"token"}
  );
  if(error){
   console.error("KAMPRO push token save failed:",error.message);
   return null;
  }

  // Remove only this account's obsolete Expo Android tokens after the native
  // FCM token has been saved successfully. Never delete tokens on logout.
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

  console.info("KAMPRO native push token registered successfully");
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
