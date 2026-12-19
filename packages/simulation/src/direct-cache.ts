import {z} from "zod";

// The artwork receives immutable post-access snapshots. Only this interpreter
// determines the destination, previous resident, and cumulative readings.
export const directCache=z.strictObject({
  lines:z.number().int().min(1).max(6),
  blocks:z.array(z.number().int().min(0).max(9999)).min(1).max(7)
});
export type CacheInput=z.infer<typeof directCache>;

export function runDirectCache(input:CacheInput){
  const {lines,blocks}=directCache.parse(input);
  const slots=Array<number|null>(lines).fill(null);
  let hits=0;
  return blocks.map((block,i)=>{
    const index=block%lines;
    const previous=slots[index];
    const hit=previous===block;
    if(hit)hits++;
    slots[index]=block;
    return {block,index,hit,previous,slots:slots.slice(),hits,misses:i+1-hits};
  });
}
