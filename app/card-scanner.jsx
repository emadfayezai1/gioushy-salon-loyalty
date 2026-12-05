"use client";
import {useEffect,useRef} from "react";

export default function CardScanner({onRead,onError,label}){
 const preview=useRef(null);
 const callbacks=useRef({onRead,onError});
 callbacks.current={onRead,onError};
 useEffect(()=>{
  let stopped=false,stream,frame;
  const stop=()=>{
   stopped=true;
   cancelAnimationFrame(frame);
   stream?.getTracks().forEach(track=>track.stop());
  };
  async function start(){
   try{
    const {default:decode}=await import("jsqr");
    if(stopped)return;
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if(stopped){stop();return;}
    const video=preview.current;
    video.srcObject=stream;
    await video.play();
    if(stopped)return;
    const canvas=document.createElement("canvas");
    const context=canvas.getContext("2d",{willReadFrequently:true});
    let previous=0;
    function read(time){
     if(stopped)return;
     if(video.videoWidth && time-previous>=100){
      previous=time;
      const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
      canvas.width=Math.round(video.videoWidth*scale);
      canvas.height=Math.round(video.videoHeight*scale);
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const data=context.getImageData(0,0,canvas.width,canvas.height);
      const result=decode(data.data,data.width,data.height);
      if(result?.data){stop();callbacks.current.onRead(result.data);return;}
     }
     frame=requestAnimationFrame(read);
    }
    frame=requestAnimationFrame(read);
   }catch{
    if(!stopped){stop();callbacks.current.onError();}
   }
  }
  start();
  return stop;
 },[]);
 return <video ref={preview} playsInline muted aria-label={label} style={{width:"100%",maxHeight:320}}/>;
}
