import { Session } from "@supabase/supabase-js";
import { createContext, PropsWithChildren, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { registerForPushNotifications, registerNotificationTapHandler, unregisterForPushNotifications } from "../lib/pushNotifications";

type AppMode="customer"|"professional";
type AuthContextValue={session:Session|null;user:Session["user"]|null;loading:boolean;mode:AppMode;setMode:(mode:AppMode)=>Promise<void>;signOut:()=>Promise<void>};
const AuthContext=createContext<AuthContextValue|undefined>(undefined);

export function AuthProvider({children}:PropsWithChildren){
 const[session,setSession]=useState<Session|null>(null);
 const[mode,setModeState]=useState<AppMode>("customer");
 const[loading,setLoading]=useState(true);
 const modeSyncPromiseRef=useRef<Promise<void>>(Promise.resolve());

 useEffect(()=>{
   let mounted=true;

   supabase.auth.getSession().then(({data,error})=>{
     if(!mounted)return;
     if(error)console.warn("KAMPRO session restore:",error.message);
     setSession(data.session);
     setLoading(false);
   }).catch((error)=>{
     if(mounted){console.warn("KAMPRO session restore failed",error);setLoading(false);}
   });

   const{data:listener}=supabase.auth.onAuthStateChange((_event,next)=>{
     if(!mounted)return;
     setSession(next);
     if(!next) setModeState("customer");
     setLoading(false);
   });

   return()=>{
     mounted=false;
     listener.subscription.unsubscribe();
   };
 },[]);

 // Register the device token after session restore and every successful login.
 // The push helper also installs the foreground sound handler. Keep the tap
 // listener alive for the authenticated session only.
 useEffect(()=>{
   const userId=session?.user?.id;
   if(!userId)return;let tapSubscription:{remove:()=>void}|null=null;
   void registerForPushNotifications(userId).catch(error=>{
     console.warn("KAMPRO push registration failed:",error);
   });
   try{
     tapSubscription=registerNotificationTapHandler();
   }catch(error){
     console.warn("KAMPRO notification tap listener unavailable:",error);
   }
   return()=>{
     tapSubscription?.remove();
   };
 },[session?.user?.id]);

 // Restore the registered primary mode in both the UI and database on login/session restore.
 // Server-side unlock and job creation checks use profiles.current_mode.
 // User-ID dependency prevents token refreshes from undoing a manual mode switch.
 useEffect(()=>{
   const userId=session?.user?.id;
   if(!userId)return;
   const registeredMode:AppMode=session.user.user_metadata?.initial_mode==="professional"?"professional":"customer";
   setModeState(registeredMode);
   const syncPromise=(async()=>{
     const{error}=await supabase.rpc("switch_app_mode",{p_mode:registeredMode});
     if(error) console.warn("KAMPRO primary mode sync failed:",error.message);
   })();
   modeSyncPromiseRef.current=syncPromise;
 },[session?.user?.id]);

 async function setMode(nextMode:AppMode){
   if(!session) return;
   // Prevent a late login sync from overwriting a mode switch made immediately after opening.
   await modeSyncPromiseRef.current;
   const{error}=await supabase.rpc("switch_app_mode",{p_mode:nextMode});
   if(error)throw error;
   setModeState(nextMode);
 }

 async function signOut(){
   if(session?.user?.id)await unregisterForPushNotifications(session.user.id);
   await supabase.auth.signOut();
 }

 return <AuthContext.Provider value={{session,user:session?.user??null,loading,mode,setMode,signOut}}>{children}</AuthContext.Provider>;
}

export function useAuth(){
 const value=useContext(AuthContext);
 if(!value)throw new Error("useAuth must be used inside AuthProvider");
 return value;
}
