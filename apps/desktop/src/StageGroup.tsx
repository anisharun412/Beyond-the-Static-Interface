import {createContext, useContext, useLayoutEffect, useState} from "react";
import type {ReactNode} from "react";

type Action = {kind:"pause"|"play"|"replay"} | {kind:"seek"; index:number};
type Player = (action:Action)=>void;
const Players=createContext<Set<Player>|null>(null);

// One transport per field. History, ghosts, and other windows never join.
// Each stage retains its own compiler timing and speech boundaries.
export function StageGroup({children}:{children:ReactNode}) {
  const [players]=useState(()=>new Set<Player>());
  return <Players.Provider value={players}>{children}</Players.Provider>;
}

export function useStageControls(interactive:boolean,apply:Player) {
  const players=useContext(Players);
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
