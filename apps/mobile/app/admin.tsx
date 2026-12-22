import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "../src/lib/supabase";

type Tab="dashboard"|"professionals"|"verification"|"customers"|"services"|"serviceRequests"|"connections"|"subscriptions"|"packages"|"offers"|"operations"|"payments"|"notifications"|"communication"|"broadcast"|"analytics"|"complaints"|"feedback"|"portfolio"|"audit"|"configuration";
const tabs:Tab[]=["dashboard","professionals","verification","customers","services","serviceRequests","connections","subscriptions","packages","offers","operations","payments","notifications","communication","broadcast","analytics","complaints","feedback","portfolio","audit","configuration"];

export default function AdminScreen(){
 const[session,setSession]=useState<any>(null),[admin,setAdmin]=useState(false),[loading,setLoading]=useState(true);
 const[email,setEmail]=useState(""),[password,setPassword]=useState(""),[message,setMessage]=useState("");
 const[tab,setTab]=useState<Tab>("dashboard");
 const[search,setSearch]=useState(""),[filter,setFilter]=useState("all"),[proServiceFilter,setProServiceFilter]=useState(""),[proCityFilter,setProCityFilter]=useState(""),[proSubFilter,setProSubFilter]=useState("all"),[customerJobFilter,setCustomerJobFilter]=useState("all"),[customerJobCountFilter,setCustomerJobCountFilter]=useState("all"),[broadcastTitle,setBroadcastTitle]=useState(""),[broadcastMessage,setBroadcastMessage]=useState(""),[broadcastAudience,setBroadcastAudience]=useState("both"),[broadcastChannel,setBroadcastChannel]=useState("both"),[broadcastCity,setBroadcastCity]=useState(""),[broadcastUserIds,setBroadcastUserIds]=useState(""),[broadcastSchedule,setBroadcastSchedule]=useState(""),[selectedRecord,setSelectedRecord]=useState<any>(null),[serviceRequestDraft,setServiceRequestDraft]=useState<any>(null),[selectedSubscriptionPlanId,setSelectedSubscriptionPlanId]=useState<string|null>(null),[opsStatusFilter,setOpsStatusFilter]=useState("all"),[opsDateFilter,setOpsDateFilter]=useState("30"),[opsServiceFilter,setOpsServiceFilter]=useState(""),[opsCustomerFilter,setOpsCustomerFilter]=useState(""),[opsProfessionalFilter,setOpsProfessionalFilter]=useState(""),[paymentTypeFilter,setPaymentTypeFilter]=useState("all"),[paymentStatusFilter,setPaymentStatusFilter]=useState("all"),[paymentDateFilter,setPaymentDateFilter]=useState("30"),[paymentPersonFilter,setPaymentPersonFilter]=useState(""),[paymentPackageFilter,setPaymentPackageFilter]=useState("all"),[paymentPlanFilter,setPaymentPlanFilter]=useState("all"),[proDetail,setProDetail]=useState<any>(null),[proDetailLoading,setProDetailLoading]=useState(false),[customerDetail,setCustomerDetail]=useState<any>(null),[customerDetailLoading,setCustomerDetailLoading]=useState(false),[workDetail,setWorkDetail]=useState<any>(null),[workDetailLoading,setWorkDetailLoading]=useState(false);
 const[data,setData]=useState<any>({pros:[],verification:[],customers:[],services:[],connections:[],subscriptions:[],operations:[],payments:[],notifications:[],templates:[],broadcasts:[],analytics:null,complaints:[],feedback:[],portfolio:[],audit:[],configuration:{settings:[],flags:[],locations:[],packages:[],categories:[],subscriptionPlans:[]},subscriptionPayments:[],offers:[],serviceRequests:[],serviceCategories:[],serviceCatalogue:[]});

 useEffect(()=>{let mounted=true;
  supabase.auth.getSession().then(async({data:d})=>{if(!mounted)return;setSession(d.session);if(d.session)await checkAdmin();setLoading(false)});
  const {data:l}=supabase.auth.onAuthStateChange(async(_e,s)=>{setSession(s);if(s)await checkAdmin();else setAdmin(false);setLoading(false)});
  return()=>{mounted=false;l.subscription.unsubscribe()};
 },[]);

 async function checkAdmin(){const{data,error}=await supabase.rpc("is_admin");if(error){setAdmin(false);setMessage(error.message);return}setAdmin(Boolean(data));if(data)await loadAll()}
 async function login(){setMessage("");setLoading(true);const{error}=await supabase.auth.signInWithPassword({email,password});if(error)setMessage(error.message);else await checkAdmin();setLoading(false)}
 async function loadAll(){
  const calls:[string,string][]=[["pros","admin_marketplace_professionals"],["verification","admin_pending_verifications"],["customers","admin_customer_reputation"],["services","admin_service_catalogue"],["connections","admin_connections"],["operations","admin_job_operations"],["subscriptions","admin_subscription_list"],["subscriptionPayments","admin_subscription_payment_orders"],["templates","admin_notification_templates"],["broadcasts","admin_broadcast_campaigns"],["analytics","admin_analytics"],["payments","admin_payment_orders"],["notifications","admin_notifications"],["complaints","admin_complaints"],["portfolio","admin_portfolio_moderation"],["audit","admin_audit_log"]];
  const results=await Promise.all(calls.map(async([key,fn])=>{const{data,error}=await supabase.rpc(fn);return[key,error?[]:data||[]]}));
  const{data:configuration,error:configurationError}=await supabase.rpc("admin_configuration");
  const{data:subscriptionPlans}=await supabase.rpc("admin_subscription_plans");
  const{data:offers,error:offersError}=await supabase.from("marketing_offers").select("*").order("created_at",{ascending:false});
  const{data:serviceRequests,error:serviceRequestsError}=await supabase.from("professional_service_requests").select("*").order("created_at",{ascending:false});
  const{data:feedback,error:feedbackError}=await supabase.from("user_feedback").select("*").order("created_at",{ascending:false});
  const{data:homeServiceSettings,error:homeServiceSettingsError}=await supabase.rpc("admin_home_service_settings");
  const{data:serviceCategories,error:serviceCategoriesError}=await supabase.from("service_categories").select("id,name,slug,status").eq("status","active").order("sort_order").order("name");
  const{data:serviceCatalogue,error:serviceCatalogueError}=await supabase.from("service_catalogue_services").select("id,category_id,name,slug,status").eq("status","active").order("name");
  if(homeServiceSettingsError)setMessage("Home service settings: "+homeServiceSettingsError.message);
  if(configurationError)setMessage(configurationError.message);
  if(offersError)setMessage("Offers: "+offersError.message);
  if(serviceRequestsError)setMessage("Service requests: "+serviceRequestsError.message);
  if(serviceCategoriesError)setMessage("Service categories: "+serviceCategoriesError.message);
  if(serviceCatalogueError)setMessage("Service catalogue: "+serviceCatalogueError.message);
  if(feedbackError)setMessage("Feedback: "+feedbackError.message);
  setData({...Object.fromEntries(results),offers:offers||[],serviceRequests:serviceRequests||[],serviceCategories:serviceCategories||[],serviceCatalogue:serviceCatalogue||[],feedback:feedback||[],homeServiceSettings:homeServiceSettings||[],configuration:{...(configuration||{settings:[],flags:[],locations:[],packages:[],categories:[]}),subscriptionPlans:subscriptionPlans||[]}});
 }
 async function decideProfessionalServiceRequest(){
  const d=serviceRequestDraft;
  if(!d?.requestId)return;
  if(d.mode==="attach_existing_category"&&!d.categoryId){setMessage("Select an active category.");return;}
  if(d.mode==="create_new_category"&&!d.newCategoryName?.trim()){setMessage("Enter a new category name.");return;}
  if(d.mode==="reject"&&!d.rejectionReason?.trim()){setMessage("Enter a rejection reason.");return;}
  const confirmed=window.confirm(d.mode==="reject"?"Reject this professional service request?":"Approve this request and assign the service to the professional?");
  if(!confirmed)return;
  setMessage("Processing professional service request…");
  try{
   const{data:result,error}=await supabase.rpc("admin_decide_professional_service_request",{
    p_request_id:d.requestId,
    p_mode:d.mode,
    p_category_id:d.mode==="attach_existing_category"?d.categoryId:null,
    p_new_category_name:d.mode==="create_new_category"?d.newCategoryName.trim():null,
    p_existing_service_id:d.mode==="attach_existing_category"?(d.existingServiceId||null):null,
    p_rejection_reason:d.mode==="reject"?d.rejectionReason.trim():null
   });
   if(error)throw error;
   if(!result?.success)throw new Error("The server did not confirm the decision. Please refresh and check the request status.");
   setServiceRequestDraft(null);
   await loadAll();
   setMessage(d.mode==="reject"?"Request rejected. The service catalogue was not changed.":"Request approved and assigned to the professional. The request list has been refreshed.");
  }catch(error:any){
   setMessage("Service request decision failed: "+(error?.message||String(error)));
  }
 }
 async function sendBroadcast(){
  setMessage("");
  const title=broadcastTitle.trim(), body=broadcastMessage.trim();
  if(!title||!body){setMessage("Enter a notification title and message.");return;}
  const selected=broadcastAudience==="selected"?broadcastUserIds.split(/[,\s]+/).map(x=>x.trim()).filter(Boolean):null;
  if(broadcastAudience==="selected"&&(!selected||!selected.length)){setMessage("Enter one or more user IDs for selected recipients.");return;}
  let scheduledAt:string|null=null;
  if(broadcastSchedule.trim()){const d=new Date(broadcastSchedule.trim());if(Number.isNaN(d.getTime())||d.getTime()<=Date.now()){setMessage("Enter a future date/time with timezone, e.g. 2026-11-20T10:00:00+05:30.");return;}scheduledAt=d.toISOString();}
  const{error}=await supabase.rpc("admin_create_broadcast_campaign",{p_title:title,p_message:body,p_audience:broadcastAudience,p_delivery_channel:broadcastChannel,p_target_city:broadcastCity.trim()||null,p_selected_user_ids:selected,p_scheduled_at:scheduledAt});
  if(error){setMessage("Campaign could not be created: "+error.message);return;}
  setMessage(scheduledAt?"Campaign scheduled successfully.":"Campaign sent to eligible accounts. Push delivery depends on users having registered device tokens.");
  setBroadcastTitle("");setBroadcastMessage("");setBroadcastSchedule("");
  const{data:campaigns,error:campaignError}=await supabase.rpc("admin_broadcast_campaigns");
  if(!campaignError)setData((v:any)=>({...v,broadcasts:campaigns||[]}));
 }
 async function loadOffers(){const{data:offers,error}=await supabase.from("marketing_offers").select("*").order("created_at",{ascending:false});if(error)setMessage(error.message);else setData((v:any)=>({...v,offers:offers||[]}));}
 async function editOffer(x:any=null){
  const code=(window.prompt("Coupon code",x?.code||"")||"").trim().toUpperCase();if(!code)return;
  const title=(window.prompt("Offer title",x?.title||"")||"").trim();if(!title)return;
  const description=window.prompt("Description",x?.description||"")||null;
  const discountType=(window.prompt("Discount type: percentage or fixed",x?.discount_type||"percentage")||"percentage").toLowerCase();
  if(!["percentage","fixed"].includes(discountType)){setMessage("Discount type must be percentage or fixed.");return;}
  const discountValue=Number(window.prompt("Discount value",String(x?.discount_value||""))||0);
  const appliesTo=(window.prompt("Applies to: customer_connections, professional_subscription, both",x?.applies_to||"both")||"both").toLowerCase();
  if(!["customer_connections","professional_subscription","both"].includes(appliesTo)){setMessage("Invalid offer eligibility.");return;}
  const minPurchase=Number(window.prompt("Minimum purchase INR",String(x?.min_purchase_inr||0))||0);
  const maxRaw=window.prompt("Maximum total redemptions (blank = unlimited)",x?.max_redemptions==null?"":String(x.max_redemptions));
  const perUserRaw=window.prompt("Maximum redemptions per user (blank = unlimited)",x?.per_user_limit==null?"":String(x.per_user_limit));
  const startsRaw=window.prompt("Starts at ISO date/time (blank = immediately)",x?.starts_at||"");
  const endsRaw=window.prompt("Ends at ISO date/time (blank = no end)",x?.ends_at||"");
  if(!Number.isFinite(discountValue)||discountValue<=0||(discountType==="percentage"&&discountValue>100)||!Number.isFinite(minPurchase)||minPurchase<0){setMessage("Please enter valid discount and minimum purchase values.");return;}
  const payload={code,title,description,discount_type:discountType,discount_value:discountValue,applies_to:appliesTo,min_purchase_inr:minPurchase,max_redemptions:maxRaw?.trim()?Number(maxRaw):null,per_user_limit:perUserRaw?.trim()?Number(perUserRaw):null,starts_at:startsRaw?.trim()?startsRaw:null,ends_at:endsRaw?.trim()?endsRaw:null,status:x?.status||"inactive",updated_at:new Date().toISOString()};
  const q=x?.id?supabase.from("marketing_offers").update(payload).eq("id",x.id):supabase.from("marketing_offers").insert(payload);
  const{error}=await q;if(error){setMessage("Offer save failed: "+error.message);return;}setMessage("Offer saved. It is not yet applied at checkout; redemption integration is a separate step.");await loadOffers();await supabase.rpc("admin_record_audit",{p_action:x?.id?"update_offer":"create_offer",p_entity_type:"marketing_offer",p_entity_id:x?.id||null,p_metadata:{code}});
 }
 async function toggleOffer(x:any){const next=x.status==="active"?"inactive":"active";const{error}=await supabase.from("marketing_offers").update({status:next,updated_at:new Date().toISOString()}).eq("id",x.id);if(error){setMessage(error.message);return;}setMessage("Offer "+next+".");await loadOffers();await supabase.rpc("admin_record_audit",{p_action:next+"_offer",p_entity_type:"marketing_offer",p_entity_id:x.id,p_metadata:{code:x.code}})}
 async function deleteOffer(x:any){if(!window.confirm("Delete coupon "+x.code+"?"))return;const{error}=await supabase.from("marketing_offers").delete().eq("id",x.id);if(error){setMessage(error.message);return;}setMessage("Offer deleted.");await loadOffers();}
 async function signOut(){await supabase.auth.signOut();setAdmin(false);setSession(null)}
 async function act(fn:string,args:any,success:string,refresh=loadAll,entityType?:string,entityId?:string,metadata:any={}){setMessage("");const{error}=await supabase.rpc(fn,args);if(error){setMessage(error.message);return}if(entityType){const{error:auditError}=await supabase.rpc("admin_record_audit",{p_action:fn,p_entity_type:entityType,p_entity_id:entityId||null,p_metadata:{source:"mobile_admin",...metadata}});if(auditError){setMessage("Action succeeded, but audit logging failed: "+auditError.message);return}}setMessage(success);await refresh();}
 async function verify(id:string,decision:"approved"|"rejected"){const note=decision==="rejected"?window.prompt("Reason for rejection (optional):")||null:null;await act("admin_review_verification",{p_document_id:id,p_decision:decision,p_note:note},decision==="approved"?"Professional approved.":"Professional rejected.",loadAll,"verification",id);}
 async function proStatus(id:string,status:"active"|"suspended"){await act("admin_set_professional_status",{p_user_id:id,p_status:status},status==="active"?"Professional activated.":"Professional suspended.",loadPros,"professional",id);}
 async function proAvailability(id:string,available:boolean){await act("admin_set_professional_availability",{p_user_id:id,p_available:available},available?"Professional made available.":"Professional made unavailable.",loadPros,"professional",id);}
 async function portfolioReview(id:string,decision:"approved"|"rejected"){const note=window.prompt(decision==="rejected"?"Reason for rejection (optional):":"Admin note (optional):")||null;await act("admin_review_portfolio",{p_portfolio_id:id,p_decision:decision,p_note:note},"Portfolio updated.",loadPortfolio,"portfolio",id);}
 async function complaintReview(id:string,status:string){const note=window.prompt("Admin note (optional):")||null;await act("admin_review_complaint",{p_complaint_id:id,p_status:status,p_note:note},"Complaint updated.",loadComplaints,"complaint",id);}
 async function loadPros(){const{data,error}=await supabase.rpc("admin_marketplace_professionals");if(error)setMessage(error.message);else setData((v:any)=>({...v,pros:data||[]}))}
 async function loadServices(){const[{data,error},{data:homeServiceSettings, error:homeSettingsError}]=await Promise.all([supabase.rpc("admin_service_catalogue"),supabase.rpc("admin_home_service_settings")]);if(error)setMessage(error.message);if(homeSettingsError)setMessage("Home service settings: "+homeSettingsError.message);setData((v:any)=>({...v,services:data||[],homeServiceSettings:homeServiceSettings||[]}))}
 async function setHomeService(id:string,show:boolean,order:number){setMessage("");const{error}=await supabase.rpc("admin_set_home_service",{p_service_id:id,p_show_on_home:show,p_home_display_order:order});if(error){setMessage("Could not update home page service: "+error.message);return;}setMessage(show?"Service will appear on the home page.":"Service hidden from the home page.");await loadServices();}
 async function setServiceStatus(id:string,active:boolean){await act("admin_set_service_status",{p_service_id:id,p_active:active},active?"Service activated.":"Service deactivated.",loadServices,"service",id)}
 async function setSubServiceStatus(id:string,active:boolean){await act("admin_set_sub_service_status",{p_sub_service_id:id,p_active:active},active?"Sub-service activated.":"Sub-service deactivated.",loadServices,"sub_service",id)}
 async function refreshCategoryList(){const{data:configuration,error}=await supabase.rpc("admin_configuration");if(error){setMessage("Category saved, but category list could not refresh: "+error.message);return;}setData((v:any)=>({...v,configuration:{...(v.configuration||{}),...(configuration||{})}}));}
 async function saveServiceCategory(x:any=null){
  const name=window.prompt("Category name",x?.name||"")||"";
  if(!name.trim())return;
  const description=window.prompt("Category description (optional)",x?.description||"")||"";
  const status=x?.id?(window.confirm("Keep this category active? Choose Cancel to deactivate it.")?"active":"inactive"):"active";
  const categories=[...(data.configuration.categories||[])].sort((a:any,b:any)=>Number(a.sort_order||0)-Number(b.sort_order||0)||a.name.localeCompare(b.name));
  const nextOrder=x?.id?Number(x.sort_order||0):(categories.length?Math.max(...categories.map((q:any)=>Number(q.sort_order||0)))+1:0);
  const {error}=await supabase.rpc("admin_save_service_category",{p_action:x?.id?"update":"create",p_category_id:x?.id||null,p_name:name.trim(),p_slug:x?.slug||null,p_icon:x?.icon||null,p_description:description.trim()||null,p_status:status,p_sort_order:nextOrder});
  if(error){setMessage("Category could not be saved: "+error.message);return;}
  setMessage("Category saved successfully.");await refreshCategoryList();
 }
 async function deleteServiceCategory(category:any){
  const confirmed=window.confirm("Delete category '"+category.name+"'? This cannot be undone. Categories containing services cannot be deleted.");
  if(!confirmed)return;
  const{error}=await supabase.rpc("admin_delete_service_category",{p_category_id:category.id});
  if(error){setMessage("Category could not be deleted: "+error.message);return;}
  setMessage("Category deleted successfully.");
  await refreshCategoryList();
 }
 async function moveServiceCategory(categoryId:string,direction:-1|1){
  const categories=[...(data.configuration.categories||[])].sort((a:any,b:any)=>Number(a.sort_order||0)-Number(b.sort_order||0)||a.name.localeCompare(b.name));
  const index=categories.findIndex((x:any)=>x.id===categoryId),target=index+direction;
  if(index<0||target<0||target>=categories.length)return;
  const reordered=[...categories];[reordered[index],reordered[target]]=[reordered[target],reordered[index]];
  const updates=reordered.map((x:any,i:number)=>supabase.rpc("admin_save_service_category",{p_action:"update",p_category_id:x.id,p_name:x.name,p_slug:x.slug||null,p_icon:x.icon||null,p_description:x.description||null,p_status:x.status||"active",p_sort_order:i}));
  const results=await Promise.all(updates);const failed=results.find((r:any)=>r.error);
  if(failed){setMessage("Could not update category order: "+failed.error.message);await refreshCategoryList();return;}
  setMessage("Category order updated. Find a Pro will use this order.");await refreshCategoryList();
 }
 async function editCatalogueService(x:any=null){const name=window.prompt("Service name",x?.service_name||"")||"";if(!name.trim())return;const description=window.prompt("Description",x?.service_description||"")||"";const categories=data.configuration.categories||[];let categoryId=x?.category_id||null;if(!categoryId&&categories.length){const choice=window.prompt("Category: "+categories.map((q:any)=>q.name).join(", "),categories[0].name);const found=categories.find((q:any)=>q.name.toLowerCase()===String(choice||"").trim().toLowerCase());categoryId=found?.id||null}if(!categoryId){setMessage("Select a valid category.");return}const status=window.confirm("Keep service active?")?"active":"inactive";await act("admin_save_catalogue_service",{p_action:x?.service_id?"update":"create",p_service_id:x?.service_id||null,p_category_id:categoryId,p_name:name.trim(),p_slug:x?.service_slug||null,p_icon:x?.service_icon||null,p_description:description.trim()||null,p_status:status,p_sort_order:Number(x?.service_sort_order||0)},"Service saved.",loadServices,"service",x?.service_id)}
 async function editCatalogueSubService(x:any,serviceId:string){const name=window.prompt("Sub-service name",x?.sub_service_name||"")||"";if(!name.trim())return;const description=window.prompt("Description",x?.sub_service_description||"")||"";const status=window.confirm("Keep sub-service active?")?"active":"inactive";await act("admin_save_catalogue_sub_service",{p_action:x?.sub_service_id?"update":"create",p_sub_service_id:x?.sub_service_id||null,p_service_id:serviceId,p_name:name.trim(),p_slug:x?.sub_service_slug||null,p_description:description.trim()||null,p_status:status,p_sort_order:Number(x?.sub_service_sort_order||0)},"Sub-service saved.",loadServices,"sub_service",x?.sub_service_id)}
 async function deleteCatalogueService(x:any){if(!window.confirm("Delete this service? Existing sub-services must not be in use."))return;await act("admin_save_catalogue_service",{p_action:"delete",p_service_id:x.service_id},"Service deleted.",loadServices,"service",x.service_id)}
 async function deleteCatalogueSubService(x:any){if(!window.confirm("Delete this sub-service?"))return;await act("admin_save_catalogue_sub_service",{p_action:"delete",p_sub_service_id:x.sub_service_id},"Sub-service deleted.",loadServices,"sub_service",x.sub_service_id)}

 async function loadPortfolio(){const{data,error}=await supabase.rpc("admin_portfolio_moderation");if(error)setMessage(error.message);else setData((v:any)=>({...v,portfolio:data||[]}))}
  async function inspectProfessional(id:string){setProDetailLoading(true);const[{data,error},{data:documents,error:documentsError}]=await Promise.all([supabase.rpc("admin_professional_360",{p_user_id:id}),supabase.rpc("admin_professional_verification_documents",{p_user_id:id})]);if(error){setMessage(error.message);setProDetail(null)}else{if(documentsError)setMessage("Verification documents: "+documentsError.message);const professional=data?.professional||{};let gpsArea="No GPS coordinates saved in professional profile.";const lat=Number(professional.base_latitude),lon=Number(professional.base_longitude);if(professional.base_latitude!=null&&professional.base_longitude!=null&&Number.isFinite(lat)&&Number.isFinite(lon)){gpsArea="GPS saved ("+lat.toFixed(6)+", "+lon.toFixed(6)+")";try{const response=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=10&lat="+encodeURIComponent(String(lat))+"&lon="+encodeURIComponent(String(lon)),{headers:{"Accept-Language":"en"}});if(response.ok){const result=await response.json();const a=result.address||{};const city=a.city||a.town||a.village||a.municipality||a.city_district||a.county||a.state_district||"";const state=a.state||"";const place=[city,state].filter(Boolean).join(", ");if(place)gpsArea=place+" • GPS saved ("+lat.toFixed(6)+", "+lon.toFixed(6)+")";else if(result.display_name)gpsArea=result.display_name+" • GPS saved ("+lat.toFixed(6)+", "+lon.toFixed(6)+")"}}catch{}}setProDetail({userId:id,...(data||{}),gpsArea,verificationDocuments:documents?.documents||[],skillVerificationStatus:documents?.skill_verification_status||data?.professional?.skill_verification_status||"unverified"})}setProDetailLoading(false)}
 async function inspectCustomer(id:string){if(!id){setMessage("Customer ID is missing.");return}setMessage("");setCustomerDetailLoading(true);setCustomerDetail({userId:id});const{data,error}=await supabase.rpc("admin_customer_360",{p_user_id:id});if(error){setMessage("Customer 360 failed: "+error.message);setCustomerDetail(null)}else if(!data){setMessage("Customer 360 returned no data.");setCustomerDetail(null)}else setCustomerDetail({userId:id,...data});setCustomerDetailLoading(false)}
 async function inspectWork(id:string){setWorkDetailLoading(true);const{data,error}=await supabase.rpc("admin_work_360",{p_job_id:id});if(error){setMessage(error.message);setWorkDetail(null)}else setWorkDetail(data||null);setWorkDetailLoading(false)}
 async function saveServiceArea(id:string,area:any){setMessage("");const{error}=await supabase.rpc("admin_save_professional_service_area",{p_action:area.id?"update":"create",p_user_id:id,p_area_id:area.id||null,p_label:area.label,p_city:area.city||null,p_state:area.state||null,p_latitude:area.latitude??null,p_longitude:area.longitude??null,p_radius_km:area.radius_km||10,p_is_primary:Boolean(area.is_primary)});if(error){setMessage(error.message);return}await supabase.rpc("admin_record_audit",{p_action:"admin_save_professional_service_area",p_entity_type:"service_area",p_entity_id:area.id||null,p_metadata:{professional_id:id,action:area.id?"update":"create"}});setMessage("Service area saved.");await inspectProfessional(id)}
 async function promptServiceArea(id:string,existing:any=null){const label=window.prompt("Area label",existing?.label||"")||"";if(!label.trim())return;const city=window.prompt("City",existing?.city||"")||"";const state=window.prompt("State",existing?.state||"")||"";const radius=Number(window.prompt("Radius in km",String(existing?.radius_km||10))||"10");if(!Number.isFinite(radius)||radius<=0||radius>500){setMessage("Radius must be between 0 and 500 km.");return}const latitudeText=window.prompt("Latitude (optional)",existing?.latitude==null?"":String(existing.latitude));const longitudeText=window.prompt("Longitude (optional)",existing?.longitude==null?"":String(existing.longitude));const latitude=latitudeText?.trim()?Number(latitudeText):null;const longitude=longitudeText?.trim()?Number(longitudeText):null;if(latitude!==null&&(!Number.isFinite(latitude)||latitude<-90||latitude>90)){setMessage("Invalid latitude.");return}if(longitude!==null&&(!Number.isFinite(longitude)||longitude<-180||longitude>180)){setMessage("Invalid longitude.");return}const primary=window.confirm("Make this the primary service area?");await saveServiceArea(id,{...existing,label:label.trim(),city:city.trim(),state:state.trim(),radius_km:radius,latitude,longitude,is_primary:primary})}
 async function deleteServiceArea(id:string,areaId:string){if(!window.confirm("Delete this service area?"))return;setMessage("");const{error}=await supabase.rpc("admin_save_professional_service_area",{p_action:"delete",p_user_id:id,p_area_id:areaId});if(error){setMessage(error.message);return}await supabase.rpc("admin_record_audit",{p_action:"admin_save_professional_service_area",p_entity_type:"service_area",p_entity_id:areaId,p_metadata:{professional_id:id,action:"delete"}});setMessage("Service area deleted.");await inspectProfessional(id)}
 async function openDocument(path:string){const{data,error}=await supabase.storage.from("verification-documents").createSignedUrl(path,300);if(error)setMessage(error.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank")}
 async function loadFeedback(){const{data:feedback,error}=await supabase.from("user_feedback").select("*").order("created_at",{ascending:false});if(error)setMessage(error.message);else setData((v:any)=>({...v,feedback:feedback||[]}));}
 async function reviewFeedback(x:any,status:string){const note=window.prompt("Admin note (optional):",x.admin_note||"");if(note===null)return;const{error}=await supabase.from("user_feedback").update({status,admin_note:note.trim()||null,updated_at:new Date().toISOString()}).eq("id",x.id);if(error){setMessage("Feedback update failed: "+error.message);return;}setMessage("Feedback updated.");await loadFeedback();await supabase.rpc("admin_record_audit",{p_action:"review_user_feedback",p_entity_type:"user_feedback",p_entity_id:x.id,p_metadata:{status,category:x.category}});}
 async function openFeedbackAttachment(path:string){const{data,error}=await supabase.storage.from("user-feedback").createSignedUrl(path,300);if(error)setMessage(error.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank");}
 async function loadComplaints(){const{data,error}=await supabase.rpc("admin_complaints");if(error)setMessage(error.message);else setData((v:any)=>({...v,complaints:data||[]}))}
 async function loadConfiguration(){const{data,error}=await supabase.rpc("admin_configuration");if(error)setMessage(error.message);else setData((v:any)=>({...v,configuration:data||{settings:[],flags:[],locations:[],packages:[],categories:[]}}))}
 async function toggleFlag(x:any){await act("admin_set_feature_flag",{p_key:x.key,p_enabled:!x.enabled,p_description:x.description||null},!x.enabled?"Feature enabled.":"Feature disabled.",loadConfiguration,"feature_flag",undefined,{key:x.key})}
 async function editSetting(x:any){const raw=window.prompt("JSON value for "+x.key,JSON.stringify(x.value??{}));if(raw===null)return;let value:any;try{value=JSON.parse(raw)}catch{setMessage("Invalid JSON value.");return}await act("admin_upsert_app_setting",{p_key:x.key,p_value:value,p_description:x.description||null,p_is_public:Boolean(x.is_public)},"Setting updated.",loadConfiguration,"app_setting",undefined,{key:x.key})}
 async function addPackage(){const name=(window.prompt("Package name (e.g. Premium 20)")||"").trim();if(!name)return;const available=["p199","p249","p299","p399","p499","p999"].filter(code=>!(data.configuration.packages||[]).some((x:any)=>String(x.code)===code));if(!available.length){setMessage("All additional package codes are in use. Contact support to add more codes.");return}const code=(window.prompt("Choose unused package code: "+available.join(", "),available[0])||"").trim().toLowerCase();if(!available.includes(code)){setMessage("Choose one of the available unused codes.");return}const price=Number(window.prompt("Price in INR","199")||"");const connections=Number(window.prompt("Number of connections","10")||"");const validity=Number(window.prompt("Validity in days","30")||"");if(!Number.isFinite(price)||price<0||!Number.isInteger(connections)||connections<=0||!Number.isInteger(validity)||validity<=0){setMessage("Enter a valid price, positive whole-number connections, and validity days.");return}await act("admin_create_connection_package",{p_code:code,p_name:name,p_price_inr:price,p_connections:connections,p_validity_days:validity,p_active:true},"Connection package created.",loadConfiguration,"connection_package",undefined,{code,name})}
 async function editPackage(x:any){const price=Number(window.prompt("Price in INR",String(x.price_inr))||x.price_inr);const connections=Number(window.prompt("Connections",String(x.connections))||x.connections);const validity=Number(window.prompt("Validity days",String(x.validity_days))||x.validity_days);if(!Number.isFinite(price)||!Number.isFinite(connections)||!Number.isFinite(validity)||price<0||connections<=0||validity<=0){setMessage("Invalid package values.");return}await act("admin_set_connection_package",{p_code:x.code,p_price_inr:price,p_connections:connections,p_validity_days:validity,p_active:Boolean(x.is_active)},"Package updated.",loadConfiguration,"connection_package",undefined,{code:String(x.code)})}
 async function togglePackage(x:any){await act("admin_set_connection_package",{p_code:x.code,p_price_inr:x.price_inr,p_connections:x.connections,p_validity_days:x.validity_days,p_active:!x.is_active},!x.is_active?"Package activated.":"Package deactivated.",loadConfiguration,"connection_package",undefined,{code:String(x.code)})}
 async function saveLocation(existing:any=null){const name=window.prompt("Location name",existing?.name||"")||"";const city=window.prompt("City",existing?.city||"")||"";if(!name.trim()||!city.trim())return;const state=window.prompt("State",existing?.state||"")||"";const country=window.prompt("Country",existing?.country||"India")||"India";const radius=Number(window.prompt("Radius in km",String(existing?.radius_km||25))||"25");const latText=window.prompt("Latitude (optional)",existing?.latitude==null?"":String(existing.latitude));const lonText=window.prompt("Longitude (optional)",existing?.longitude==null?"":String(existing.longitude));const latitude=latText?.trim()?Number(latText):null;const longitude=lonText?.trim()?Number(lonText):null;if(!Number.isFinite(radius)||radius<=0||radius>500){setMessage("Radius must be between 0 and 500 km.");return}if(latitude!==null&&(!Number.isFinite(latitude)||latitude<-90||latitude>90)){setMessage("Invalid latitude.");return}if(longitude!==null&&(!Number.isFinite(longitude)||longitude<-180||longitude>180)){setMessage("Invalid longitude.");return}const status=window.confirm("Activate this location?")?"active":"inactive";await act("admin_save_service_location",{p_action:existing?.id?"update":"create",p_id:existing?.id||null,p_name:name.trim(),p_city:city.trim(),p_state:state.trim()||null,p_country:country.trim()||"India",p_latitude:latitude,p_longitude:longitude,p_radius_km:radius,p_status:status},"Location saved.",loadConfiguration,"service_location",existing?.id||undefined)}
 async function deleteLocation(x:any){if(!window.confirm("Delete this service location?"))return;await act("admin_save_service_location",{p_action:"delete",p_id:x.id},"Location deleted.",loadConfiguration,"service_location",x.id)}

 const match=(x:any)=>{const q=search.trim().toLowerCase();if(q&&!JSON.stringify(x).toLowerCase().includes(q))return false;if(filter==="all")return true;return x.status===filter||x.verification_status===filter||x.moderation_status===filter||(filter==="active"&&x.is_active)||(filter==="available"&&x.is_available);};
 const filtered=(key:string)=>data[key].filter(match);
 const professionalSubscription=(id:string)=>data.subscriptions.find((x:any)=>x.professional_id===id);
 const professionalPayments=(id:string)=>data.subscriptionPayments.filter((x:any)=>x.professional_id===id).sort((a:any,b:any)=>new Date(b.created_at||0).getTime()-new Date(a.created_at||0).getTime());
 const filteredProfessionals=data.pros.filter((x:any)=>{
  const q=search.trim().toLowerCase();
  const sub=professionalSubscription(x.user_id);
  const serviceMatch=!proServiceFilter||String(x.headline||"").toLowerCase().includes(proServiceFilter.toLowerCase());
  const cityMatch=!proCityFilter||String(x.city||"").toLowerCase().includes(proCityFilter.toLowerCase())||String(x.state||"").toLowerCase().includes(proCityFilter.toLowerCase());
  const subStatus= !sub?"none":sub.current_period_end&&new Date(sub.current_period_end).getTime()<Date.now()?"expired":sub.current_period_end&&new Date(sub.current_period_end).getTime()<Date.now()+7*86400000?"expiring":sub.status;
  const subscriptionMatch=proSubFilter==="all"||(proSubFilter==="no_subscription"?!sub:proSubFilter==="active"?Boolean(sub&&sub.status==="active"&&subStatus!=="expired"):proSubFilter===subStatus);
  return (!q||JSON.stringify(x).toLowerCase().includes(q))&&serviceMatch&&cityMatch&&subscriptionMatch&&(filter==="all"||x.verification_status===filter||(filter==="active"&&x.is_available)||(filter==="available"&&x.is_available)||(filter==="suspended"&&x.verification_status==="suspended"));
 });

 if(loading)return <View style={s.center}><ActivityIndicator/><Text style={s.muted}>Loading admin console…</Text></View>;
 if(!session)return <View style={s.center}><View style={s.login}><Text style={s.logo}>KAMPRO</Text><Text style={s.title}>Admin Console</Text><Text style={s.muted}>Authorized administrators only.</Text><TextInput style={s.input} autoCapitalize="none" keyboardType="email-address" placeholder="Admin email" value={email} onChangeText={setEmail}/><TextInput style={s.input} secureTextEntry placeholder="Password" value={password} onChangeText={setPassword}/><Pressable style={s.primary} onPress={login}><Text style={s.primaryText}>Sign in to Admin</Text></Pressable>{message?<Text style={s.error}>{message}</Text>:null}</View></View>;
 if(!admin)return <View style={s.center}><View style={s.login}><Text style={s.title}>Admin access required</Text><Text style={s.muted}>This account is not on the KAMPRO admin allow-list.</Text><Pressable style={s.secondary} onPress={signOut}><Text>Sign out</Text></Pressable>{message?<Text style={s.error}>{message}</Text>:null}</View></View>;

 const counts={verified:data.pros.filter((x:any)=>x.verification_status==="verified").length,pending:data.verification.length,customers:data.customers.length,paid:data.payments.filter((x:any)=>x.status==="paid").length,complaints:data.complaints.filter((x:any)=>["open","under_review"].includes(x.status)).length,portfolio:data.portfolio.filter((x:any)=>x.moderation_status==="pending").length,services:data.services.filter((x:any)=>x.service_status==="active").length};
  const money=(n:any)=>"₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const connectionGross=data.payments.filter((x:any)=>x.status==="paid").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const subscriptionGross=data.subscriptionPayments.filter((x:any)=>x.status==="paid").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const connectionRefunds=data.payments.filter((x:any)=>x.status==="refunded").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const subscriptionRefunds=data.subscriptionPayments.filter((x:any)=>x.status==="refunded").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const grossCollections=connectionGross+subscriptionGross, refunds=connectionRefunds+subscriptionRefunds, netCollections=grossCollections-refunds;
  const now=Date.now(), week=7*24*60*60*1000;
  const activePros=data.pros.filter((x:any)=>Boolean(x.is_available)).length;
  const expiredSubs=data.subscriptions.filter((x:any)=>x.status==="active"&&x.current_period_end&&new Date(x.current_period_end).getTime()<now).length;
  const expiringSubs=data.subscriptions.filter((x:any)=>x.status==="active"&&x.current_period_end&&new Date(x.current_period_end).getTime()>=now&&new Date(x.current_period_end).getTime()<=now+week).length;
  const exhaustedSubs=data.subscriptions.filter((x:any)=>x.status==="active"&&Number(x.connection_limit||0)>0&&Number(x.connections_used||0)>=Number(x.connection_limit||0)).length;
  const repeatCustomers=data.customers.filter((x:any)=>Number(x.jobs_completed||0)>1).length;
  const noCompletedJobCustomers=data.customers.filter((x:any)=>Number(x.jobs_completed||0)===0).length;
  const failedPayments=[...data.payments,...data.subscriptionPayments].filter((x:any)=>x.status==="failed").length;
  const pendingServiceRequests=data.serviceRequests.filter((x:any)=>["pending","submitted","under_review"].includes(String(x.status||"").toLowerCase())).length;
  const dashMetric=(label:string,value:string|number,tabTarget?:Tab,sub?:string)=><Pressable key={label} style={s.metric} onPress={tabTarget?()=>setTab(tabTarget):undefined}><Text style={s.muted}>{label}</Text><Text style={s.metricValue}>{String(value)}</Text>{sub?<Text style={s.muted}>{sub}</Text>:null}{tabTarget?<Text style={s.linkHint}>View details →</Text>:null}</Pressable>;
  const dashAction=(label:string,count:number,target:Tab,detail:string)=><Pressable key={label} style={s.actionRow} onPress={()=>setTab(target)}><View style={{flex:1}}><Text style={s.rowTitle}>{label}</Text><Text style={s.muted}>{detail}</Text></View><Text style={s.actionCount}>{count}</Text><Text style={s.linkHint}>View →</Text></Pressable>;
 return <View style={s.page}>
  {message?<View style={{marginHorizontal:12,marginTop:8,padding:11,borderRadius:8,backgroundColor:message.toLowerCase().includes("failed")||message.toLowerCase().includes("error")?"#FDECEC":"#EAF7EE"}}><Text style={{color:message.toLowerCase().includes("failed")||message.toLowerCase().includes("error")?"#9B1C1C":"#176B38",fontWeight:"600"}}>{message}</Text></View>:null}
  <View style={s.header}><View><Text style={s.logo}>KAMPRO</Text><Text style={s.title}>Admin Console</Text></View><Pressable onPress={signOut} style={s.secondary}><Text>Sign out</Text></Pressable></View>
  <View style={s.navWrap}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>{tabs.map(x=><Pressable key={x} onPress={()=>setTab(x)} style={tab===x?s.tabActive:s.tab}><Text style={tab===x?s.tabTextActive:s.tabText}>{x==="dashboard"?"Dashboard":x[0].toUpperCase()+x.slice(1)}</Text></Pressable>)}</ScrollView></View>
  <ScrollView style={s.body} contentContainerStyle={s.bodyInner}>
   {tab!=="dashboard"&&<View style={s.filters}><TextInput style={s.filterInput} placeholder={"Search "+tab+"..."} value={search} onChangeText={setSearch}/><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>{["all","active","pending","verified","suspended","available","open","under_review","resolved","approved","rejected","paid","cancelled"].map(x=><Pressable key={x} style={filter===x?s.filterActive:s.filterButton} onPress={()=>setFilter(x)}><Text style={filter===x?s.filterActiveText:s.filterText}>{x.replaceAll("_"," ")}</Text></Pressable>)}</ScrollView></View>}
    {proDetail&&<View style={s.detail}>      <View style={s.detailRow}><Text style={s.sectionTitle}>Professional 360°</Text><Pressable style={s.secondary} onPress={()=>setProDetail(null)}><Text>Close</Text></Pressable></View>      {proDetailLoading?<ActivityIndicator/>:<>        <Text style={s.sectionTitle}>{proDetail.profile?.display_name||proDetail.profile?.full_name||"Professional"}</Text>        <Text style={s.muted}>{proDetail.professional?.headline||"No headline"} • Trust {Math.round(proDetail.professional?.trust_score||0)}/100</Text>        <View style={s.grid}>          {[            ["Verification",proDetail.professional?.verification_status||"—"],            ["Availability",proDetail.professional?.is_available?"Available":"Unavailable"],            ["Account",proDetail.profile?.account_status||"—"],            ["Experience",String(proDetail.professional?.years_experience??0)+" years"],            ["Response rate",String(proDetail.professional?.response_rate??0)+"%"],            ["Completion rate",String(proDetail.professional?.completion_rate??0)+"%"],            ["Cancellation rate",String(proDetail.professional?.cancellation_rate??0)+"%"],            ["Service radius",String(proDetail.professional?.service_radius_km??0)+" km"]          ].map(([k,v])=><View key={k} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.detailValue}>{v}</Text></View>)}        </View>        <Text style={s.sectionTitle}>Profile</Text>        <Text style={s.muted}>{proDetail.professional?.about||proDetail.profile?.bio||"No profile description."}</Text>
        {(()=>{
         const p=proDetail.professional||{},u=proDetail.profile||{};
         const fields=[u.display_name||u.full_name,p.headline,p.about,u.city||u.state,p.years_experience,p.service_radius_km,(proDetail.services||[]).length>0,(proDetail.areas||[]).length>0];
         const complete=fields.filter((v:any)=>v!==null&&v!==undefined&&v!==""&&v!==false&&v!==0).length;
         const pct=Math.round(complete/fields.length*100);
         const sub=professionalSubscription(proDetail.userId);
         const expired=Boolean(sub?.current_period_end&&new Date(sub.current_period_end).getTime()<Date.now());
         const issues=[p.verification_status!=="verified",!p.is_available,expired,Number(p.cancellation_rate||0)>=25,Number(p.completion_rate||0)<50].filter(Boolean).length;
         const health=issues>=3?"At Risk":issues>=1?"Needs Attention":"Healthy";
         const payments=professionalPayments(proDetail.userId);
         return <><View style={s.grid}><View style={s.metric}><Text style={s.muted}>Profile completeness</Text><Text style={s.metricValue}>{pct}%</Text></View><View style={s.metric}><Text style={s.muted}>Professional health</Text><Text style={s.metricValue}>{health}</Text></View></View><Text style={[s.sectionTitle,{marginTop:14}]}>Subscription & connections</Text>{sub?<><Text style={s.muted}>{sub.plan_name||"Plan"} • {sub.status} • {sub.current_period_end?"Expires "+new Date(sub.current_period_end).toLocaleDateString():"No expiry date"}</Text><Text style={s.muted}>Connections used: {sub.connections_used||0}/{sub.connection_limit||0}</Text></>:<Text style={s.muted}>No subscription record found.</Text>}<Text style={[s.sectionTitle,{marginTop:14}]}>Subscription payment history</Text>{!payments.length?<Text style={s.muted}>No subscription payment history.</Text>:payments.map((x:any)=><View key={x.order_id||x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.plan_name||"Subscription"} • ₹{Number(x.amount_inr||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>{x.status} • {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text></View></View>)}</>;
        })()}        <Text style={[s.sectionTitle,{marginTop:14}]}>Services</Text>        {!proDetail.services?.length?<Text style={s.muted}>No service assignments.</Text>:proDetail.services.map((x:any)=><View key={x.sub_service_id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.service_name} → {x.sub_service_name}</Text><Text style={s.detailValue}>{x.years_experience||0} years {x.is_primary?"• Primary":""} • {x.sub_service_status}</Text></View></View>)}        <Text style={[s.sectionTitle,{marginTop:14}]}>GPS registration location</Text><View style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{proDetail.gpsArea||"GPS location not checked."}</Text><Text style={s.muted}>Approximate area resolved from the GPS coordinates saved during registration. Exact coordinates are shown only to administrators.</Text><Text style={s.detailValue}>Service radius: {proDetail.professional?.service_radius_km??"—"} km</Text></View></View><View style={s.detailRow}><Text style={s.sectionTitle}>Service areas</Text><Pressable style={s.primary} onPress={()=>promptServiceArea(proDetail.userId)}><Text style={s.primaryText}>Add area</Text></Pressable></View>        {(proDetail.areas||[]).map((a:any)=><View key={a.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{a.label||"Area"} {a.is_primary?"• Primary":""}</Text><Text style={s.detailValue}>{(a.city||"")+" "+(a.state||"")+" • "+(a.radius_km||0)+" km"+(a.latitude!=null&&a.longitude!=null?" • "+a.latitude+", "+a.longitude:"")}</Text></View><View style={s.actions}><Pressable style={s.secondary} onPress={()=>promptServiceArea(proDetail.userId,a)}><Text>Edit</Text></Pressable><Pressable style={s.danger} onPress={()=>deleteServiceArea(proDetail.userId,a.id)}><Text style={s.dangerText}>Delete</Text></Pressable></View></View>)}        {!(proDetail.areas||[]).length&&<Text style={s.muted}>No service areas.</Text>}        <Text style={[s.sectionTitle,{marginTop:14}]}>Identity & skill documents</Text>
        <View style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>Identity verification status</Text><Text style={s.detailValue}>{proDetail.professional?.verification_status||"unverified"}</Text></View></View>
        <View style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>Skill verification status</Text><Text style={s.detailValue}>{proDetail.skillVerificationStatus||"unverified"}</Text></View></View>
        {(()=>{
          const docs=proDetail.verificationDocuments||proDetail.verification||[];
          const identityDocs=docs.filter((x:any)=>!String(x.document_type||"").toLowerCase().startsWith("skill:"));
          const skillDocs=docs.filter((x:any)=>String(x.document_type||"").toLowerCase().startsWith("skill:"));
          const renderDocs=(items:any[],empty:string)=><>{!items.length?<Text style={s.muted}>{empty}</Text>:items.map((x:any)=><View key={x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{String(x.document_type||"Document").replace(/^(identity|skill):\\s*/i,"")}</Text><Text style={s.detailValue}>{String(x.status||"unknown").toUpperCase()} • Uploaded {x.submitted_at?new Date(x.submitted_at).toLocaleString():"—"}</Text>{x.reviewed_at?<Text style={s.muted}>Reviewed {new Date(x.reviewed_at).toLocaleString()}</Text>:null}{x.reviewer_note?<Text style={s.muted}>Admin note: {x.reviewer_note}</Text>:null}<View style={[s.actions,{marginTop:8,flexWrap:"wrap"}]}><Pressable style={s.secondary} onPress={()=>openDocument(x.document_path)}><Text>View original document</Text></Pressable>{x.status==="pending"?<><Pressable style={s.primary} onPress={()=>verify(x.id,"approved")}><Text style={s.primaryText}>Approve</Text></Pressable><Pressable style={s.danger} onPress={()=>verify(x.id,"rejected")}><Text style={s.dangerText}>Reject</Text></Pressable></>:null}</View></View></View>)}</>;
          return <><Text style={[s.detailKey,{marginTop:12,fontWeight:"800"}]}>Identity documents</Text>{renderDocs(identityDocs,"No identity documents uploaded.")}<Text style={[s.detailKey,{marginTop:16,fontWeight:"800"}]}>Skill certificates and supporting documents</Text>{renderDocs(skillDocs,"No skill documents uploaded.")}</>;
        })()}        <Text style={[s.sectionTitle,{marginTop:14}]}>Connections</Text>        <Text style={s.muted}>Total {proDetail.connections?.total||0} • Active {proDetail.connections?.active||0}</Text>        {(proDetail.connections?.recent||[]).map((x:any)=><View key={x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.customer_name}</Text><Text style={s.detailValue}>{x.purchased_at?new Date(x.purchased_at).toLocaleDateString():"—"} • expires {x.expires_at?new Date(x.expires_at).toLocaleDateString():"—"}</Text></View></View>)}        <Text style={[s.sectionTitle,{marginTop:14}]}>Work</Text>        <Text style={s.muted}>Requests {proDetail.work?.requests_total||0} • Jobs {proDetail.work?.jobs_total||0} • Completed {proDetail.work?.jobs_completed||0} • Cancelled {proDetail.work?.jobs_cancelled||0}</Text>        {(proDetail.work?.recent_jobs||[]).map((x:any)=><View key={x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.title||"Work"} • {x.customer_name}</Text><Text style={s.detailValue}>{x.status} • ₹{Number(x.agreed_amount_inr||0).toLocaleString("en-IN")}</Text></View></View>)}        <Text style={[s.sectionTitle,{marginTop:14}]}>Reputation</Text>        <Text style={s.muted}>Reviews {proDetail.reputation?.reviews_total||0} • Average {proDetail.reputation?.average_score||0}/5 • Would hire again {proDetail.reputation?.would_hire_again_pct||0}%</Text>        <Text style={[s.sectionTitle,{marginTop:14}]}>Portfolio & complaints</Text>        <Text style={s.muted}>Portfolio: {proDetail.portfolio?.total||0} total • {proDetail.portfolio?.approved||0} approved • {proDetail.portfolio?.pending||0} pending</Text>        <Text style={s.muted}>Complaints: {proDetail.complaints?.total||0} total • {proDetail.complaints?.open||0} open</Text>      </>}    </View>}

   {customerDetail&&<Section title="Customer 360°"><View style={s.detailRow}><Text style={s.sectionTitle}>{customerDetail.profile?.display_name||customerDetail.profile?.full_name||"Customer"}</Text><Pressable style={s.secondary} onPress={()=>setCustomerDetail(null)}><Text>Close</Text></Pressable></View>{customerDetailLoading?<ActivityIndicator/>:<><Text style={s.muted}>Account ID: {customerDetail.userId}</Text><View style={s.grid}>{[["Trust score",String(Math.round(customerDetail.profile?.customer_trust_score||0))+"/100"],["Connections",String(customerDetail.connections?.active||0)+" active / "+String(customerDetail.connections?.total||0)+" total"],["Jobs",String(customerDetail.work?.jobs_total||0)],["Completed",String(customerDetail.work?.jobs_completed||0)],["Purchases",String(customerDetail.purchases?.total||0)],["Connection spend","₹"+Number(customerDetail.purchases?.amount_inr||0).toLocaleString("en-IN")],["Reviews",String(customerDetail.reviews?.total||0)],["Unread notifications",String(customerDetail.notifications?.unread||0)]].map(([k,v])=><View key={k} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.detailValue}>{v}</Text></View>)}</View><Text style={[s.sectionTitle,{marginTop:14}]}>Profile</Text><Text style={s.muted}>{customerDetail.profile?.city||""}{customerDetail.profile?.state?", "+customerDetail.profile.state:""} • {customerDetail.profile?.phone||"No phone"}</Text><Text style={s.muted}>{customerDetail.profile?.bio||"No profile description."}</Text><Text style={[s.sectionTitle,{marginTop:14}]}>Recent work</Text>{!(customerDetail.work?.recent_jobs||[]).length?<Text style={s.muted}>No jobs.</Text>:(customerDetail.work.recent_jobs||[]).map((x:any)=><View key={x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.title||"Work"} • {x.professional_name||"Professional"}</Text><Text style={s.detailValue}>{x.status} • {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text></View></View>)}<Text style={[s.sectionTitle,{marginTop:14}]}>Connections</Text>{!(customerDetail.connections?.recent||[]).length?<Text style={s.muted}>No connections.</Text>:(customerDetail.connections.recent||[]).map((x:any)=><View key={x.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{x.professional_name||"Professional"}</Text><Text style={s.detailValue}>{x.purchased_at?new Date(x.purchased_at).toLocaleDateString():"—"} • expires {x.expires_at?new Date(x.expires_at).toLocaleDateString():"—"}</Text></View></View>)}<Text style={[s.sectionTitle,{marginTop:14}]}>Reputation & complaints</Text><Text style={s.muted}>Average review: {customerDetail.reviews?.average||0}/5 • Would hire again: {customerDetail.reviews?.would_hire_again_pct||0}%</Text><Text style={s.muted}>Complaints: {customerDetail.complaints?.total||0} total • {customerDetail.complaints?.open||0} open</Text></>}</Section>}
   {workDetail&&<Section title="Work 360°"><View style={s.detailRow}><Text style={s.sectionTitle}>{workDetail.job?.title||"Work"}</Text><Pressable style={s.secondary} onPress={()=>setWorkDetail(null)}><Text>Close</Text></Pressable></View>{workDetailLoading?<ActivityIndicator/>:<><Text style={s.muted}>{workDetail.job?.status||"—"} • ₹{Number(workDetail.job?.agreed_amount_inr||0).toLocaleString("en-IN")} • Job ID: {workDetail.job?.id||"—"}</Text><Text style={s.muted}>Created: {workDetail.job?.created_at?new Date(workDetail.job.created_at).toLocaleString():"—"} • Updated: {workDetail.job?.updated_at?new Date(workDetail.job.updated_at).toLocaleString():"—"}</Text><Text style={s.muted}>Customer: {workDetail.customer?.name||"—"} • Professional: {workDetail.professional?.name||"—"}</Text><Text style={[s.sectionTitle,{marginTop:14}]}>Request</Text><Text style={s.muted}>{workDetail.request?.title||"No request"} • {workDetail.request?.status||"—"}</Text><Text style={s.muted}>{workDetail.request?.preferred_date||"—"} {workDetail.request?.preferred_time||""}</Text><Text style={[s.sectionTitle,{marginTop:14}]}>Service</Text><Text style={s.muted}>{workDetail.service?.category||"Category unavailable"} • {workDetail.service?.name||workDetail.job?.title||"Service"}</Text><Text style={[s.sectionTitle,{marginTop:14}]}>Job lifecycle</Text>{(workDetail.timeline||[]).map((e:any,i:number)=><View key={i} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{e.event}</Text><Text style={s.muted}>{e.at?new Date(e.at).toLocaleString():"—"}</Text></View></View>)}{!(workDetail.timeline||[]).length&&<Text style={s.muted}>No timestamped lifecycle events are available for this job.</Text>}<Text style={[s.sectionTitle,{marginTop:14}]}>Outcome & cancellation</Text>{workDetail.cancellation?<Text style={s.muted}>Cancelled {workDetail.cancellation.cancelled_at?new Date(workDetail.cancellation.cancelled_at).toLocaleString():""}{workDetail.cancellation.reason?" • "+workDetail.cancellation.reason:""}</Text>:<Text style={s.muted}>Not cancelled.</Text>}{workDetail.review?<><Text style={[s.sectionTitle,{marginTop:14}]}>Customer review</Text><Text style={s.muted}>Quality {workDetail.review.work_quality??"—"} • Punctuality {workDetail.review.punctuality??"—"} • Behaviour {workDetail.review.professional_behaviour??"—"}</Text><Text style={s.muted}>{workDetail.review.comment||"No written comment."}</Text></>:<Text style={s.muted}>Customer review pending.</Text>}<Text style={[s.sectionTitle,{marginTop:14}]}>Job notifications</Text>{(workDetail.notifications||[]).length?(workDetail.notifications||[]).map((n:any)=><View key={n.id} style={s.areaRow}><View style={{flex:1}}><Text style={s.detailKey}>{n.title}</Text><Text style={s.muted}>{n.message}</Text><Text style={s.muted}>{n.created_at?new Date(n.created_at).toLocaleString():"—"} • Push: {n.push_sent_at?"Sent":n.push_error?"Failed":"Not confirmed"} • {n.read_at?"Read":"Unread"}</Text></View></View>):<Text style={s.muted}>No linked job notifications found.</Text>}</>}</Section>}
   {tab==="dashboard"&&<>
      <View style={s.dashboardHeader}><View><Text style={s.sectionTitle}>Business overview</Text><Text style={s.muted}>Live marketplace snapshot • Existing admin records only.</Text></View><Pressable style={s.secondary} onPress={loadAll}><Text>Refresh</Text></Pressable></View>
      <View style={s.grid}>
        {dashMetric("Total users",Number(data.analytics?.users||0),"customers","All registered accounts")}
        {dashMetric("Professionals",Number(data.analytics?.professionals||data.pros.length||0),"professionals","Registered professionals")}
        {dashMetric("Verified professionals",counts.verified,"verification","Verified profiles")}
        {dashMetric("Available professionals",activePros,"professionals","Currently marked available")}
        {dashMetric("Customers",counts.customers,"customers","Customer reputation records")}
        {dashMetric("Jobs created",Number(data.analytics?.jobs||data.operations.length||0),"operations","All recorded jobs")}
        {dashMetric("Completed jobs",Number(data.analytics?.completed_jobs||0),"operations","Confirmed/completed jobs")}
        {dashMetric("Active subscriptions",Number(data.analytics?.active_subscriptions||data.subscriptions.filter((x:any)=>x.status==="active").length),"subscriptions","Current active plans")}
        {dashMetric("New users · 30 days",Number(data.analytics?.new_users_30d||0),"customers","Recent account growth")}
        {dashMetric("New professionals · 30 days",Number(data.analytics?.new_professionals_30d||0),"professionals","Recent supply growth")}
        {dashMetric("New connections · 30 days",Number(data.analytics?.new_connections_30d||0),"connections","Recent unlock activity")}
        {dashMetric("Gross collections",money(grossCollections),"payments","Successful package + subscription payments")}
      </View>
      <Section title="Revenue analytics">
        <Text style={s.muted}>KAMPRO collections only. Direct service payments between customers and professionals are excluded.</Text>
        <View style={s.grid}>
          {dashMetric("Connection package collections",money(connectionGross),"payments","Customer purchases")}
          {dashMetric("Professional subscription collections",money(subscriptionGross),"payments","Professional plans")}
          {dashMetric("Recorded refunds",money(refunds),"payments","Orders marked refunded")}
          {dashMetric("Net collections",money(netCollections),"payments","Gross collections less recorded refunds")}
        </View>
        <Text style={s.muted}>Last 30 days: {money(Number(data.analytics?.connection_revenue_30d||0)+Number(data.analytics?.subscription_revenue_30d||0))} gross collections. Current payment records do not separately represent partial refund amounts.</Text>
      </Section>
      <Section title="Professional & customer health">
        <View style={s.grid}>
          {dashMetric("Available professionals",activePros,"professionals","Marked available")}
          {dashMetric("Unavailable professionals",Math.max(0,data.pros.length-activePros),"professionals","Marked unavailable")}
          {dashMetric("Expired subscriptions",expiredSubs,"subscriptions","Active records past their period end")}
          {dashMetric("Expiring in 7 days",expiringSubs,"subscriptions","Active plans nearing expiry")}
          {dashMetric("Connections exhausted",exhaustedSubs,"subscriptions","Active plans at their connection limit")}
          {dashMetric("Repeat customers",repeatCustomers,"customers","More than one completed job")}
          {dashMetric("Customers with no completed jobs",noCompletedJobCustomers,"customers","No completed job recorded")}
        </View>
        <Text style={s.muted}>Repeat-customer and no-completed-job figures are engagement indicators based on completed jobs, not cohort retention rates. Availability is the current marketplace setting, not a last-seen activity timestamp.</Text>
      </Section>
      <Section title="Admin action centre">
        <Text style={s.muted}>Pending items requiring attention across existing admin modules.</Text>
        {dashAction("Professional verification",counts.pending,"verification","Documents waiting for review")}
        {dashAction("Portfolio approvals",counts.portfolio,"portfolio","Items awaiting moderation")}
        {dashAction("Open complaints",counts.complaints,"complaints","Open or under-review complaints")}
        {dashAction("Professional service requests",pendingServiceRequests,"serviceRequests","Requests awaiting admin review")}
        {dashAction("Failed payments",failedPayments,"payments","Connection and subscription payment orders")}
        {dashAction("Expired subscriptions",expiredSubs,"subscriptions","Subscription periods that have ended")}
        {dashAction("Subscriptions expiring soon",expiringSubs,"subscriptions","Active plans expiring within 7 days")}
      </Section>
      <Section title="Existing admin workflow"><Text style={s.muted}>All existing tabs and state-changing actions remain available. Dashboard cards open their corresponding management sections; this overview does not change marketplace records.</Text></Section>
    </>}
   {tab==="professionals"&&<Section title="Professionals">
      <View style={s.grid}>
       {[["Total",data.pros.length],["Verified",data.pros.filter((x:any)=>x.verification_status==="verified").length],["Available",data.pros.filter((x:any)=>x.is_available).length],["Subscription expired",data.subscriptions.filter((x:any)=>x.status==="active"&&x.current_period_end&&new Date(x.current_period_end).getTime()<Date.now()).length]].map(([k,v])=><View key={String(k)} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.metricValue}>{String(v)}</Text></View>)}
      </View>
      <Text style={s.muted}>Advanced filters</Text>
      <View style={s.grid}>
       <TextInput style={[s.filterInput,{flex:1,minWidth:180}]} placeholder="Filter service / skill" value={proServiceFilter} onChangeText={setProServiceFilter}/>
       <TextInput style={[s.filterInput,{flex:1,minWidth:180}]} placeholder="Filter city / state" value={proCityFilter} onChangeText={setProCityFilter}/>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
       {[["all","All subscriptions"],["active","Active"],["expiring","Expiring 7 days"],["expired","Expired"],["no_subscription","No subscription"]].map(([v,label])=><Pressable key={v} style={proSubFilter===v?s.filterActive:s.filterButton} onPress={()=>setProSubFilter(v)}><Text style={proSubFilter===v?s.filterActiveText:s.filterText}>{label}</Text></Pressable>)}
      </ScrollView>
      <Text style={s.muted}>Showing {filteredProfessionals.length} of {data.pros.length} professionals. Last active is not yet available as a reliable timestamp in the current app data.</Text>
      {!filteredProfessionals.length?<Text style={s.muted}>No professionals match the selected filters.</Text>:filteredProfessionals.map((x:any)=>{
       const sub=professionalSubscription(x.user_id);
       const subExpired=Boolean(sub?.current_period_end&&new Date(sub.current_period_end).getTime()<Date.now());
       const subExpiring=Boolean(sub?.current_period_end&&!subExpired&&new Date(sub.current_period_end).getTime()<Date.now()+7*86400000);
       return <View key={x.user_id} style={s.item}><Pressable style={{flex:1}} onPress={()=>inspectProfessional(x.user_id)}><Text style={s.rowTitle}>{x.display_name||"Professional"}</Text><Text style={s.muted}>{x.headline||"No headline"} • {x.city||"Location unavailable"}{x.state?", "+x.state:""} • Trust {Math.round(x.trust_score||0)}/100</Text><Text style={s.muted}>{x.verification_status} • {x.is_available?"Available":"Unavailable"} • {sub?.plan_name||"No subscription"}{sub?" • "+(subExpired?"Expired":subExpiring?"Expiring soon":sub.status):""}</Text>{sub?<Text style={s.muted}>Connections: {sub.connections_used||0}/{sub.connection_limit||0} • Ends {sub.current_period_end?new Date(sub.current_period_end).toLocaleDateString():"—"}</Text>:null}</Pressable><View style={s.actions}><Pressable style={s.secondary} onPress={()=>proAvailability(x.user_id,!x.is_available)}><Text>{x.is_available?"Make unavailable":"Make available"}</Text></Pressable><Pressable style={x.verification_status==="suspended"?s.primary:s.danger} onPress={()=>proStatus(x.user_id,x.verification_status==="suspended"?"active":"suspended")}><Text style={x.verification_status==="suspended"?s.primaryText:s.dangerText}>{x.verification_status==="suspended"?"Activate":"Suspend"}</Text></Pressable></View></View>;
      })}
     </Section>}
   {tab==="verification"&&<Section title="Pending verification">{!data.verification.length?<Text style={s.muted}>No pending verification requests.</Text>:data.verification.map((x:any)=><View key={x.document_id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.professional_name||"Professional"}</Text><Text style={s.muted}>{x.document_type||"Document"} • {x.city||""} {x.state||""}</Text></View><View style={s.actions}><Pressable style={s.secondary} onPress={()=>openDocument(x.document_path)}><Text>View</Text></Pressable><Pressable style={s.secondary} onPress={()=>verify(x.document_id,"approved")}><Text>Approve</Text></Pressable><Pressable style={s.danger} onPress={()=>verify(x.document_id,"rejected")}><Text style={s.dangerText}>Reject</Text></Pressable></View></View>)}</Section>}
   {tab==="customers"&&<Section title="Customers">
    {(()=>{
     const jobs=data.operations||[];
     const statsFor=(id:string)=>{const mine=jobs.filter((j:any)=>j.customer_id===id);return {total:mine.length,active:mine.filter((j:any)=>["quote_accepted","worker_accepted","on_the_way","arrived","work_started"].includes(j.status)).length,completed:mine.filter((j:any)=>["work_completed","customer_confirmed"].includes(j.status)).length,cancelled:mine.filter((j:any)=>j.status==="cancelled").length,disputed:mine.filter((j:any)=>j.status==="disputed").length};};
     const allCustomers=filtered("customers");
     const rows=allCustomers.map((x:any)=>({...x,_jobs:statsFor(x.user_id||x.id)})).filter((x:any)=>{
      const j=x._jobs;
      if(customerJobFilter==="has_jobs")return j.total>0;
      if(customerJobFilter==="no_jobs")return j.total===0;
      if(customerJobFilter==="active")return j.active>0;
      if(customerJobFilter==="completed")return j.completed>0;
      if(customerJobFilter==="cancelled")return j.cancelled>0;
      if(customerJobFilter==="disputed"&&j.disputed===0)return false;
      if(customerJobCountFilter==="0")return j.total===0;
      if(customerJobCountFilter==="1")return j.total===1;
      if(customerJobCountFilter==="2")return j.total===2;
      if(customerJobCountFilter==="3")return j.total===3;
      if(customerJobCountFilter==="4")return j.total===4;
      if(customerJobCountFilter==="5")return j.total===5;
      if(customerJobCountFilter==="6-10")return j.total>=6&&j.total<=10;
      if(customerJobCountFilter==="10+")return j.total>10;
      return true;
     });
     return <>
      <Text style={s.muted}>Filter customers by total number of jobs.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
       {[[ "all","Any number"],["0","0 jobs"],["1","1 job"],["2","2 jobs"],["3","3 jobs"],["4","4 jobs"],["5","5 jobs"],["6-10","6–10 jobs"],["10+","More than 10"]].map(([v,label])=><Pressable key={v} style={customerJobCountFilter===v?s.filterActive:s.filterButton} onPress={()=>setCustomerJobCountFilter(v)}><Text style={customerJobCountFilter===v?s.filterActiveText:s.filterText}>{label}</Text></Pressable>)}
      </ScrollView>
      <Text style={s.muted}>Additional job status filters</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
       {[["all","All customers"],["has_jobs","Has jobs"],["no_jobs","No jobs"],["active","Active jobs"],["completed","Completed jobs"],["cancelled","Cancelled jobs"],["disputed","Disputed jobs"]].map(([v,label])=><Pressable key={v} style={customerJobFilter===v?s.filterActive:s.filterButton} onPress={()=>setCustomerJobFilter(v)}><Text style={customerJobFilter===v?s.filterActiveText:s.filterText}>{label}</Text></Pressable>)}
      </ScrollView>
      <Text style={s.muted}>Showing {rows.length} of {allCustomers.length} customers • Job activity is based on the latest 500 jobs loaded in Operations.</Text>
      {!rows.length?<Text style={s.muted}>No customers match this job filter.</Text>:rows.map((x:any)=><Pressable key={x.user_id||x.id} style={s.item} onPress={()=>inspectCustomer(x.user_id||x.id)}>
       <View style={{flex:1}}>
        <Text style={s.rowTitle}>{x.display_name||"Customer"}</Text>
        <Text style={s.muted}>{(x.city||"")+" "+(x.state||"")} • Trust {Math.round(x.customer_trust_score||0)}/100</Text>
        <Text style={s.muted}>Jobs: {x._jobs.total} total • {x._jobs.active} active • {x._jobs.completed} completed • {x._jobs.cancelled} cancelled{x._jobs.disputed?" • "+x._jobs.disputed+" disputed":""}</Text>
       </View>
       <Text style={s.badge}>{x._jobs.total} jobs</Text>
      </Pressable>)}
     </>;
    })()}
   </Section>}
    {tab==="services"&&<Section title="Service catalogue">
      <View style={s.catalog}>
        <View style={s.catalogHead}>
          <View style={{flex:1}}>
            <Text style={s.rowTitle}>Manage categories</Text>
            <Text style={s.muted}>Create and manage service categories before adding services under them.</Text>
          </View>
          <Pressable style={s.primary} onPress={()=>saveServiceCategory()}><Text style={s.primaryText}>Add category</Text></Pressable>
        </View>
        {(data.configuration.categories||[]).length===0?<Text style={s.muted}>No categories found.</Text>:[...(data.configuration.categories||[])].sort((a:any,b:any)=>Number(a.sort_order||0)-Number(b.sort_order||0)||a.name.localeCompare(b.name)).map((category:any,index:number,ordered:any[])=><View key={category.id} style={s.subRow}>
          <View style={{width:26,alignItems:"center"}}><Text style={s.rowTitle}>{index+1}</Text></View>
          <View style={{flex:1}}>
            <Text style={s.rowTitle}>{category.name}</Text>
            <Text style={s.muted}>{category.status||"active"}{category.description?" • "+category.description:""}</Text>
          </View>
          <View style={s.actions}>
            <Pressable disabled={index===0} style={[s.secondary,index===0&&{opacity:0.35}]} onPress={()=>moveServiceCategory(category.id,-1)}><Text>↑</Text></Pressable>
            <Pressable disabled={index===ordered.length-1} style={[s.secondary,index===ordered.length-1&&{opacity:0.35}]} onPress={()=>moveServiceCategory(category.id,1)}><Text>↓</Text></Pressable>
            <Pressable style={s.secondary} onPress={()=>saveServiceCategory(category)}><Text>Edit</Text></Pressable>\n            <Pressable style={s.danger} onPress={()=>deleteServiceCategory(category)}><Text style={s.dangerText}>Delete</Text></Pressable>
          </View>
        </View>)}
      </View>
      <Pressable style={s.primary} onPress={()=>editCatalogueService()}><Text style={s.primaryText}>Add service</Text></Pressable>
      {!data.services.length?<Text style={s.muted}>No services found.</Text>:Object.values(data.services.reduce((m:any,x:any)=>{(m[x.service_id]??=[]).push(x);return m},{})).map((rows:any)=>
        <View key={rows[0].service_id} style={s.catalog}>
          <View style={s.catalogHead}>
            <View style={{flex:1}}>
              <Text style={s.rowTitle}>{rows[0].service_name}</Text>
              <Text style={s.muted}>{rows[0].service_status} • {rows.reduce((n:any,x:any)=>n+Number(x.professional_count||0),0)} professional assignments</Text>
              {(()=>{const homeSetting=(data.homeServiceSettings||[]).find((q:any)=>q.service_id===rows[0].service_id);return <Text style={s.muted}>Home page: {homeSetting?.show_on_home?"Shown":"Hidden"} • Order {homeSetting?.home_display_order??100}</Text>})()}
            </View>
            <View style={s.actions}>
              <Pressable style={s.secondary} onPress={()=>editCatalogueService(rows[0])}><Text>Edit</Text></Pressable>
              {(()=>{const homeSetting=(data.homeServiceSettings||[]).find((q:any)=>q.service_id===rows[0].service_id);return <><Pressable style={s.secondary} onPress={()=>setHomeService(rows[0].service_id,!homeSetting?.show_on_home,Number(homeSetting?.home_display_order??100))}><Text>{homeSetting?.show_on_home?"Hide from Home":"Show on Home"}</Text></Pressable><Pressable style={s.secondary} onPress={()=>{const raw=window.prompt("Home page display order (smaller numbers appear first)",String(homeSetting?.home_display_order??100));if(raw===null)return;const order=Number(raw);if(!Number.isInteger(order)||order<1){setMessage("Enter a whole number of 1 or higher.");return;}void setHomeService(rows[0].service_id,Boolean(homeSetting?.show_on_home),order)}}><Text>Set Home Order</Text></Pressable></>})()}
              <Pressable style={s.danger} onPress={()=>deleteCatalogueService(rows[0])}><Text style={s.dangerText}>Delete</Text></Pressable>
              <Pressable style={rows[0].service_status==="active"?s.danger:s.primary} onPress={()=>setServiceStatus(rows[0].service_id,rows[0].service_status!=="active")}><Text style={rows[0].service_status==="active"?s.dangerText:s.primaryText}>{rows[0].service_status==="active"?"Deactivate":"Activate"}</Text></Pressable>
            </View>
            <Pressable style={s.secondary} onPress={()=>editCatalogueSubService(null,rows[0].service_id)}><Text>Add sub-service</Text></Pressable>
          </View>
          {rows.filter((x:any)=>x.sub_service_id).map((x:any)=>
            <View key={x.sub_service_id} style={s.subRow}>
              <View style={{flex:1}}>
                <Text style={{fontWeight:"700"}}>{x.sub_service_name}</Text>
                <Text style={s.muted}>{x.sub_service_status} • {x.professional_count||0} professionals</Text>
              </View>
              <View style={s.actions}>
                <Pressable style={s.secondary} onPress={()=>editCatalogueSubService(x,x.service_id)}><Text>Edit</Text></Pressable>
                <Pressable style={s.danger} onPress={()=>deleteCatalogueSubService(x)}><Text style={s.dangerText}>Delete</Text></Pressable>
                <Pressable style={x.sub_service_status==="active"?s.danger:s.primary} onPress={()=>setSubServiceStatus(x.sub_service_id,x.sub_service_status!=="active")}><Text style={x.sub_service_status==="active"?s.dangerText:s.primaryText}>{x.sub_service_status==="active"?"Deactivate":"Activate"}</Text></Pressable>
              </View>
            </View>
          )}
        </View>
      )}
    </Section>}
   {tab==="connections"&&<Section title="Connections"><Text style={s.muted}>Customer-to-professional access history. Connections are read-only here; purchasing and access rules remain protected by the marketplace RPCs.</Text>{!filtered("connections").length?<Text style={s.muted}>No connections found.</Text>:filtered("connections").map((x:any)=><View key={x.connection_id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.customer_name||"Customer"} → {x.professional_name||"Professional"}</Text><Text style={s.muted}>Purchased {x.purchased_at?new Date(x.purchased_at).toLocaleString():"—"} • Expires {x.expires_at?new Date(x.expires_at).toLocaleString():"—"}</Text><Text style={s.muted}>Last accessed {x.last_accessed_at?new Date(x.last_accessed_at).toLocaleString():"Never"}</Text></View><Text style={s.badge}>{x.is_active?"Active":"Expired"}</Text></View>)}</Section>}
   {tab==="serviceRequests"&&<Section title="Professional service requests">
    <Text style={s.muted}>Review each request and choose an existing active category, create a new category, or reject it with a reason. Approval automatically adds the service to the professional’s profile.</Text>
    {!data.serviceRequests.filter((x:any)=>x.status==="pending").length&&<Text style={s.muted}>No pending service requests.</Text>}
    {data.serviceRequests.filter((x:any)=>x.status==="pending").map((x:any)=>{
     const d=serviceRequestDraft?.requestId===x.id?serviceRequestDraft:null;
     const categoryServices=(data.serviceCatalogue||[]).filter((v:any)=>v.category_id===d?.categoryId);
     const matching=categoryServices.filter((v:any)=>String(v.name||"").trim().toLowerCase()===String(x.service_name||"").trim().toLowerCase());
     return <View key={x.id} style={{borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:16,gap:9}}>
      <Text style={s.rowTitle}>{x.service_name}{x.sub_service_name?" · "+x.sub_service_name:""}</Text>
      <Text style={s.muted}>Requested category: {x.category_name}</Text>
      {x.description?<Text style={s.muted}>{x.description}</Text>:null}
      <Text style={s.muted}>Professional ID: {x.professional_id}</Text>
      <Text style={s.muted}>Submitted: {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text>
      {!d?<View style={s.actions}>
       <Pressable style={s.primary} onPress={()=>setServiceRequestDraft({requestId:x.id,mode:"attach_existing_category",categoryId:"",existingServiceId:"",newCategoryName:"",rejectionReason:""})}><Text style={s.primaryText}>Attach to Existing Category</Text></Pressable>
       <Pressable style={s.secondary} onPress={()=>setServiceRequestDraft({requestId:x.id,mode:"create_new_category",categoryId:"",existingServiceId:"",newCategoryName:x.category_name||"",rejectionReason:""})}><Text>Create New Category</Text></Pressable>
       <Pressable style={s.danger} onPress={()=>setServiceRequestDraft({requestId:x.id,mode:"reject",categoryId:"",existingServiceId:"",newCategoryName:"",rejectionReason:""})}><Text style={s.dangerText}>Reject</Text></Pressable>
      </View>:<>
       <View style={s.actions}>
        {["attach_existing_category","create_new_category","reject"].map((mode:string)=><Pressable key={mode} style={d.mode===mode?s.tabActive:s.tab} onPress={()=>setServiceRequestDraft({...d,mode,categoryId:mode==="attach_existing_category"?d.categoryId:"",existingServiceId:""})}><Text style={d.mode===mode?s.tabTextActive:s.tabText}>{mode==="attach_existing_category"?"Existing category":mode==="create_new_category"?"New category":"Reject"}</Text></Pressable>)}
       </View>
       {d.mode==="attach_existing_category"?<>
        <Text style={s.muted}>Select an existing active category</Text>
        <Pressable style={s.filterInput} onPress={()=>setServiceRequestDraft({...d,categoryOpen:!d.categoryOpen})}><Text style={s.filterText}>{(data.serviceCategories||[]).find((c:any)=>c.id===d.categoryId)?.name||"Choose category ▾"}</Text></Pressable>
        {d.categoryOpen?<View style={{borderWidth:1,borderColor:"#d9dfdc",borderRadius:10,padding:8,gap:6,maxHeight:220}}>
         {(data.serviceCategories||[]).map((c:any)=><Pressable key={c.id} style={{padding:9,borderRadius:8,backgroundColor:d.categoryId===c.id?"#FFF0EA":"#fff"}} onPress={()=>setServiceRequestDraft({...d,categoryId:c.id,existingServiceId:"",categoryOpen:false})}><Text style={s.filterText}>{c.name}</Text></Pressable>)}
        </View>:null}
        {d.categoryId?<><Text style={s.muted}>Matching service in this category (optional)</Text>
         <Pressable style={s.filterInput} onPress={()=>setServiceRequestDraft({...d,serviceOpen:!d.serviceOpen})}><Text style={s.filterText}>{d.existingServiceId?("Use existing: "+(matching.find((v:any)=>v.id===d.existingServiceId)?.name||"Service")):"Create requested service if it does not already exist ▾"}</Text></Pressable>
         {d.serviceOpen?<View style={{borderWidth:1,borderColor:"#d9dfdc",borderRadius:10,padding:8,gap:6}}>
          <Pressable style={{padding:9,borderRadius:8,backgroundColor:!d.existingServiceId?"#FFF0EA":"#fff"}} onPress={()=>setServiceRequestDraft({...d,existingServiceId:"",serviceOpen:false})}><Text style={s.filterText}>Create “{x.service_name}” if not already present</Text></Pressable>
          {categoryServices.map((v:any)=><Pressable key={v.id} style={{padding:9,borderRadius:8,backgroundColor:d.existingServiceId===v.id?"#FFF0EA":"#fff"}} onPress={()=>setServiceRequestDraft({...d,existingServiceId:v.id,serviceOpen:false})}><Text style={s.filterText}>Use existing: {v.name}</Text></Pressable>)}
         </View>:null}
         {categoryServices.length===0?<Text style={s.muted}>No active services exist in this category. Approval will create the requested service and check duplicates again on the server.</Text>:null}
         {matching.length>0?<Text style={s.muted}>A service with the same name already exists. Select it above to avoid creating a duplicate.</Text>:null}
        </>:null}
       </>:null}
       {d.mode==="create_new_category"?<>
        <Text style={s.muted}>New category name</Text>
        <TextInput value={d.newCategoryName} onChangeText={(v:string)=>setServiceRequestDraft({...d,newCategoryName:v})} placeholder="Enter new category name" style={s.input}/>
        <Text style={s.muted}>A duplicate category name will be blocked. Choose the existing category instead.</Text>
       </>:null}
       {d.mode==="reject"?<>
        <Text style={s.muted}>Rejection reason (required)</Text>
        <TextInput value={d.rejectionReason} onChangeText={(v:string)=>setServiceRequestDraft({...d,rejectionReason:v})} placeholder="Explain why this service request is rejected" multiline style={[s.input,{minHeight:76,textAlignVertical:"top"}]}/>
       </>:null}
       <View style={s.actions}>
        <Pressable style={s.primary} onPress={decideProfessionalServiceRequest}><Text style={s.primaryText}>{d.mode==="reject"?"Confirm Rejection":"Approve & Assign Service"}</Text></Pressable>
        <Pressable style={s.secondary} onPress={()=>setServiceRequestDraft(null)}><Text>Cancel</Text></Pressable>
       </View>
      </>}
     </View>;
    })}
    <Text style={s.sectionTitle}>Recently reviewed</Text>
    {data.serviceRequests.filter((x:any)=>x.status!=="pending").slice(0,20).map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.service_name}{x.sub_service_name?" · "+x.sub_service_name:""}</Text><Text style={s.muted}>{x.category_name} · {x.status}{x.admin_note?" · "+x.admin_note:""}</Text><Text style={s.muted}>Professional: {x.professional_id}</Text></View><Text style={s.badge}>{x.status}</Text></View>)}
   </Section>}
   {tab==="offers"&&<Section title="Offers & Coupons">
    <Text style={s.muted}>Create and schedule offers. New coupons are stored dynamically; checkout redemption must be enabled separately before discounts affect payment totals.</Text>
    <Pressable style={s.primary} onPress={()=>editOffer()}><Text style={s.primaryText}>Add offer / coupon</Text></Pressable>
    <Pressable style={s.secondary} onPress={loadOffers}><Text>Refresh offers</Text></Pressable>
    {!data.offers.length?<Text style={s.muted}>No offers created yet.</Text>:data.offers.map((x:any)=><View key={x.id} style={s.item}>
      <View style={{flex:1}}>
       <Text style={s.rowTitle}>{x.title} • {x.code}</Text>
       <Text style={s.muted}>{x.discount_type==="percentage"?String(x.discount_value)+"%":"₹"+Number(x.discount_value).toLocaleString("en-IN")} off • {x.applies_to.replaceAll("_"," ")} • {x.status}</Text>
       <Text style={s.muted}>Min ₹{Number(x.min_purchase_inr||0).toLocaleString("en-IN")} • {x.starts_at?new Date(x.starts_at).toLocaleString():"No start date"} – {x.ends_at?new Date(x.ends_at).toLocaleString():"No end date"}</Text>
      </View>
      <View style={s.actions}>
       <Pressable style={s.secondary} onPress={()=>editOffer(x)}><Text>Edit</Text></Pressable>
       <Pressable style={x.status==="active"?s.danger:s.primary} onPress={()=>toggleOffer(x)}><Text style={x.status==="active"?s.dangerText:s.primaryText}>{x.status==="active"?"Disable":"Activate"}</Text></Pressable>
       <Pressable style={s.danger} onPress={()=>deleteOffer(x)}><Text style={s.dangerText}>Delete</Text></Pressable>
      </View>
    </View>)}
   </Section>}
   {tab==="subscriptions"&&<Section title="Professional Subscriptions">
    <Text style={s.muted}>Professional subscriptions are a KAMPRO revenue stream. Service payments between customers and professionals remain outside KAMPRO.</Text>
    <Pressable style={s.primary} onPress={async()=>{
      setMessage("");
      const term=(window.prompt("Search professional by name or Professional ID")||"").trim().toLowerCase();
      if(!term)return;
      const matches=(data.pros||[]).filter((p:any)=>String(p.display_name||"").toLowerCase().includes(term)||String(p.user_id||"").toLowerCase()===term);
      if(!matches.length){setMessage("No professional found. Refresh the Admin Console and try again.");return;}
      let pro=matches[0];
      if(matches.length>1){
        const pick=Number(window.prompt("Choose professional number:\\n"+matches.map((p:any,i)=>String(i+1)+". "+(p.display_name||"Professional")+" • "+p.user_id).join("\\n"),"1")||"0");
        if(!Number.isInteger(pick)||pick<1||pick>matches.length){setMessage("No valid professional selected.");return;}
        pro=matches[pick-1];
      }
      const activePlans=(data.configuration.subscriptionPlans||[]).filter((p:any)=>p.status==="active");
      if(!activePlans.length){setMessage("No active subscription plans are configured.");return;}
      const choice=Number(window.prompt("Choose an existing active plan:\\n"+activePlans.map((p:any,i)=>String(i+1)+". "+p.name+" • ₹"+Number(p.price_inr||0)+" • "+p.connection_limit+" connections • "+p.billing_interval).join("\\n"),"1")||"0");
      if(!Number.isInteger(choice)||choice<1||choice>activePlans.length){setMessage("No valid plan selected.");return;}
      const plan=activePlans[choice-1];
      const paymentMode=(window.prompt("Payment mode: cash, upi, bank_transfer"+(Number(plan.price_inr||0)===0?", or free":"") ,"upi")||"").trim().toLowerCase();
      const allowed=Number(plan.price_inr||0)===0?["free","cash","upi","bank_transfer"]:["cash","upi","bank_transfer"];
      if(!allowed.includes(paymentMode)){setMessage("Choose a valid payment mode. Paid plans cannot be activated as Free.");return;}
      const paymentReference=(window.prompt("Payment reference / transaction ID (optional)")||"").trim();
      if(Number(plan.price_inr||0)>0&&!window.confirm("Confirm ₹"+Number(plan.price_inr).toLocaleString("en-IN")+" received for "+plan.name+" via "+paymentMode.toUpperCase()+"?"))return;
      if(!window.confirm("Activate "+plan.name+" for "+(pro.display_name||"this professional")+"?"))return;
      setMessage("Activating subscription…");
      const{data:subscriptionId,error}=await supabase.rpc("admin_activate_professional_subscription",{p_professional_id:pro.user_id,p_plan_id:plan.plan_id,p_payment_mode:paymentMode,p_payment_reference:paymentReference||null});
      if(error){setMessage("Subscription activation failed: "+error.message);return;}
      setMessage("Subscription activated successfully. Subscription ID: "+subscriptionId);
      await loadAll();
    }}>
     <Text style={s.primaryText}>Activate New Subscription</Text>
    </Pressable>
    <Pressable style={s.primary} onPress={()=>{const code=window.prompt("Plan code");if(!code)return;const name=window.prompt("Plan name");if(!name)return;const price=Number(window.prompt("Price in INR","0")||0);const limit=Number(window.prompt("New job connections for this plan","1")||0);const interval=(window.prompt("Duration: monthly, two_months, quarterly or annual","two_months")||"two_months").toLowerCase();if(!Number.isInteger(limit)||limit<0){setMessage("Enter a valid connection allowance.");return;}act("admin_save_subscription_plan",{p_action:"create",p_code:code,p_name:name,p_price_inr:price,p_connection_limit:limit,p_billing_interval:interval,p_active:true,p_sort_order:0},"Subscription plan created.");}}>
     <Text style={s.primaryText}>Add subscription plan</Text>
    </Pressable>
    <Text style={[s.sectionTitle,{marginTop:16}]}>Plans</Text>
    {(data.configuration.subscriptionPlans||[]).map((p:any)=><View key={p.plan_id} style={s.item}>
     <View style={{flex:1}}>
      <Text style={s.rowTitle}>{p.name} • ₹{Number(p.price_inr||0).toLocaleString("en-IN")} / {p.billing_interval==="two_months"?"2 months":p.billing_interval}</Text>
      <Text style={s.muted}>{p.connection_limit} new job connections • {p.code} • {p.subscriber_count||0} active subscribers • {p.status}</Text>
     </View>
     <View style={s.actions}><Pressable style={s.secondary} onPress={()=>setSelectedSubscriptionPlanId(selectedSubscriptionPlanId===p.plan_id?null:p.plan_id)}><Text>{selectedSubscriptionPlanId===p.plan_id?"Hide subscribers":"View subscribers"}</Text></Pressable><Pressable style={s.danger} onPress={()=>{if(Number(p.subscriber_count||0)>0){setMessage("This plan has subscribers. Disable it instead; deleting is blocked while subscribers exist.");return;}if(!window.confirm("Permanently delete subscription plan '"+p.name+"'? This cannot be undone."))return;act("admin_save_subscription_plan",{p_action:"delete",p_plan_id:p.plan_id},"Subscription plan deleted.",loadAll,"subscription_plan",p.plan_id);}}><Text style={s.dangerText}>Delete</Text></Pressable><Pressable style={s.secondary} onPress={()=>{const name=window.prompt("Plan name",p.name)||p.name;const price=Number(window.prompt("Price in INR",String(p.price_inr))||p.price_inr);const limit=Number(window.prompt("New job connections",String(p.connection_limit||0))||p.connection_limit||0);const interval=(window.prompt("Duration: monthly, two_months, quarterly or annual",p.billing_interval)||p.billing_interval).toLowerCase();if(!Number.isInteger(limit)||limit<0){setMessage("Enter a valid connection allowance.");return;}act("admin_save_subscription_plan",{p_action:"update",p_plan_id:p.plan_id,p_code:p.code,p_name:name,p_description:p.description||null,p_price_inr:price,p_connection_limit:limit,p_billing_interval:interval,p_active:p.status==="active",p_sort_order:p.sort_order},"Subscription plan updated.");}}><Text>Edit</Text></Pressable><Pressable style={p.status==="active"?s.danger:s.primary} onPress={()=>act("admin_save_subscription_plan",{p_action:"update",p_plan_id:p.plan_id,p_code:p.code,p_name:p.name,p_description:p.description,p_price_inr:p.price_inr,p_connection_limit:p.connection_limit,p_billing_interval:p.billing_interval,p_active:p.status!=="active",p_sort_order:p.sort_order},"Subscription plan updated.")}>
      <Text style={p.status==="active"?s.dangerText:s.primaryText}>{p.status==="active"?"Disable":"Enable"}</Text></Pressable></View>
    </View>)}
    {!(data.configuration.subscriptionPlans||[]).length&&<Text style={s.muted}>No subscription plans configured.</Text>}
    <View style={s.detailRow}><Text style={[s.sectionTitle,{marginTop:16}]}>Subscribers{selectedSubscriptionPlanId?" — "+(data.configuration.subscriptionPlans||[]).find((p:any)=>p.plan_id===selectedSubscriptionPlanId)?.name:""}</Text>{selectedSubscriptionPlanId&&<Pressable style={s.secondary} onPress={()=>setSelectedSubscriptionPlanId(null)}><Text>Clear plan filter</Text></Pressable>}</View>
    {data.subscriptions.filter((x:any)=>!selectedSubscriptionPlanId||x.plan_id===selectedSubscriptionPlanId).map((x:any)=><View key={x.subscription_id} style={s.item}>
     <View style={{flex:1}}>
      <Text style={s.rowTitle}>{x.professional_name} • {x.plan_name}</Text>
      <Text style={s.muted}>₹{Number(x.price_inr||0).toLocaleString("en-IN")} / {x.billing_interval==="two_months"?"2 months":x.billing_interval} • Used {x.connections_used||0}/{x.connection_limit||0} • {x.status} • {x.current_period_end?new Date(x.current_period_end).toLocaleDateString():"No end date"}</Text>
     </View>
     <View style={s.actions}>
      {x.status!=="active"&&<Pressable style={s.primary} onPress={()=>act("admin_set_professional_subscription_status",{p_subscription_id:x.subscription_id,p_status:"active"},"Subscription activated.")}><Text style={s.primaryText}>Activate</Text></Pressable>}
      {x.status==="active"&&<Pressable style={s.danger} onPress={()=>act("admin_set_professional_subscription_status",{p_subscription_id:x.subscription_id,p_status:"cancelled"},"Subscription cancelled.")}><Text style={s.dangerText}>Cancel</Text></Pressable>}
      <Pressable style={s.secondary} onPress={()=>{const days=Number(window.prompt("Extend subscription by days","30")||0);if(days>0)act("admin_extend_professional_subscription",{p_subscription_id:x.subscription_id,p_days:days},"Subscription extended.");}}><Text>Extend</Text></Pressable>
     </View>
    </View>)}
    {!data.subscriptions.filter((x:any)=>!selectedSubscriptionPlanId||x.plan_id===selectedSubscriptionPlanId).length&&<Text style={s.muted}>{selectedSubscriptionPlanId?"No subscribers found for this plan.":"No professional subscriptions yet."}</Text>}
   </Section>}
   
   {tab==="operations"&&<Section title="Job Operations">
 <Text style={s.muted}>Monitor accepted jobs, completion, cancellations, customer reviews and communication records. KAMPRO does not manage quotations or service payments. Live tracking and an Admin Action Centre are excluded.</Text>
 <Text style={s.muted}>Filter by job status</Text>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
  {[[ "all","All"],["requested","Requested"],["worker_accepted","Accepted"],["on_the_way","On the way"],["arrived","Arrived"],["work_started","In progress"],["work_completed","Completed"],["customer_confirmed","Customer confirmed"],["cancelled","Cancelled"]].map(([v,label])=><Pressable key={v} style={opsStatusFilter===v?s.filterActive:s.filterButton} onPress={()=>setOpsStatusFilter(v)}><Text style={opsStatusFilter===v?s.filterActiveText:s.filterText}>{label}</Text></Pressable>)}
 </ScrollView>
 <Text style={s.muted}>Date range</Text>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
  {[["all","All dates"],["today","Today"],["7","Last 7 days"],["30","Last 30 days"],["90","Last 90 days"]].map(([v,label])=><Pressable key={v} style={opsDateFilter===v?s.filterActive:s.filterButton} onPress={()=>setOpsDateFilter(v)}><Text style={opsDateFilter===v?s.filterActiveText:s.filterText}>{label}</Text></Pressable>)}
 </ScrollView>
 <View style={s.grid}>
  <TextInput style={[s.filterInput,{flex:1,minWidth:170}]} placeholder="Filter service / category" value={opsServiceFilter} onChangeText={setOpsServiceFilter}/>
  <TextInput style={[s.filterInput,{flex:1,minWidth:170}]} placeholder="Filter customer name" value={opsCustomerFilter} onChangeText={setOpsCustomerFilter}/>
  <TextInput style={[s.filterInput,{flex:1,minWidth:170}]} placeholder="Filter professional name" value={opsProfessionalFilter} onChangeText={setOpsProfessionalFilter}/>
 </View>
 <View style={s.grid}>{[["Active",String(data.operations.filter((x:any)=>["worker_accepted","on_the_way","arrived","work_started"].includes(x.status)).length)],["On the way",String(data.operations.filter((x:any)=>x.status==="on_the_way").length)],["Completed",String(data.operations.filter((x:any)=>["work_completed","customer_confirmed"].includes(x.status)).length)],["Cancelled",String(data.operations.filter((x:any)=>x.status==="cancelled").length)]].map(([k,v])=><View key={k} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.detailValue}>{v}</Text></View>)}</View>
 {data.operations.filter((x:any)=>{const now=Date.now(),cutoff=opsDateFilter==="today"?new Date(new Date().setHours(0,0,0,0)).getTime():opsDateFilter==="all"?0:now-Number(opsDateFilter)*86400000;return (opsStatusFilter==="all"||x.status===opsStatusFilter)&&(!cutoff||new Date(x.created_at).getTime()>=cutoff)&&(!opsServiceFilter||String(x.service_name||x.category_name||x.title||"").toLowerCase().includes(opsServiceFilter.toLowerCase()))&&(!opsCustomerFilter||String(x.customer_name||"").toLowerCase().includes(opsCustomerFilter.toLowerCase()))&&(!opsProfessionalFilter||String(x.professional_name||"").toLowerCase().includes(opsProfessionalFilter.toLowerCase()));}).length===0?<Text style={s.muted}>No jobs match the selected filters.</Text>:data.operations.filter((x:any)=>{const now=Date.now(),cutoff=opsDateFilter==="today"?new Date(new Date().setHours(0,0,0,0)).getTime():opsDateFilter==="all"?0:now-Number(opsDateFilter)*86400000;return (opsStatusFilter==="all"||x.status===opsStatusFilter)&&(!cutoff||new Date(x.created_at).getTime()>=cutoff)&&(!opsServiceFilter||String(x.service_name||x.category_name||x.title||"").toLowerCase().includes(opsServiceFilter.toLowerCase()))&&(!opsCustomerFilter||String(x.customer_name||"").toLowerCase().includes(opsCustomerFilter.toLowerCase()))&&(!opsProfessionalFilter||String(x.professional_name||"").toLowerCase().includes(opsProfessionalFilter.toLowerCase()));}).map((x:any)=><View key={x.job_id} style={s.item}>
  <View style={{flex:1}}>
   <Text style={s.rowTitle}>{x.title||"Job"}</Text>
   <Text style={s.muted}>Customer: {x.customer_name||x.customer_id} • Professional: {x.professional_name||x.professional_id}</Text><Text style={s.muted}>{x.category_name||"Service"}{x.service_name?" • "+x.service_name:""}{x.customer_city?", Customer: "+x.customer_city:""}{x.professional_city?", Professional: "+x.professional_city:""}</Text>
   <Text style={s.muted}>Status: {x.status} • Request: {x.request_status||"—"}</Text>
   <Text style={s.muted}>Created {x.created_at?new Date(x.created_at).toLocaleString():"—"} • Updated {x.updated_at?new Date(x.updated_at).toLocaleString():"—"}</Text>
   {x.location_text?<Text style={s.muted}>Service location: {x.location_text}</Text>:null}
   <Text style={s.muted}>Customer review: {x.has_customer_review?"Received":"Pending"}</Text>
  </View>
  <View style={s.actions}>
   <Pressable style={s.secondary} onPress={()=>inspectWork(x.job_id)}><Text>Details</Text></Pressable>
   {["worker_accepted","on_the_way","arrived"].includes(x.status)&&<Pressable style={s.danger} onPress={()=>{const reason=window.prompt("Admin cancellation reason","Operational intervention")||"";if(window.confirm("Cancel this job?"))act("admin_cancel_job",{p_job_id:x.job_id,p_reason:reason},"Job cancelled by admin.",loadAll,"job",x.job_id)}}><Text style={s.dangerText}>Cancel</Text></Pressable>}
  </View>
 </View>)}
 </Section>}
 {tab==="payments"&&(()=>{
  const allRows=[
   ...data.payments.map((x:any)=>({...x,_type:"package",_person:x.customer_name||"Customer",_item:String(x.package_code||"Package")})),
   ...data.subscriptionPayments.map((x:any)=>({...x,id:x.order_id,_type:"subscription",_person:x.professional_name||"Professional",_item:String(x.plan_name||"Plan")}))
  ];
  const paid=allRows.filter((x:any)=>x.status==="paid"),pending=allRows.filter((x:any)=>["pending","created"].includes(String(x.status||"").toLowerCase())),failed=allRows.filter((x:any)=>x.status==="failed"),refunded=allRows.filter((x:any)=>x.status==="refunded");
  const packageGross=paid.filter((x:any)=>x._type==="package").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const subscriptionGross=paid.filter((x:any)=>x._type==="subscription").reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const refundTotal=refunded.reduce((n:number,x:any)=>n+Number(x.amount_inr||0),0);
  const totalGross=packageGross+subscriptionGross,net=totalGross-refundTotal;
  const cutoff=paymentDateFilter==="today"?new Date(new Date().setHours(0,0,0,0)).getTime():paymentDateFilter==="all"?0:Date.now()-Number(paymentDateFilter)*86400000;
  const rows=allRows.filter((x:any)=>{
   const typeOk=paymentTypeFilter==="all"||x._type===paymentTypeFilter;
   const statusOk=paymentStatusFilter==="all"||x.status===paymentStatusFilter||(paymentStatusFilter==="pending"&&x.status==="created");
   const dateOk=!cutoff||new Date(x.created_at||0).getTime()>=cutoff;
   const personOk=!paymentPersonFilter||String(x._person+" "+(x.customer_id||x.professional_id||"")).toLowerCase().includes(paymentPersonFilter.toLowerCase());
   const packageOk=paymentPackageFilter==="all"||(x._type==="package"&&x.package_code===paymentPackageFilter);
   const planOk=paymentPlanFilter==="all"||(x._type==="subscription"&&String(x.plan_name||"").toLowerCase()===paymentPlanFilter.toLowerCase());
   const searchOk=!search||JSON.stringify(x).toLowerCase().includes(search.toLowerCase());
   return typeOk&&statusOk&&dateOk&&personOk&&packageOk&&planOk&&searchOk;
  }).sort((a:any,b:any)=>new Date(b.created_at||0).getTime()-new Date(a.created_at||0).getTime());
  const periodDays=paymentDateFilter==="all"?365:Number(paymentDateFilter==="today"?1:paymentDateFilter);
  const chartStart=paymentDateFilter==="all"?Date.now()-365*86400000:cutoff;
  const chartRows=paid.filter((x:any)=>new Date(x.created_at||0).getTime()>=chartStart);
  const grouped:any={};
  chartRows.forEach((x:any)=>{const d=new Date(x.paid_at||x.created_at||0);const key=periodDays<=7?d.toLocaleDateString("en-IN",{weekday:"short"}):periodDays<=30?d.toLocaleDateString("en-IN",{day:"2-digit",month:"short"}):d.toLocaleDateString("en-IN",{month:"short",year:"2-digit"});if(!grouped[key])grouped[key]={package:0,subscription:0};grouped[key][x._type]+=Number(x.amount_inr||0);});
  const chart=Object.entries(grouped).slice(-12) as [string,any][];
  const maxChart=Math.max(1,...chart.map(([,v])=>v.package+v.subscription));
  const packageOptions=data.configuration.packages||[],planOptions=[...new Set(data.subscriptionPayments.map((x:any)=>String(x.plan_name||"")).filter(Boolean))];
  const pill=(label:string,value:string,selected:string,setter:(v:string)=>void)=><Pressable key={value} style={selected===value?s.filterActive:s.filterButton} onPress={()=>setter(value)}><Text style={selected===value?s.filterActiveText:s.filterText}>{label}</Text></Pressable>;
  return <Section title="KAMPRO Financial Overview">
   <Text style={s.muted}>Customer connection-package payments and professional subscription payments are KAMPRO revenue. Service payments between customers and professionals are outside KAMPRO.</Text>
   <View style={s.grid}>
    {[[ "Total KAMPRO revenue",money(totalGross)],["Package collections",money(packageGross)],["Subscription collections",money(subscriptionGross)],["Successful payments",String(paid.length)],["Pending payments",String(pending.length)],["Failed payments",String(failed.length)],["Refunds",money(refundTotal)],["Net collections",money(net)]].map(([k,v])=><View key={k} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.detailValue}>{v}</Text></View>)}
   </View>
   <Text style={s.muted}>Gateway charges: not available in the current payment-order records. Add provider settlement/fee data before calculating net revenue after gateway costs.</Text>
   <View style={s.detailRow}><Text style={[s.sectionTitle,{marginTop:14}]}>Revenue trend</Text><Text style={s.muted}>Based on successful payment records</Text></View>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterTabs}>
    {pill("7 days","7",paymentDateFilter,setPaymentDateFilter)}{pill("30 days","30",paymentDateFilter,setPaymentDateFilter)}{pill("90 days","90",paymentDateFilter,setPaymentDateFilter)}{pill("Year","365",paymentDateFilter,setPaymentDateFilter)}
   </ScrollView>
   {chart.length?chart.map(([label,v])=><View key={label} style={s.item}><Text style={s.muted}>{label} • Packages {money(v.package)} • Subscriptions {money(v.subscription)}</Text><View style={{height:10,backgroundColor:"#e8edf3",borderRadius:8,overflow:"hidden",flexDirection:"row",marginTop:5}}><View style={{width:(v.package/maxChart*100)+"%",backgroundColor:"#f4511e"}}/><View style={{width:(v.subscription/maxChart*100)+"%",backgroundColor:"#243b70"}}/></View></View>):<Text style={s.muted}>No successful payments in this period.</Text>}
   <View style={s.detailRow}><Text style={[s.sectionTitle,{marginTop:14}]}>Payment filters</Text><Pressable style={s.secondary} onPress={()=>{setPaymentTypeFilter("all");setPaymentStatusFilter("all");setPaymentDateFilter("30");setPaymentPersonFilter("");setPaymentPackageFilter("all");setPaymentPlanFilter("all");setSearch("");}}><Text>Clear filters</Text></Pressable></View>
   <Text style={s.muted}>Payment type</Text><ScrollView horizontal contentContainerStyle={s.filterTabs}>{pill("All","all",paymentTypeFilter,setPaymentTypeFilter)}{pill("Packages","package",paymentTypeFilter,setPaymentTypeFilter)}{pill("Subscriptions","subscription",paymentTypeFilter,setPaymentTypeFilter)}</ScrollView>
   <Text style={s.muted}>Payment status</Text><ScrollView horizontal contentContainerStyle={s.filterTabs}>{pill("All","all",paymentStatusFilter,setPaymentStatusFilter)}{pill("Paid","paid",paymentStatusFilter,setPaymentStatusFilter)}{pill("Pending","pending",paymentStatusFilter,setPaymentStatusFilter)}{pill("Failed","failed",paymentStatusFilter,setPaymentStatusFilter)}{pill("Refunded","refunded",paymentStatusFilter,setPaymentStatusFilter)}</ScrollView>
   <Text style={s.muted}>Date range</Text><ScrollView horizontal contentContainerStyle={s.filterTabs}>{pill("Today","today",paymentDateFilter,setPaymentDateFilter)}{pill("7 days","7",paymentDateFilter,setPaymentDateFilter)}{pill("30 days","30",paymentDateFilter,setPaymentDateFilter)}{pill("90 days","90",paymentDateFilter,setPaymentDateFilter)}{pill("Year","365",paymentDateFilter,setPaymentDateFilter)}{pill("All dates","all",paymentDateFilter,setPaymentDateFilter)}</ScrollView>
   <TextInput style={s.filterInput} placeholder="Search customer / professional name or account ID" value={paymentPersonFilter} onChangeText={setPaymentPersonFilter}/>
   <Text style={s.muted}>Connection package</Text><ScrollView horizontal contentContainerStyle={s.filterTabs}>{pill("All packages","all",paymentPackageFilter,setPaymentPackageFilter)}{packageOptions.map((x:any)=>pill(x.name||x.code,String(x.code),paymentPackageFilter,setPaymentPackageFilter))}</ScrollView>
   <Text style={s.muted}>Subscription plan</Text><ScrollView horizontal contentContainerStyle={s.filterTabs}>{pill("All plans","all",paymentPlanFilter,setPaymentPlanFilter)}{planOptions.map((x:any)=>pill(x,x,paymentPlanFilter,setPaymentPlanFilter))}</ScrollView>
   <Text style={s.muted}>Showing {rows.length} of {allRows.length} payment orders loaded.</Text>
   <Text style={[s.sectionTitle,{marginTop:14}]}>Transactions</Text>
   {!rows.length?<Text style={s.muted}>No payment orders match these filters.</Text>:rows.map((x:any)=><Pressable key={x.id} style={s.item} onPress={()=>setSelectedRecord({type:x._type==="package"?"Connection package payment":"Professional subscription payment",data:x})}><View style={{flex:1}}><Text style={s.rowTitle}>{x._person} • {x._item}</Text><Text style={s.muted}>{money(x.amount_inr)} • {x.provider||"provider"} • {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text>{x.provider_order_id&&<Text style={s.muted}>Provider order: {x.provider_order_id}</Text>}{x.provider_payment_id&&<Text style={s.muted}>Provider payment: {x.provider_payment_id}</Text>}</View><Text style={s.badge}>{x.status||"unknown"}</Text></Pressable>)}
  </Section>;
 })()}

   {tab==="communication"&&<Section title="Communication Centre">
 <Text style={s.muted}>Manage approved notification templates used for connections, job updates, reviews and professional subscriptions. Templates do not expose private customer or professional data.</Text>
 <Pressable style={s.primary} onPress={()=>{const key=window.prompt("Template key");if(!key)return;const title=window.prompt("Title");if(!title)return;const message=window.prompt("Message");if(!message)return;const channel=(window.prompt("Channel: push or in_app","push")||"push").toLowerCase();act("admin_save_notification_template",{p_action:"create",p_key:key,p_title:title,p_message:message,p_channel:channel,p_enabled:true,p_description:null},"Notification template created.");}}><Text style={s.primaryText}>Add template</Text></Pressable>
 {filtered("templates").map((x:any)=><View key={x.id} style={s.item}>
  <View style={{flex:1}}><Text style={s.rowTitle}>{x.title}</Text><Text style={s.muted}>{x.key} • {x.channel} • {x.enabled?"Enabled":"Disabled"}</Text><Text style={s.muted}>{x.message}</Text></View>
  <View style={s.actions}>
   <Pressable style={s.secondary} onPress={()=>{const title=window.prompt("Title",x.title)||x.title;const message=window.prompt("Message",x.message)||x.message;const channel=(window.prompt("Channel: push or in_app",x.channel)||x.channel).toLowerCase();act("admin_save_notification_template",{p_action:"update",p_id:x.id,p_key:x.key,p_title:title,p_message:message,p_channel:channel,p_enabled:x.enabled,p_description:x.description||null},"Template updated.");}}><Text>Edit</Text></Pressable>
   <Pressable style={x.enabled?s.danger:s.primary} onPress={()=>act("admin_save_notification_template",{p_action:"update",p_id:x.id,p_key:x.key,p_title:x.title,p_message:x.message,p_channel:x.channel,p_enabled:!x.enabled,p_description:x.description||null},x.enabled?"Template disabled.":"Template enabled.")}><Text style={x.enabled?s.dangerText:s.primaryText}>{x.enabled?"Disable":"Enable"}</Text></Pressable>
  </View>
 </View>)}
 {!filtered("templates").length&&<Text style={s.muted}>No notification templates match the current filters.</Text>}
 </Section>}
 {tab==="broadcast"&&<Section title="Broadcast & Campaign Manager">
  <Text style={s.muted}>Send announcements to customers, professionals or selected accounts. In-app messages are saved to the notification inbox; push messages are sent to registered devices.</Text>
  <Text style={[s.sectionTitle,{marginTop:14}]}>Campaign title</Text>
  <TextInput value={broadcastTitle} onChangeText={setBroadcastTitle} placeholder="e.g. Your subscription expires in 2 days" maxLength={100} style={s.input}/>
  <Text style={[s.sectionTitle,{marginTop:14}]}>Message</Text>
  <TextInput value={broadcastMessage} onChangeText={setBroadcastMessage} placeholder="Write your announcement…" multiline maxLength={1000} style={[s.input,{minHeight:100,textAlignVertical:"top"}]}/>
  <Text style={[s.sectionTitle,{marginTop:14}]}>Audience</Text>
  <View style={s.actions}>{[["customers","Customers"],["professionals","Professionals"],["both","Both"],["selected","Selected user IDs"]].map(([v,l])=><Pressable key={v} onPress={()=>setBroadcastAudience(v)} style={broadcastAudience===v?s.tabActive:s.tab}><Text style={broadcastAudience===v?s.tabTextActive:s.tabText}>{l}</Text></Pressable>)}</View>
  {broadcastAudience==="selected"?<TextInput value={broadcastUserIds} onChangeText={setBroadcastUserIds} placeholder="Paste user UUIDs separated by commas" style={s.input}/>:null}
  <TextInput value={broadcastCity} onChangeText={setBroadcastCity} placeholder="Optional city filter (e.g. Raebareli)" style={s.input}/>
  <Text style={[s.sectionTitle,{marginTop:14}]}>Delivery channel</Text>
  <View style={s.actions}>{[["push","Push only"],["in_app","In-app only"],["both","Both"]].map(([v,l])=><Pressable key={v} onPress={()=>setBroadcastChannel(v)} style={broadcastChannel===v?s.tabActive:s.tab}><Text style={broadcastChannel===v?s.tabTextActive:s.tabText}>{l}</Text></Pressable>)}</View>
  <Text style={[s.sectionTitle,{marginTop:14}]}>Schedule (optional)</Text>
  <TextInput value={broadcastSchedule} onChangeText={setBroadcastSchedule} placeholder="Blank = send now; or ISO date/time with timezone" style={s.input}/>
  <Pressable style={s.primary} onPress={sendBroadcast}><Text style={s.primaryText}>{broadcastSchedule.trim()?"Schedule campaign":"Send campaign now"}</Text></Pressable>
  <Text style={[s.sectionTitle,{marginTop:22}]}>Campaign history</Text>
  {!data.broadcasts?.length?<Text style={s.muted}>No campaigns created yet.</Text>:data.broadcasts.map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.title}</Text><Text style={s.muted}>{x.audience} • {x.delivery_channel} • {x.target_city||"All cities"}</Text><Text style={s.muted}>{x.status} • {x.recipient_count||0} recipients • {x.scheduled_at?new Date(x.scheduled_at).toLocaleString():"—"}</Text>{x.last_error?<Text style={s.error}>{x.last_error}</Text>:null}</View><Text style={s.badge}>{x.status}</Text></View>)}
 </Section>}
 {tab==="notifications"&&<Section title="Notifications">{!filtered("notifications").length?<Text style={s.muted}>No notifications match the current filters.</Text>:filtered("notifications").map((x:any)=><Pressable key={x.id} style={s.item} onPress={()=>setSelectedRecord({type:"Notification",data:x})}><View style={{flex:1}}><Text style={s.rowTitle}>{x.title||"Notification"}</Text><Text style={s.muted}>{(x.user_name||"User")+" • "+(x.type||"notification")+" • "+(x.created_at?new Date(x.created_at).toLocaleString():"—")}</Text></View><Text style={s.badge}>{x.push_sent_at?"Sent":x.push_error?"Failed":"Pending"}</Text></Pressable>)}</Section>}
   {tab==="analytics"&&<Section title="Analytics">
 <Text style={s.muted}>Business performance across customers, professionals, connections, jobs, reviews and the two KAMPRO revenue streams.</Text>
 <View style={s.grid}>{[["Users",data.analytics?.users],["Professionals",data.analytics?.professionals],["Verified",data.analytics?.verified_professionals],["Active connections",data.analytics?.active_connections],["Active subscriptions",data.analytics?.active_subscriptions],["Completed jobs",data.analytics?.completed_jobs]].map(([k,v])=><View key={k} style={s.metric}><Text style={s.muted}>{k}</Text><Text style={s.detailValue}>{Number(v||0).toLocaleString("en-IN")}</Text></View>)}</View>
 <View style={s.card}><Text style={s.sectionTitle}>Revenue</Text><Text style={s.detailValue}>₹{Number((data.analytics?.connection_revenue||0)+(data.analytics?.subscription_revenue||0)).toLocaleString("en-IN")}</Text><Text style={s.muted}>Connection packages: ₹{Number(data.analytics?.connection_revenue||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>Professional subscriptions: ₹{Number(data.analytics?.subscription_revenue||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>Last 30 days: ₹{Number((data.analytics?.connection_revenue_30d||0)+(data.analytics?.subscription_revenue_30d||0)).toLocaleString("en-IN")}</Text></View>
 <View style={s.card}><Text style={s.sectionTitle}>Growth — last 30 days</Text><Text style={s.muted}>New users: {Number(data.analytics?.new_users_30d||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>New professionals: {Number(data.analytics?.new_professionals_30d||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>New connections: {Number(data.analytics?.new_connections_30d||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>Connection unlocks: {Number(data.analytics?.connection_unlocks||0).toLocaleString("en-IN")}</Text><Text style={s.muted}>Reviews: {Number(data.analytics?.reviews||0).toLocaleString("en-IN")}</Text></View>
 </Section>}{tab==="complaints"&&<Section title="Complaints & disputes">{!filtered("complaints").length?<Text style={s.muted}>No complaints found.</Text>:filtered("complaints").map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{(x.category||"Complaint").replaceAll("_"," ")}</Text><Text style={s.muted}>{x.reporter_name||"User"} reported {x.against_name||"User"} • {x.status||"open"}</Text></View>{x.status!=="resolved"&&<Pressable style={s.primary} onPress={()=>complaintReview(x.id,"resolved")}><Text style={s.primaryText}>Resolve</Text></Pressable>}</View>)}</Section>}
   {tab==="feedback"&&<Section title="User feedback"><Text style={s.muted}>Reports and suggestions submitted from Customer and Professional profiles. Attachments are private and available only to the user and KAMPRO admins.</Text><Pressable style={s.secondary} onPress={loadFeedback}><Text>Refresh feedback</Text></Pressable>{!filtered("feedback").length?<Text style={s.muted}>No feedback reports match the current filters.</Text>:filtered("feedback").map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{(x.category||"other").replaceAll("_"," ").toUpperCase()} • {x.user_mode||"user"}</Text><Text style={s.muted}>{x.description}</Text><Text style={s.muted}>User: {x.user_id} • {x.platform||"platform unknown"} • App {x.app_version||"unknown"}</Text><Text style={s.muted}>Screen: {x.screen_path||"unknown"} • {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text><Text style={s.muted}>Status: {x.status}{x.admin_note?" • Admin note: "+x.admin_note:""}</Text>{x.attachment_path&&<Pressable style={s.secondary} onPress={()=>openFeedbackAttachment(x.attachment_path)}><Text>View screenshot</Text></Pressable>}</View><View style={s.actions}>{x.status!=="under_review"&&<Pressable style={s.secondary} onPress={()=>reviewFeedback(x,"under_review")}><Text>Review</Text></Pressable>}{x.status!=="resolved"&&<Pressable style={s.primary} onPress={()=>reviewFeedback(x,"resolved")}><Text style={s.primaryText}>Resolve</Text></Pressable>}</View></View>)}</Section>}
   {tab==="portfolio"&&<Section title="Portfolio moderation">{!filtered("portfolio").length?<Text style={s.muted}>No portfolio items found.</Text>:filtered("portfolio").map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.title||"Portfolio item"}</Text><Text style={s.muted}>{x.professional_name||"Professional"} • {x.moderation_status||"pending"}</Text></View>{x.moderation_status==="pending"&&<View style={s.actions}><Pressable style={s.primary} onPress={()=>portfolioReview(x.id,"approved")}><Text style={s.primaryText}>Approve</Text></Pressable><Pressable style={s.danger} onPress={()=>portfolioReview(x.id,"rejected")}><Text style={s.dangerText}>Reject</Text></Pressable></View>}</View>)}</Section>}
   {tab==="packages"&&<Section title="Connection packages"><Text style={s.muted}>Manage customer connection/unlock packages separately from general configuration. Create additional packages, change pricing and validity, or disable a package without deleting its history.</Text><Pressable style={s.primary} onPress={addPackage}><Text style={s.primaryText}>Add connection package</Text></Pressable>{!(data.configuration.packages||[]).length?<Text style={s.muted}>No connection packages found.</Text>:(data.configuration.packages||[]).map((x:any)=><View key={String(x.code)} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{String(x.name||x.code)}</Text><Text style={s.muted}>{x.connections} connections • ₹{Number(x.price_inr||0).toLocaleString("en-IN")} • {x.validity_days} days • {x.is_active?"active":"inactive"}</Text><Text style={s.muted}>Code: {String(x.code)}</Text></View><View style={s.actions}><Pressable style={s.secondary} onPress={()=>editPackage(x)}><Text>Edit</Text></Pressable><Pressable style={s.danger} onPress={async()=>{if(!window.confirm("Permanently delete package '"+String(x.name||x.code)+"'? Packages with any purchase/payment history cannot be deleted; disable those instead."))return;const{error}=await supabase.rpc("admin_delete_connection_package",{p_code:x.code});if(error){setMessage("Package not deleted: "+error.message);return;}setMessage("Connection package deleted.");await loadAll();}}><Text style={s.dangerText}>Delete</Text></Pressable><Pressable style={x.is_active?s.danger:s.primary} onPress={()=>togglePackage(x)}><Text style={x.is_active?s.dangerText:s.primaryText}>{x.is_active?"Disable":"Enable"}</Text></Pressable></View></View>)}</Section>}
   {tab==="configuration"&&<Section title="Configuration centre"><Text style={s.muted}>These controls are the foundation for future no-code operational changes. Keep secrets out of app settings.</Text>
    <Text style={[s.sectionTitle,{marginTop:18}]}>Feature flags</Text>
    {(data.configuration.flags||[]).map((x:any)=><View key={x.key} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.key.replaceAll("_"," ")}</Text><Text style={s.muted}>{x.description||"No description"}</Text></View><Pressable style={x.enabled?s.danger:s.primary} onPress={()=>toggleFlag(x)}><Text style={x.enabled?s.dangerText:s.primaryText}>{x.enabled?"Disable":"Enable"}</Text></Pressable></View>)}
    <Text style={[s.sectionTitle,{marginTop:18}]}>Marketplace controls</Text>
    <Text style={s.muted}>Control how professionals are discovered and ranked on the customer map. Changes take effect without a mobile-app code change.</Text>
    {["marketplace_default_radius_km","marketplace_max_radius_km","marketplace_max_results","marketplace_min_rating","marketplace_trust_weight","marketplace_distance_weight","marketplace_availability_weight","marketplace_rating_weight","marketplace_verified_only_default","marketplace_available_only_default"].map(key=>{const x=(data.configuration.settings||[]).find((v:any)=>v.key===key);if(!x)return null;return <View key={key} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{key.replace("marketplace_","").replaceAll("_"," ")}</Text><Text style={s.muted}>{x.description||""} • {JSON.stringify(x.value)}</Text></View><Pressable style={s.secondary} onPress={()=>editSetting(x)}><Text>Edit</Text></Pressable></View>})}
    <Text style={[s.sectionTitle,{marginTop:18}]}>App settings</Text>
    {(data.configuration.settings||[]).map((x:any)=><View key={x.key} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.key}</Text><Text style={s.muted}>{x.description||"No description"} • {JSON.stringify(x.value)}</Text></View><Pressable style={s.secondary} onPress={()=>editSetting(x)}><Text>Edit</Text></Pressable></View>)}
    <Text style={[s.sectionTitle,{marginTop:18}]}>Service locations</Text>
    <Pressable style={s.primary} onPress={()=>saveLocation()}><Text style={s.primaryText}>Add location</Text></Pressable>
    {(data.configuration.locations||[]).map((x:any)=><View key={x.id} style={s.item}><View style={{flex:1}}><Text style={s.rowTitle}>{x.name}</Text><Text style={s.muted}>{x.city}{x.state?", "+x.state:""} • {x.radius_km} km • {x.status}</Text></View><View style={s.actions}><Pressable style={s.secondary} onPress={()=>saveLocation(x)}><Text>Edit</Text></Pressable><Pressable style={s.danger} onPress={()=>deleteLocation(x)}><Text style={s.dangerText}>Delete</Text></Pressable></View></View>)}
   </Section>}
   {tab==="audit"&&<Section title="Audit logs">{!filtered("audit").length?<Text style={s.muted}>No audit entries match the current filters.</Text>:filtered("audit").map((x:any)=><Pressable key={x.id} style={s.item} onPress={()=>setSelectedRecord({type:"Audit entry",data:x})}><View style={{flex:1}}><Text style={s.rowTitle}>{(x.action||"action")+" • "+(x.entity_type||"entity")}</Text><Text style={s.muted}>{x.actor_name||"Admin"} • {x.created_at?new Date(x.created_at).toLocaleString():"—"}</Text></View><Text style={s.badge}>{x.entity_id?"Entity":"System"}</Text></Pressable>)}</Section>}
  </ScrollView>
 </View>
}

function Section({title,children}:{title:string;children:any}){return <View style={s.section}><Text style={s.sectionTitle}>{title}</Text>{children}</View>}
function List({title,items,render}:{title:string;items:any[];render:(x:any)=>any}){return <Section title={title}>{!items.length?<Text style={s.muted}>No records found.</Text>:items.map((x:any)=><View key={x.id||x.user_id||x.document_id}>{render(x)}</View>)}</Section>}
function Row({title,subtitle,meta}:{title:string;subtitle:string;meta:string}){return <View style={s.row}><View style={{flex:1}}><Text style={s.rowTitle}>{title}</Text><Text style={s.muted}>{subtitle}</Text></View><Text style={s.badge}>{meta}</Text></View>}

const s=StyleSheet.create({
 page:{flex:1,backgroundColor:"#F7F8FA"},center:{flex:1,justifyContent:"center",alignItems:"center",padding:24,backgroundColor:"#F7F8FA"},login:{width:"100%",maxWidth:440,backgroundColor:"#fff",padding:28,borderRadius:18},logo:{fontSize:18,fontWeight:"800",color:"#FF4B1F",letterSpacing:1},title:{fontSize:28,fontWeight:"800",marginTop:6,marginBottom:8},muted:{color:"#66706d",fontSize:14},input:{borderWidth:1,borderColor:"#d9dfdc",borderRadius:10,padding:13,marginTop:12,backgroundColor:"#fff"},primary:{backgroundColor:"#FF4B1F",padding:14,borderRadius:10,alignItems:"center",marginTop:14},primaryText:{color:"#fff",fontWeight:"800"},secondary:{borderWidth:1,borderColor:"#d4dad7",backgroundColor:"#fff",paddingHorizontal:14,paddingVertical:10,borderRadius:10,alignItems:"center"},error:{color:"#b42318",marginTop:12},header:{width:"100%",boxSizing:"border-box",paddingHorizontal:28,paddingVertical:16,paddingTop:22,flexDirection:"row",justifyContent:"space-between",alignItems:"center",backgroundColor:"#fff",minHeight:82},navWrap:{width:"100%",backgroundColor:"#fff",borderTopWidth:1,borderTopColor:"#edf0ef",borderBottomWidth:1,borderBottomColor:"#edf0ef"},tabs:{paddingHorizontal:20,paddingVertical:9,gap:8,alignItems:"center",minHeight:56},tab:{paddingHorizontal:14,paddingVertical:10,borderRadius:10,borderWidth:1,borderColor:"#dde3e0",alignSelf:"center",height:40},tabActive:{paddingHorizontal:14,paddingVertical:10,borderRadius:10,backgroundColor:"#FF4B1F",alignSelf:"center",height:40},tabText:{fontWeight:"700",color:"#37413e"},tabTextActive:{fontWeight:"800",color:"#fff"},body:{flex:1,width:"100%"},bodyInner:{paddingHorizontal:24,paddingTop:18,paddingBottom:40,width:"100%",boxSizing:"border-box",alignSelf:"stretch"},filters:{marginBottom:4,gap:10},filterInput:{borderWidth:1,borderColor:"#d9dfdc",borderRadius:10,padding:12,backgroundColor:"#fff"},filterTabs:{gap:8,paddingVertical:2},filterButton:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,borderWidth:1,borderColor:"#d9dfdc",backgroundColor:"#fff"},filterActive:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:"#FF4B1F"},filterText:{fontSize:12,fontWeight:"700",color:"#37413e"},filterActiveText:{fontSize:12,fontWeight:"800",color:"#fff"},detail:{backgroundColor:"#fff",borderRadius:16,padding:18,marginTop:14},areaRow:{flexDirection:"row",alignItems:"center",gap:12,borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:12},catalog:{borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:14},catalogHead:{flexDirection:"row",alignItems:"center",gap:12},subRow:{flexDirection:"row",alignItems:"center",paddingVertical:10,paddingLeft:18,borderTopWidth:1,borderTopColor:"#f0f2f1"},detailRow:{flexDirection:"row",justifyContent:"space-between",gap:16,borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:10},detailKey:{color:"#66706d",textTransform:"capitalize"},detailValue:{fontWeight:"700",maxWidth:"65%",textAlign:"right"},grid:{flexDirection:"row",flexWrap:"wrap",gap:12,width:"100%"},metric:{backgroundColor:"#fff",borderRadius:14,padding:16,width:"calc(25% - 9px)",minWidth:190,gap:6},metricValue:{fontSize:28,fontWeight:"800"},section:{backgroundColor:"#fff",borderRadius:16,padding:18,marginTop:14,width:"100%",boxSizing:"border-box"},item:{flexDirection:"row",alignItems:"center",gap:14,borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:14},actions:{flexDirection:"row",gap:8,alignItems:"center"},danger:{borderWidth:1,borderColor:"#f0b4b0",backgroundColor:"#fff",paddingHorizontal:14,paddingVertical:10,borderRadius:10},dangerText:{color:"#b42318",fontWeight:"800"},sectionTitle:{fontSize:20,fontWeight:"800",marginBottom:12},dashboardHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:16,marginBottom:4},linkHint:{fontSize:12,fontWeight:"800",color:"#FF4B1F",marginTop:2},actionRow:{flexDirection:"row",alignItems:"center",gap:12,borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:12},actionCount:{fontSize:22,fontWeight:"800",minWidth:34,textAlign:"right"},row:{flexDirection:"row",alignItems:"center",gap:12,borderTopWidth:1,borderTopColor:"#edf0ef",paddingVertical:14},rowTitle:{fontSize:16,fontWeight:"800"},badge:{fontSize:12,fontWeight:"800",maxWidth:180,textAlign:"right"}
});
