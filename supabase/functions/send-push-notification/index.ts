import { createClient } from "jsr:@supabase/supabase-js@2";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json"}});
const b64url=(input:Uint8Array|string)=>{
 const bytes=typeof input==="string"?new TextEncoder().encode(input):input;
 let binary="";
 for(const b of bytes)binary+=String.fromCharCode(b);
 return btoa(binary).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
};
const pemToBytes=(pem:string)=>{
 const clean=pem.replace(/-----BEGIN PRIVATE KEY-----/,"").replace(/-----END PRIVATE KEY-----/,"").replace(/\s/g,"");
 const raw=atob(clean);
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
};

let cachedAccessToken:string|null=null;
let cachedTokenExpiry=0;
async function getFcmAccessToken(serviceAccount:any){
 const now=Math.floor(Date.now()/1000);
 if(cachedAccessToken&&cachedTokenExpiry>now+60)return cachedAccessToken;
 const header=b64url(JSON.stringify({alg:"RS256",typ:"JWT"}));
 const claim=b64url(JSON.stringify({
  iss:serviceAccount.client_email,
  scope:"https://www.googleapis.com/auth/firebase.messaging",
  aud:"https://oauth2.googleapis.com/token",
  iat:now,
  exp:now+3600
 }));
 const unsigned=header+"."+claim;
 const key=await crypto.subtle.importKey("pkcs8",pemToBytes(serviceAccount.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned)));
 const assertion=unsigned+"."+b64url(signature);
 const response=await fetch("https://oauth2.googleapis.com/token",{
  method:"POST",
  headers:{"Content-Type":"application/x-www-form-urlencoded"},
  body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})
 });
 const result=await response.json();
 if(!response.ok||!result.access_token)throw new Error("Google OAuth token request failed: "+(result.error_description||result.error||response.status));
 cachedAccessToken=result.access_token;
 cachedTokenExpiry=now+Number(result.expires_in||3600);
 return cachedAccessToken;
}

Deno.serve(async(req)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const supplied=req.headers.get("x-vasudha-internal-secret");
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const admin=createClient(url,key,{auth:{persistSession:false}});
 const {data:valid,error:secretError}=await admin.rpc("validate_push_internal_secret",{p_secret:supplied});
 if(secretError){
  console.error("Push secret validation RPC failed:",secretError.message);
  return json({error:"Push authentication unavailable"},500);
 }
 if(valid!==true)return json({error:"Unauthorized"},401);

 let body:any;
 try{body=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const id=body?.notification_id;
 if(!id)return json({error:"notification_id required"},400);
 const {data:n,error:ne}=await admin.from("notifications").select("id,user_id,type,title,message,data,push_sent_at").eq("id",id).maybeSingle();
 if(ne)return json({error:ne.message},500);
 if(!n)return json({error:"Notification not found"},404);
 if(n.push_sent_at)return json({success:true,already_sent:true});

 const {data:tokens,error:te}=await admin.from("push_tokens").select("id,token,platform,provider").eq("user_id",n.user_id);
 if(te)return json({error:te.message},500);
 if(!tokens?.length){
  await admin.from("notifications").update({push_error:"No registered push token",push_attempts:1}).eq("id",n.id);
  return json({success:true,no_tokens:true});
 }
 const screens:any={message:"connections",job:"jobs",quote:"jobs",service_request:"jobs",review:"jobs",system:"notifications",connection:"connections"};
 const suppliedCategory=String((n.data||{}).notification_category||"").toLowerCase();
 const allowedCategories=["transactional","communication","operational","promotional"];
 const category=allowedCategories.includes(suppliedCategory)
  ? suppliedCategory
  : n.type==="message" ? "communication"
  : ["service_request","quote","job","connection"].includes(n.type) ? "transactional"
  : "operational";
 const suppliedPriority=String((n.data||{}).notification_priority||"").toLowerCase();
 const priority=["high","medium","low"].includes(suppliedPriority)
  ? suppliedPriority
  : ["transactional","communication"].includes(category) ? "high"
  : category==="promotional" ? "low" : "medium";
 const data=Object.fromEntries(Object.entries({
  ...(n.data||{}),notification_id:n.id,notification_type:n.type,
  notification_category:category,notification_priority:priority,
  screen:screens[n.type]||"notifications"
 }).map(([k,v])=>[k,typeof v==="string"?v:JSON.stringify(v)]));
 let sent=0;
 const errors:string[]=[];
 let serviceAccount:any=null;
 for(const t of tokens){
  try{
   if(t.provider==="fcm"){
    if(!serviceAccount){
     const raw=Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
     if(!raw)throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON secret is not configured");
     serviceAccount=JSON.parse(raw);
     if(!serviceAccount.project_id||!serviceAccount.client_email||!serviceAccount.private_key)throw new Error("Firebase service account JSON is incomplete");
    }
    const accessToken=await getFcmAccessToken(serviceAccount);
    const response=await fetch("https://fcm.googleapis.com/v1/projects/"+encodeURIComponent(serviceAccount.project_id)+"/messages:send",{
     method:"POST",
     headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},
     body:JSON.stringify({message:{
      token:t.token,
      notification:{title:n.title,body:n.message},
      data,
      android:{priority:priority==="high"?"HIGH":"NORMAL",notification:{channel_id:"default",sound:"default"}}
     }})
    });
    const result=await response.json();
    if(response.ok&&result?.name){sent++;}
    else{
     const detail=result?.error?.details?.map((x:any)=>x.errorCode).filter(Boolean).join(",")||result?.error?.status||JSON.stringify(result);
     if(result?.error?.details?.some((x:any)=>x.errorCode==="UNREGISTERED")||result?.error?.status==="NOT_FOUND")await admin.from("push_tokens").delete().eq("id",t.id);
     errors.push("FCM: "+detail);
    }
   }else{
    const response=await fetch("https://exp.host/--/api/v2/push/send",{
     method:"POST",
     headers:{"Content-Type":"application/json"},
     body:JSON.stringify({to:t.token,title:n.title,body:n.message,data,sound:"default",channelId:"default",priority:priority==="high"?"high":"normal"})
    });
    const result=await response.json();
    if(response.ok&&result?.data?.status==="ok")sent++;
    else{
     const detail=result?.data?.details?.error;
     if(detail==="DeviceNotRegistered")await admin.from("push_tokens").delete().eq("id",t.id);
     errors.push("Expo: "+JSON.stringify(result));
    }
   }
  }catch(e){errors.push(e instanceof Error?e.message:"Push request failed");}
 }
 if(sent>0)await admin.from("notifications").update({push_sent_at:new Date().toISOString(),push_attempts:1,push_error:errors.length?errors.join(" | "):null}).eq("id",n.id);
 else await admin.from("notifications").update({push_attempts:1,push_error:errors.join(" | ")||"Push delivery rejected"}).eq("id",n.id);
 return json({success:sent>0,sent,failed:tokens.length-sent});
});
