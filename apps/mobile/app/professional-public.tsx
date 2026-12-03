import { useEffect, useState } from "react";
import { Alert, Dimensions, Image, Linking, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { supabase } from "../src/lib/supabase";
import { VasudhaLogo } from "../src/components/VasudhaLogo";
import { AppBottomNav } from "../src/components/AppBottomNav";
import { KAMPRO } from "../src/components/kamproTheme";
import { useAuth } from "../src/auth/AuthProvider";

export default function ProfessionalPublic(){
 const{mode,setMode}=useAuth();
 const{professionalId,subServiceId,serviceId,serviceName,subServiceName}=useLocalSearchParams<{professionalId:string;subServiceId?:string;serviceId?:string;serviceName?:string;subServiceName?:string}>();
 const[data,setData]=useState<any>(null),[balance,setBalance]=useState(0),[busy,setBusy]=useState(false),[eligibility,setEligibility]=useState<any>(null),[isOwnProfile,setIsOwnProfile]=useState(false),[activeJob,setActiveJob]=useState<any>(null),[galleryOpen,setGalleryOpen]=useState(false),[photoOpen,setPhotoOpen]=useState<any>(null),[scrollY,setScrollY]=useState(0),[portfolioY,setPortfolioY]=useState(99999);
 useEffect(()=>{load();},[professionalId,mode]);
 async function load(){
  if(!professionalId)return;
  const{data:{user:currentUser}}=await supabase.auth.getUser();
  setIsOwnProfile(!!currentUser?.id && currentUser.id===professionalId);
  // Record each genuine customer profile opening. The database sends a renewal nudge
  // only when this professional has no currently active subscription.
  if(currentUser?.id && currentUser.id!==professionalId && mode==="customer"){
   const {error:visitError}=await supabase.rpc("record_professional_profile_visit",{p_professional_id:professionalId});
   if(visitError)console.warn("KAMPRO profile visit tracking unavailable:",visitError.message);
  }
  const[{data:p,error:e},{data:b},{data:eligibilityResult,error:eligibilityError}]=await Promise.all([
   supabase.rpc("get_professional_public_profile",{p_professional_id:professionalId}),
   supabase.rpc("get_connection_balance"),
   supabase.rpc("professional_connection_eligibility",{p_professional_id:professionalId})
  ]);
  if(e)Alert.alert("Profile unavailable",e.message); else setData(p);
  setBalance(b||0);
  if(currentUser?.id){
   const {data:requests,error:requestsError}=await supabase.from("service_requests").select("id,status,created_at,title").eq("customer_id",currentUser.id).eq("professional_id",professionalId).in("status",["requested","submitted","accepted"]).order("created_at",{ascending:false});
   if(requestsError){console.warn("KAMPRO active job check unavailable:",requestsError.message);setActiveJob(null);}
   else if(requests?.length){
    const {data:linkedJobs,error:jobsError}=await supabase.from("jobs").select("id,request_id,status").in("request_id",requests.map((r:any)=>r.id));
    if(jobsError){console.warn("KAMPRO linked job check unavailable:",jobsError.message);setActiveJob(null);}
    else{
     const jobByRequest=new Map((linkedJobs||[]).map((j:any)=>[j.request_id,j]));
     const pending=requests.find((r:any)=>{const job:any=jobByRequest.get(r.id);return !job||!["customer_confirmed","cancelled"].includes(String(job.status));});
     const job:any=pending?jobByRequest.get(pending.id):null;
     setActiveJob(pending?{...pending,jobId:job?.id||null,jobStatus:job?.status||null}:null);
    }
   }else setActiveJob(null);
  }else setActiveJob(null);
  if(eligibilityError)console.warn("KAMPRO eligibility check unavailable:",eligibilityError.message); else setEligibility(eligibilityResult);
 }
 async function switchToCustomer(){try{await setMode("customer");Alert.alert("Customer mode enabled","You can now unlock professionals and create job requests.");}catch(e:any){Alert.alert("Unable to switch mode",e?.message||"Please try again.");}}
 async function unlock(){
  if(mode!=="customer"){Alert.alert("Switch to Customer mode","Unlocking another professional is available only in Customer mode.",[{text:"Cancel",style:"cancel"},{text:"Switch to Customer mode",onPress:()=>{void switchToCustomer();}}]);return;}
  if(!professionalId)return;
  if(isOwnProfile){Alert.alert("Your professional profile","You cannot use a connection to unlock your own profile. Other customers can still connect with you.");return;}
  const{data:latestEligibility,error:eligibilityError}=await supabase.rpc("professional_connection_eligibility",{p_professional_id:professionalId});
  if(eligibilityError){Alert.alert("Unable to check availability","Please try again before using a connection.");return;}
  setEligibility(latestEligibility);
  if(!latestEligibility?.eligible){Alert.alert("Professional temporarily unavailable",latestEligibility?.reason||"This professional cannot receive new customer connections right now.");return;}
  if(balance<1){router.push("/connection-packages");return;}
  setBusy(true);
  // The home screen restores the registered account mode locally. Older accounts can
  // have a stale profiles.current_mode value, so synchronise the server-side mode
  // before calling the authoritative unlock RPC. Keep the database guard in place.
  const{error:modeSyncError}=await supabase.rpc("switch_app_mode",{p_mode:"customer"});
  if(modeSyncError){setBusy(false);Alert.alert("Unable to confirm Customer mode",modeSyncError.message||"Please switch to Customer mode and try again.");return;}
  const{error}=await supabase.rpc("unlock_professional",{p_professional_id:professionalId});
  setBusy(false);
  if(error)Alert.alert("Unable to unlock",error.message);else{Alert.alert("Professional unlocked","Phone and KAMPRO chat are now available for this professional.");load();}
 }
 const connected=!!data?.profile?.connected;
 const phone=data?.profile?.phone; const phone2=data?.profile?.phone_2;
 async function call(number?:string){
  const target=number||phone||phone2;if(!target)return Alert.alert("Phone unavailable","This professional has not added a phone number.");
  await Linking.openURL(`tel:${target}`);
 }
 if(!data)return <SafeAreaView style={s.safe}><View style={s.container}><Text style={s.title}>Professional</Text><Text style={s.muted}>Loading profile...</Text></View></SafeAreaView>;
 return <SafeAreaView style={s.safe}>
  <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false} onScroll={e=>setScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={100}>
   <View style={s.topbar}><Pressable onPress={()=>router.back()} style={s.back}><Text style={s.backText}>‹</Text></Pressable><VasudhaLogo compact/><View style={s.topbarSpacer}/></View>
   <View style={s.hero}>
    <View style={s.avatar}>{data.profile?.avatar_url?<Image source={{uri:data.profile.avatar_url}} style={s.avatarImage}/>:<Text style={s.avatarText}>{(data.profile?.display_name||"P").slice(0,1).toUpperCase()}</Text>}</View>
    <View style={s.heroInfo}><Text style={s.title}>{data.profile?.display_name||"Professional"}</Text><Text style={s.headline}>{data.profile?.headline||(data.profile?.verification_status === "verified" ? "Verified professional" : "Independent professional")}</Text><View style={s.verifiedRow}><Text style={data.profile?.verification_status === "verified" ? s.verified : s.notVerified}>{data.profile?.verification_status === "verified" ? "✓ Identity Verified" : "• Identity Not Verified"}</Text><Text style={data.profile?.skill_verification_status === "verified" ? s.verified : s.notVerified}>{data.profile?.skill_verification_status === "verified" ? "✓ Skill Verified" : "Skill Not Verified"}</Text></View><Text style={s.available}>{data.profile?.is_available?"● Available now":"● Currently unavailable"}</Text></View>
   </View>
   <View style={s.stats}>
    <View><Text style={s.statValue}>{Math.round(data.profile?.trust_score||0)}/100</Text><Text style={s.statLabel}>Trust score</Text></View>
    <View><Text style={s.statValue}>{data.profile?.years_experience||0}+</Text><Text style={s.statLabel}>Years experience</Text></View>
    <View><Text style={s.statValue}>{data.profile?.city||"Nearby"}</Text><Text style={s.statLabel}>Service area</Text></View>
   </View>
   <View style={s.history}><Text style={s.historyTitle}>Professional history</Text><Text style={s.body}>Review this professional’s verification status, availability, skills and experience before unlocking contact access.</Text><View style={s.historyRow}><Text style={s.historyKey}>Identity verification</Text><Text style={s.historyVal}>{data.profile?.verification_status === "verified" ? "✓ Verified" : "Not verified"}</Text></View><View style={s.historyRow}><Text style={s.historyKey}>Skill verification</Text><Text style={s.historyVal}>{data.profile?.skill_verification_status === "verified" ? "✓ Verified" : "Not verified"}</Text></View><View style={s.historyRow}><Text style={s.historyKey}>Availability</Text><Text style={s.historyVal}>{data.profile?.is_available?"Available now":"Currently unavailable"}</Text></View></View>
   <Text style={s.label}>Skills & services</Text><View style={s.wrap}>{(data.sub_services||[]).map((x:any)=><Text key={x.id} style={s.chip}>{x.service_name} › {x.name}</Text>)}</View>{subServiceName?<View style={s.selectedService}><Text style={s.selectedLabel}>Selected service</Text><Text style={s.selectedText}>{serviceName||"Service"} › {subServiceName}</Text></View>:null}<View style={s.wrap}>{(data.skills||[]).map((x:any)=><Text key={x.id} style={s.chip}>{x.name}</Text>)}</View>
   <View onLayout={e=>setPortfolioY(e.nativeEvent.layout.y)}><Text style={s.label}>Completed work & portfolio</Text><Text style={s.body}>Photos of completed work help customers understand this professional’s experience.</Text>{(data.portfolio||[]).length===0?<Text style={s.muted}>No approved work photos yet.</Text>:<><View style={s.portfolioGrid}>{(data.portfolio||[]).slice(0,3).map((x:any)=><Pressable key={x.id} style={s.portfolioThumb} onPress={()=>setPhotoOpen(x)}>{scrollY+Dimensions.get("window").height>portfolioY-180?<Image source={{uri:x.media_url}} style={s.thumbImage} resizeMode="cover"/>:<View style={s.thumbPlaceholder}/>}<Text numberOfLines={1} style={s.thumbTitle}>{x.title}</Text></Pressable>)}</View>{(data.portfolio||[]).length>3?<Pressable style={s.viewAll} onPress={()=>setGalleryOpen(true)}><Text style={s.viewAllText}>View all ({data.portfolio.length}) photos</Text></Pressable>:null}</>}</View><Modal visible={galleryOpen} animationType="slide" onRequestClose={()=>setGalleryOpen(false)}><SafeAreaView style={s.galleryScreen}><View style={s.galleryHeader}><Text style={s.galleryHeading}>Work portfolio ({(data.portfolio||[]).length})</Text><Pressable onPress={()=>setGalleryOpen(false)}><Text style={s.closeGallery}>Close ✕</Text></Pressable></View><ScrollView contentContainerStyle={s.galleryGrid}>{(data.portfolio||[]).map((x:any)=><Pressable key={x.id} style={s.galleryPhoto} onPress={()=>setPhotoOpen(x)}><Image source={{uri:x.media_url}} style={s.galleryImage} resizeMode="cover"/><Text numberOfLines={1} style={s.thumbTitle}>{x.title}</Text></Pressable>)}</ScrollView></SafeAreaView></Modal><Modal visible={!!photoOpen} transparent animationType="fade" onRequestClose={()=>setPhotoOpen(null)}><View style={s.photoViewer}><Pressable style={s.photoClose} onPress={()=>setPhotoOpen(null)}><Text style={s.photoCloseText}>✕</Text></Pressable>{photoOpen?.media_url?<Image source={{uri:photoOpen.media_url}} style={s.fullPhoto} resizeMode="contain"/>:null}<Text style={s.photoCaption}>{photoOpen?.title||""}</Text>{photoOpen?.description?<Text style={s.photoDescription}>{photoOpen.description}</Text>:null}</View></Modal>
   {mode==="professional" && !isOwnProfile ? <View style={s.connectBox}><Text style={s.connectTitle}>Switch to Customer mode</Text><Text style={s.muted}>You are currently using KAMPRO as a professional. To unlock another professional and create a service request, switch to Customer mode.</Text><Pressable onPress={switchToCustomer} style={s.primary}><Text style={s.primaryText}>Switch to Customer mode</Text></Pressable></View> : isOwnProfile ? <View style={s.connectBox}><Text style={s.connectTitle}>This is your professional profile</Text><Text style={s.muted}>You can view your profile without using a connection. Other customers can unlock your profile and book your services.</Text></View> : connected ? <>
    <Text style={s.label}>About</Text><Text style={s.body}>{data.profile?.about||"Professional information available after connection."}</Text>
    <View style={s.contactBox}><Text style={s.connectTitle}>Contact unlocked</Text><Text style={s.muted}>You can now contact this professional directly.</Text>{phone?<Text style={s.phone}>Contact 1: {phone}</Text>:null}{phone2?<Text style={s.phone}>Contact 2: {phone2}</Text>:null}{!phone&&!phone2?<Text style={s.muted}>No phone number available.</Text>:null}<View style={s.actions}>{phone?<Pressable style={s.secondary} onPress={()=>call(phone)}><Text style={s.secondaryText}>Call 1</Text></Pressable>:null}{phone2?<Pressable style={s.secondary} onPress={()=>call(phone2)}><Text style={s.secondaryText}>Call 2</Text></Pressable>:null}</View>{activeJob ? <View style={s.activeJobNotice}><Text style={s.activeJobTitle}>Job already requested</Text><Text style={s.activeJobText}>You already have a {String(activeJob.status).replace(/_/g," ")} job with this professional. You can create another job after this one is completed or cancelled.</Text><Pressable style={s.activeJobButton} onPress={()=>router.push({pathname:"/customer-request-details",params:{requestId:activeJob.id}})}><Text style={s.activeJobButtonText}>View existing job</Text></Pressable></View> : <Pressable onPress={async()=>{
    let nextServiceId=serviceId||"",nextSubServiceId=subServiceId||"",nextServiceName=serviceName||"",nextSubServiceName=subServiceName||"";
    // If the customer opened this profile without carrying the marketplace
    // service selection, use the professional's displayed offered service.
    if(!nextServiceId && data?.sub_services?.[0]?.id){
      nextSubServiceId=nextSubServiceId||data.sub_services[0].id;
      nextSubServiceName=nextSubServiceName||data.sub_services[0].name||"";
      const {data:sub}=await supabase.from("service_catalogue_sub_services").select("service_id,name").eq("id",nextSubServiceId).maybeSingle();
      if(sub?.service_id){
        const {data:svc}=await supabase.from("service_catalogue_services").select("id,name").eq("id",sub.service_id).maybeSingle();
        nextServiceId=svc?.id||"";
        nextServiceName=svc?.name||"";
      }
    }
    router.push({pathname:"/service-request",params:{professionalId,serviceId:nextServiceId,subServiceId:nextSubServiceId,serviceName:nextServiceName,subServiceName:nextSubServiceName}});
  }} style={s.createJob}><Text style={s.createJobText}>Create Job</Text></Pressable>}</View><Text style={s.directNote}>After connection, you can communicate directly with this professional about the requested work.</Text>
   </> : <View style={s.connectBox}><Text style={s.connectTitle}>Unlock this professional</Text><Text style={s.muted}>Before unlocking, contact details and messaging stay private.</Text><Text style={s.balance}>Connections available: {balance}</Text>{eligibility?.eligible===false?<View style={s.ineligible}><Text style={s.ineligibleTitle}>Temporarily unavailable for new connections</Text><Text style={s.ineligibleText}>{eligibility.reason}</Text></View>:null}<Pressable onPress={unlock} disabled={busy||eligibility?.eligible===false} style={[s.primary,(busy||eligibility?.eligible===false)&&{opacity:0.55}]}><Text style={s.primaryText}>{busy?"Checking…":eligibility?.eligible===false?"Currently unavailable":balance>0?"Use 1 connection":"Get connections"}</Text></Pressable></View>}
  </ScrollView><AppBottomNav active="map"/>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#fff"},container:{padding:18,paddingBottom:90},topbar:{height:46,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{width:40,height:40,borderRadius:20,backgroundColor:"#F7F8FA",alignItems:"center",justifyContent:"center"},backText:{fontSize:30,color:"#10233F",marginTop:-3},topbarSpacer:{width:40},hero:{borderRadius:24,backgroundColor:KAMPRO.surface,borderWidth:1,borderColor:KAMPRO.border,padding:22,shadowColor:KAMPRO.navy,shadowOpacity:.05,shadowRadius:14,shadowOffset:{width:0,height:6},elevation:2,flexDirection:"row",alignItems:"center",marginTop:10},avatar:{width:82,height:82,borderRadius:41,backgroundColor:"#FFF0EA",alignItems:"center",justifyContent:"center"},avatarImage:{width:82,height:82,borderRadius:41},avatarImage:{width:82,height:82,borderRadius:41},avatarText:{fontSize:30,fontWeight:"900",color:"#FF4B1F"},heroInfo:{flex:1,marginLeft:14},title:{fontSize:25,fontWeight:"900",color:"#10233F"},headline:{fontSize:14,color:"#6B7280",marginTop:4},verifiedRow:{flexDirection:"row",gap:10,marginTop:9,flexWrap:"wrap"},notVerified:{color:"#8A5A00",fontSize:11,fontWeight:"800"},verified:{color:"#FF4B1F",fontWeight:"800"},available:{color:"#FF4B1F",fontSize:12,fontWeight:"700"},stats:{flexDirection:"row",justifyContent:"space-between",marginTop:20,padding:16,borderRadius:16,backgroundColor:"#f2f8f6",borderWidth:1,borderColor:"#E7EAF0"},statValue:{fontWeight:"900",fontSize:16,color:"#10233F"},statLabel:{fontSize:11,color:"#6B7280",marginTop:4},history:{borderWidth:1,borderColor:"#E7EAF0",borderRadius:16,padding:15,marginTop:14,backgroundColor:"#fbfdfc"},historyTitle:{fontSize:17,fontWeight:"900",color:"#10233F"},historyRow:{flexDirection:"row",justifyContent:"space-between",marginTop:10},historyKey:{color:"#6B7280"},historyVal:{fontWeight:"800",color:"#FF4B1F"},label:{fontWeight:"900",fontSize:17,color:"#10233F",marginTop:20,marginBottom:9},body:{color:"#46534f",lineHeight:21,fontSize:14},wrap:{flexDirection:"row",flexWrap:"wrap",gap:8},chip:{borderWidth:1,borderColor:"#CBD0D8",borderRadius:18,paddingHorizontal:11,paddingVertical:7,color:"#10233F",backgroundColor:"#fff"},portfolioGrid:{flexDirection:"row",gap:9,marginTop:10},portfolioThumb:{width:"31.5%",minWidth:0},thumbImage:{width:"100%",height:104,borderRadius:12,backgroundColor:"#F3F4F6"},thumbPlaceholder:{width:"100%",height:104,borderRadius:12,backgroundColor:"#EEF1F4"},thumbTitle:{fontSize:12,fontWeight:"800",color:"#10233F",marginTop:5},viewAll:{marginTop:12,padding:13,borderRadius:12,borderWidth:1,borderColor:"#FF4B1F",alignItems:"center"},viewAllText:{color:"#FF4B1F",fontWeight:"900"},galleryScreen:{flex:1,backgroundColor:"#fff"},galleryHeader:{paddingHorizontal:18,paddingVertical:14,flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderBottomWidth:1,borderBottomColor:"#E7EAF0"},galleryHeading:{fontSize:19,fontWeight:"900",color:"#10233F"},closeGallery:{color:"#FF4B1F",fontWeight:"900"},galleryGrid:{padding:12,flexDirection:"row",flexWrap:"wrap",gap:10},galleryPhoto:{width:"31%",marginBottom:8},galleryImage:{width:"100%",aspectRatio:1,borderRadius:10,backgroundColor:"#F3F4F6"},photoViewer:{flex:1,backgroundColor:"#050505",justifyContent:"center",alignItems:"center",padding:16},photoClose:{position:"absolute",top:35,right:20,zIndex:2,width:42,height:42,borderRadius:21,backgroundColor:"rgba(255,255,255,.2)",alignItems:"center",justifyContent:"center"},photoCloseText:{color:"#fff",fontSize:22,fontWeight:"900"},fullPhoto:{width:"100%",height:"75%"},photoCaption:{color:"#fff",fontWeight:"900",fontSize:17,marginTop:12},photoDescription:{color:"#ddd",fontSize:13,marginTop:5,textAlign:"center"},gallery:{flexDirection:"row",flexWrap:"wrap",gap:10},galleryItem:{width:"48%",borderWidth:1,borderColor:"#E7EAF0",borderRadius:14,padding:8,backgroundColor:"#fbfdfc"},workPhoto:{width:"100%",height:150,borderRadius:10,backgroundColor:"#F3F4F6"},portfolioTitle:{fontWeight:"900",color:"#10233F"},workPhoto:{width:"100%",height:220,borderRadius:10,backgroundColor:"#F3F4F6",marginBottom:8},connectBox:{borderWidth:1,borderColor:"#bcd9d0",borderRadius:16,padding:16,marginTop:24,backgroundColor:"#f2f8f6"},ineligible:{marginTop:12,padding:12,borderWidth:1,borderColor:"#FDA29B",backgroundColor:"#FEF3F2",borderRadius:12},ineligibleTitle:{fontSize:14,fontWeight:"900",color:"#B42318"},ineligibleText:{fontSize:13,color:"#912018",lineHeight:19,marginTop:5},contactBox:{borderWidth:1,borderColor:"#bcd9d0",borderRadius:16,padding:16,marginTop:24,backgroundColor:"#f2f8f6"},connectTitle:{fontSize:18,fontWeight:"900",color:"#10233F"},balance:{fontWeight:"800",marginTop:10,color:"#10233F"},phone:{fontSize:20,fontWeight:"900",color:"#FF4B1F",marginTop:12},muted:{color:"#6B7280",marginTop:6,lineHeight:18},actions:{flexDirection:"row",gap:10,marginTop:12},createJob:{marginTop:10,borderRadius:12,minHeight:48,alignItems:"center",justifyContent:"center",backgroundColor:"#10233F"},createJobText:{color:"#fff",fontWeight:"900"},activeJobNotice:{marginTop:12,padding:13,borderRadius:12,borderWidth:1,borderColor:"#F2C078",backgroundColor:"#FFFAEB"},activeJobTitle:{fontSize:15,fontWeight:"900",color:"#93370D"},activeJobText:{fontSize:13,lineHeight:19,color:"#7A2E0E",marginTop:5},activeJobButton:{marginTop:10,alignSelf:"flex-start",paddingVertical:8,paddingHorizontal:12,borderRadius:9,backgroundColor:"#10233F"},activeJobButtonText:{color:"#fff",fontWeight:"800"},primary:{flex:1,backgroundColor:"#FF4B1F",borderRadius:12,minHeight:48,alignItems:"center",justifyContent:"center"},primaryText:{color:"#fff",fontWeight:"900"},secondary:{flex:1,borderWidth:1,borderColor:"#FF4B1F",borderRadius:12,minHeight:48,alignItems:"center",justifyContent:"center"},secondaryText:{color:"#FF4B1F",fontWeight:"900"} ,directNote:{marginTop:12,padding:12,borderRadius:12,backgroundColor:"#fbfdfc",borderWidth:1,borderColor:"#E7EAF0",color:"#6B7280",lineHeight:18},selectedService:{marginTop:8,padding:12,borderRadius:12,backgroundColor:"#f2f8f6",borderWidth:1,borderColor:"#d8ebe5"},selectedLabel:{fontSize:10,fontWeight:"900",color:"#FF4B1F",textTransform:"uppercase"},selectedText:{fontWeight:"800",color:"#10233F",marginTop:3}
});