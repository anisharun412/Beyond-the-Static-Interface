import {diffLines} from "diff";

// Approval replies name immutable ranges, never substitute renderer-supplied bytes.
export function ranges({before,after}){
  const whole=[{start:0,end:before?.length??0,insert:after,line:1}];
  if(before===null)return whole;
  const parts=diffLines(before,after,{maxEditLength:256});
  if(!parts)return whole;
  const hunks=[];
  let start=0,line=1,active;
  for(const part of parts){
    if(!part.added&&!part.removed)active=undefined;
    else{
      if(!active){active={start,end:start,insert:"",line};hunks.push(active);}
      if(part.added)active.insert+=part.value;
      else active.end+=part.value.length;
    }
    if(!part.added){start+=part.value.length;line+=part.count;}
  }
  return hunks.length>24?whole:hunks;
}

export function resolveEdits(files,hunks,reply){
  if(reply===true)return files;
  if(!Array.isArray(reply)||!reply.length||new Set(reply).size!==reply.length)throw Error("declined");
  const keys=new Set(reply);
  const selected=[];
  files.forEach((file,i)=>{
    const keep=hunks[i].filter((_,j)=>keys.delete(i+"."+j));
    if(!keep.length)return;
    let after=file.before??"";
    for(const item of keep.reverse())after=after.slice(0,item.start)+item.insert+after.slice(item.end);
    if(after.length>16000||after===file.before)throw Error("batch");
    selected.push({...file,after});
  });
  if(keys.size || !selected.length)throw Error("declined");
  return selected;
}
