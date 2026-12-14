import {createContext, useContext, useLayoutEffect, useState} from "react";
import type {ReactNode} from "react";

type Action = {kind:"pause"|"play"|"replay"|"mute"} | {kind:"seek"; index:number};
type Player = (action:Action)=>void;
type Track = {duration:number; advance:(delta:number)=>boolean; finish:()=>void};

// Sample one frame for the field. The longest readable cue sets the pace.
// Reaching the boundary waits for all tracks, including opt-in local speech.
function transport(){
  const players=new Set<Player>();
  const tracks=new Set<Track>();
  let frame:number|undefined;
  let previous=0;
  function tick(now:number){
    frame=undefined;
    if(!tracks.size)return;
    if(now-previous>=1000/36){
      const active=[...tracks];
      const duration=Math.max(...active.map(t=>t.duration));
      const delta=Math.min(140,now-previous)/duration;
      previous=now;
      const ready=active.map(t=>t.advance(delta));
      if(ready.every(Boolean)){
        for(const track of active)track.finish();
        return;
      }
    }
    frame=requestAnimationFrame(tick);
  }
  return {players,join(track:Track){
    tracks.add(track);
    if(frame===undefined){
      previous=performance.now();
      frame=requestAnimationFrame(tick);
    }
    return ()=>{
      tracks.delete(track);
      if(!tracks.size && frame!==undefined){
        cancelAnimationFrame(frame);
        frame=undefined;
      }
    };
  }};
}
const Players=createContext<ReturnType<typeof transport>|null>(null);

// One transport per field. History, ghosts, and other windows never join.
export function StageGroup({children}:{children:ReactNode}) {
  const [players]=useState(transport);
  return <Players.Provider value={players}>{children}</Players.Provider>;
}

export function useStageControls(interactive:boolean,apply:Player) {
  const players=useContext(Players)?.players;
  useLayoutEffect(()=>{
    if(!interactive || !players)return;
    players.add(apply);
    return ()=>{players.delete(apply);};
  },[interactive,players,apply]);
  return (action:Action)=>{
    if(!interactive)return;
    if(!players)apply(action);
    else for(const player of players) player(action);
  };
}

export function useStageClock(running:boolean,index:number,track:Track){
  const group=useContext(Players);
  const [solo]=useState(transport);
  const clock=group??solo;
  // Keep the subscription stable across animation samples and narration events.
  const [latest]=useState(()=>({track}));
  useLayoutEffect(()=>{latest.track=track;});
  useLayoutEffect(()=>{
    if(!running)return;
    return clock.join({
      duration:track.duration,
      advance:delta=>latest.track.advance(delta),
      finish:()=>latest.track.finish()
    });
  },[clock,running,index,track.duration,latest]);
}
