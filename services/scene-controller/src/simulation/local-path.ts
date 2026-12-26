import {arcCommands} from './arc.ts';

// Only numeric shape coordinates reach the renderer. Preserve compatible
// paths across frames so interpolation cannot swap one part for another.
export function parsePath(d:string,allowRepair=false,fitIcon=false){
  const tokens=d.match(/[MLHVCQAZ]|[+-]?(?:\d+(?:\.\d+)?|\.\d+)|[^\s,]/gi)??[];
  const limit=fitIcon?200:100;
  if(tokens[0]?.toUpperCase()!=="M" || tokens.length>limit || /\d*\.\d*\.|\.(?!\d)|,\s*(?:,|[a-z]|$)|[a-z]\s*,/i.test(d))throw Error("Invalid local contour");
  const commands:{verb:string;values:number[]}[]=[];
  let i=0,last="",x=0,y=0,sx=0,sy=0,relative=false;
  while(i<tokens.length){
    let verb=tokens[i].toUpperCase();
    if(/^[MLHVCQAZ]$/.test(verb))relative=tokens[i++]!==verb;
    else if(last && last!=="Z")verb=last==="M"?"L":last;
    else throw Error("Missing path command");
    if(verb==="A"){
      const segments=arcCommands(x,y,tokens.slice(i,i+7).map(Number),relative,fitIcon);
      for(const segment of segments){
        x=segment.values.at(-2)!;y=segment.values.at(-1)!;
        commands.push(segment);
      }
      i+=7;last=verb;
      continue;
    }
    const count=verb==="Z"?0:verb==="Q"?4:verb==="C"?6:verb==="H" || verb==="V"?1:2;
    const values=tokens.slice(i,i+count).map((v,j)=>Number(v)+(relative?(verb==="V" || j%2?y:x):0));
    // An icon is fitted by its complete control hull downstream. A stroke
    // beyond its nominal square is safe here, unlike a mechanical contact.
    const margin=fitIcon?100:allowRepair && !relative?2:0;
    if(values.length!==count || values.some(v=>!Number.isFinite(v) || v< -margin || v>100+margin))
      throw Error("Use 0..100 local coordinates");
    if(margin && !fitIcon)for(let j=0;j<values.length;j++)values[j]=Math.max(0,Math.min(100,values[j]));
    if(verb==="H")values.push(y);
    if(verb==="V")values.unshift(x);
    if(values.length){x=values.at(-2)!;y=values.at(-1)!;}
    if(verb==="M"){sx=x;sy=y;}
    if(verb==="Z"){x=sx;y=sy;}
    commands.push({verb:count===1?"L":verb,values});
    last=verb;
    i+=count;
  }
  if(commands.reduce((n,c)=>n+c.values.length+1,0)>limit)throw Error("Invalid local contour");
  if(!commands.some(c=>!["Z","M"].includes(c.verb)))throw Error("Empty contour");
  return commands;
}
