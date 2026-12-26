import {round} from "./art.ts";

// Local artwork only. World boxes and measured simulation values never
// pass through this decoder. Never infer opposite corners from an array.
function tuple(input:unknown):unknown[] | undefined {
  if(Array.isArray(input))return input.length===4?input:undefined;
  if(typeof input==="string" && input.length<=100){
    const xs=input.trim().split(/\s*,\s*|\s+/);
    return xs.length===4?xs:undefined;
  }
  if(!input || typeof input!=="object" || Object.keys(input).length!==4)return;
  for(const keys of [["x","y","width","height"],["x","y","w","h"],["left","top","width","height"]]){
    if(keys.every(k=>Object.hasOwn(input,k)))return keys.map(k=>(input as Record<string,unknown>)[k]);
  }
}

export function normalizeRectangle(p:Record<string,unknown>){
  const values=tuple(p.rect);
  if(!values)return;
  const coords=values.map(x=>typeof x==="string" && x.length<=18 && /^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(x)?
    Number(x.replace(/%$/,"")):x);
  if(coords.every(x=>typeof x==="number" && Number.isFinite(x)))p.rect=coords;
}

export function rectanglePath(rect:number[],radius=0){
  const [x,y,w,h]=rect;
  if(!w || !h)throw Error("Empty rectangle");
  if(x+w>104 || y+h>104)throw Error("Rectangle outside box");
  // Translate small overruns without changing the authored size.
  const l=round(Math.min(x,100-w)),t=round(Math.min(y,100-h)),r=round(Math.min(x+w,100)),b=round(Math.min(y+h,100));
  if(l>=r || t>=b)throw Error("Empty rectangle");
  const d=round(Math.min(radius,(r-l)/2,(b-t)/2));
  if(!d)return "M"+l+" "+t+" H"+r+" V"+b+" H"+l+" Z";
  const [left,top,right,bottom]=[l+d,t+d,r-d,b-d].map(round);
  return ["M",left,t,"H",right,"Q",r,t,r,top,"V",bottom,"Q",r,b,right,b,
    "H",left,"Q",l,b,l,bottom,"V",top,"Q",l,t,left,t,"Z"].join(" ");
}
