import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import {
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  mediaDevices,
} from "react-native-webrtc";
import { supabase } from "../src/lib/supabase";
import { useAuth } from "../src/auth/AuthProvider";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export default function VoiceCall(){
  const params=useLocalSearchParams<{callId?:string;conversationId?:string;peerId?:string;role?:string;otherName?:string}>();
  const {user}=useAuth();
  const role=params.role==="callee"?"callee":"caller";
  const [callId,setCallId]=useState(params.callId||"");
  const [status,setStatus]=useState(role==="caller"?"Starting call…":"Incoming call");
  const [muted,setMuted]=useState(false);
  const pc=useRef<RTCPeerConnection|null>(null);
  const local=useRef<any>(null);
  const seenSignals=useRef<Set<number>>(new Set());
  const ending=useRef(false);

  useEffect(()=>{
    if(!user?.id)return;
    let alive=true;
    let sessionChannel:any=null;
    let signalChannel:any=null;

    async function sendCandidate(candidate:any,id:string){
      if(!candidate||!user)return;
      const {error}=await supabase.from("call_signals").insert({
        call_id:id,sender_id:user.id,signal_type:"ice_candidate",
        payload:candidate.toJSON?candidate.toJSON():candidate
      });
      if(error)console.warn("KAMPRO call ICE signal failed",error.message);
    }

    async function attachSignals(id:string,peer:RTCPeerConnection){
      signalChannel=supabase.channel("call-signals-"+id+"-"+user!.id)
        .on("postgres_changes",{event:"INSERT",schema:"public",table:"call_signals",filter:"call_id=eq."+id},async(payload:any)=>{
          const row=payload.new;
          if(!alive||row.sender_id===user!.id||seenSignals.current.has(row.id))return;
          seenSignals.current.add(row.id);
          if(row.signal_type==="ice_candidate"&&row.payload){
            try{await peer.addIceCandidate(new RTCIceCandidate(row.payload));}catch(e){console.warn("KAMPRO remote ICE candidate skipped",e);}
          }
        }).subscribe();
      sessionChannel=supabase.channel("call-session-"+id+"-"+user!.id)
        .on("postgres_changes",{event:"UPDATE",schema:"public",table:"call_sessions",filter:"id=eq."+id},(payload:any)=>{
          const row=payload.new;
          if(row.status==="rejected"){setStatus("Call declined");void cleanupAndExit(false);}
          else if(row.status==="ended"||row.status==="missed"||row.status==="failed"){setStatus("Call ended");void cleanupAndExit(false);}
          else if(role==="caller"&&row.answer&&peer.signalingState!=="stable"){
            void peer.setRemoteDescription(new RTCSessionDescription(row.answer)).then(()=>setStatus("Connected")).catch(e=>console.warn("KAMPRO call answer error",e));
          }else if(row.status==="accepted")setStatus("Connecting…");
        }).subscribe();
    }

    async function setupPeer(id:string){
      const stream=await mediaDevices.getUserMedia({audio:true,video:false});
      if(!alive){stream.getTracks().forEach(t=>t.stop());return null;}
      local.current=stream;
      const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
      pc.current=peer;
      stream.getTracks().forEach(track=>peer.addTrack(track,stream));
      peer.onicecandidate=(event:any)=>{if(event.candidate)void sendCandidate(event.candidate,id);};
      peer.onconnectionstatechange=()=>{
        if(peer.connectionState==="connected")setStatus("Connected");
        if(peer.connectionState==="failed"||peer.connectionState==="disconnected")setStatus("Connection interrupted");
      };
      await attachSignals(id,peer);
      return peer;
    }

    async function startAsCaller(){
      if(!params.conversationId||!params.peerId){Alert.alert("Call unavailable","This chat is missing participant details.");router.back();return;}
      const {data:session,error}=await supabase.from("call_sessions").insert({
        conversation_id:params.conversationId,caller_id:user!.id,callee_id:params.peerId,status:"ringing"
      }).select("id").single();
      if(error||!session){Alert.alert("Unable to start call",error?.message||"Please try again.");router.back();return;}
      if(!alive)return;
      setCallId(session.id);
      const peer=await setupPeer(session.id);if(!peer)return;
      const offer=await peer.createOffer({});
      await peer.setLocalDescription(offer);
      const {error:updateError}=await supabase.from("call_sessions").update({offer:{type:offer.type,sdp:offer.sdp}}).eq("id",session.id);
      if(updateError)throw updateError;
      setStatus("Ringing…");
    }

    async function joinAsCallee(){
      if(!params.callId){router.back();return;}
      const {data:session,error}=await supabase.from("call_sessions").select("id,caller_id,callee_id,status,offer").eq("id",params.callId).single();
      if(error||!session||session.callee_id!==user!.id||session.status!=="ringing"||!session.offer){
        Alert.alert("Call unavailable","This call is no longer available.");router.back();return;
      }
      const accepted=await new Promise<boolean>(resolve=>{
        Alert.alert("Incoming KAMPRO call", "Accept this private internet voice call?", [
          {text:"Decline",style:"cancel",onPress:()=>resolve(false)},
          {text:"Accept",onPress:()=>resolve(true)}
        ],{cancelable:false});
      });
      if(!accepted){
        await supabase.from("call_sessions").update({status:"rejected",ended_at:new Date().toISOString()}).eq("id",session.id);
        router.replace("/connections");return;
      }
      const peer=await setupPeer(session.id);if(!peer)return;
      await peer.setRemoteDescription(new RTCSessionDescription(session.offer));
      const answer=await peer.createAnswer({});
      await peer.setLocalDescription(answer);
      const {error:updateError}=await supabase.from("call_sessions").update({
        status:"accepted",answer:{type:answer.type,sdp:answer.sdp}
      }).eq("id",session.id).eq("status","ringing");
      if(updateError)throw updateError;
      setStatus("Connecting…");
    }

    async function run(){
      try{if(role==="caller")await startAsCaller();else await joinAsCallee();}
      catch(error:any){console.error("KAMPRO WebRTC call setup failed",error);Alert.alert("Call could not connect",error?.message||"Check microphone permission and internet connection.");await cleanupAndExit(true);}
    }

    async function cleanupAndExit(updateServer:boolean){
      if(ending.current)return;ending.current=true;
      if(updateServer&&callId){await supabase.from("call_sessions").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",callId);}
      try{pc.current?.close();}catch{}
      local.current?.getTracks?.().forEach((track:any)=>track.stop());
      if(signalChannel)await supabase.removeChannel(signalChannel);
      if(sessionChannel)await supabase.removeChannel(sessionChannel);
      pc.current=null;local.current=null;
      if(alive)router.replace("/connections");
    }

    void run();
    return()=>{alive=false;try{pc.current?.close();}catch{}local.current?.getTracks?.().forEach((track:any)=>track.stop());if(signalChannel)supabase.removeChannel(signalChannel);if(sessionChannel)supabase.removeChannel(sessionChannel);};
  },[user?.id]);

  async function endCall(){
    if(callId)await supabase.from("call_sessions").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",callId);
    try{pc.current?.close();}catch{}
    local.current?.getTracks?.().forEach((track:any)=>track.stop());
    router.replace("/connections");
  }
  function toggleMute(){
    const next=!muted;setMuted(next);
    local.current?.getAudioTracks?.().forEach((track:any)=>{track.enabled=!next;});
  }

  return <SafeAreaView style={s.safe}><View style={s.body}>
    <View style={s.avatar}><Text style={s.avatarText}>{(params.otherName||"K").slice(0,1).toUpperCase()}</Text></View>
    <Text style={s.name}>{params.otherName||"KAMPRO contact"}</Text>
    <Text style={s.status}>{status}</Text>
    <Text style={s.privacy}>🔒 Your mobile number is not shared</Text>
    <View style={s.controls}>
      <Pressable onPress={toggleMute} style={[s.control,muted&&s.muted]}><Text style={s.controlIcon}>{muted?"🔇":"🎙️"}</Text><Text style={s.controlLabel}>{muted?"Unmute":"Mute"}</Text></Pressable>
      <Pressable onPress={endCall} style={s.end}><Text style={s.endIcon}>☎</Text><Text style={s.endLabel}>End call</Text></Pressable>
    </View>
  </View></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#10233F"},body:{flex:1,alignItems:"center",justifyContent:"center",padding:24},avatar:{width:116,height:116,borderRadius:58,backgroundColor:"#FF4B1F",alignItems:"center",justifyContent:"center"},avatarText:{fontSize:48,fontWeight:"900",color:"#fff"},name:{fontSize:25,fontWeight:"900",color:"#fff",marginTop:24},status:{fontSize:16,color:"#D0D8E4",marginTop:10},privacy:{fontSize:13,color:"#C5D4E8",marginTop:24},controls:{flexDirection:"row",alignItems:"center",gap:30,marginTop:72},control:{width:76,height:76,borderRadius:38,backgroundColor:"#31445F",alignItems:"center",justifyContent:"center"},muted:{backgroundColor:"#667085"},controlIcon:{fontSize:25},controlLabel:{fontSize:11,color:"#fff",marginTop:3},end:{width:82,height:82,borderRadius:41,backgroundColor:"#E53935",alignItems:"center",justifyContent:"center"},endIcon:{fontSize:30,color:"#fff",transform:[{rotate:"135deg"}]},endLabel:{fontSize:11,color:"#fff",fontWeight:"800"}});
