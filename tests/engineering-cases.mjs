// These prompts and independent reference values are for evaluation only.
// They are never bundled into the worker, inserted into prompts or shown
// as a substitute for a provider response.
export const cases=[
  {
    id:"cache",prompt:"How does a two-line direct mapped cache starting empty handle block numbers 0, 1, 2, 1? Track cumulative hits and misses.",
    signals:["hits","misses"],expected:[[0,0],[0,1],[0,2],[0,3],[1,3]],
    interaction:"Select line zero during replacement. Only block zero is evicted."
  },
  {
    id:"rc",prompt:"Charge a 1000 µF capacitor from zero through 1 kΩ with an ideal 5 V step. Give capacitor voltage in V and current in mA each second through three seconds.",
    signals:["v","current"],expected:[0,1,2,3].map(t=>[5*(1-Math.exp(-t)),5*Math.exp(-t)]),
    interaction:"Pause at one second. Both views show the same voltage."
  },
  {
    id:"thermal",prompt:"A part at 90 °C cools in a 20 °C room. The difference halves each minute. Give temperature and excess above ambient through minute three.",
    signals:["T","gap"],expected:[[90,70],[55,35],[37.5,17.5],[28.75,8.75]],
    interaction:"Seek backwards from three minutes to one. The part is 55 °C."
  },
  {
    id:"cache-transfer",prompt:"An empty three-line direct mapped cache receives blocks 3, 0, 3, 3, 2. Track cumulative hits and misses.",
    signals:["hits","misses"],expected:[[0,0],[0,1],[0,2],[0,3],[1,3],[1,4]],
    interaction:"Select the final hit. Block three is still in line zero."
  },
  {
    id:"discrete",prompt:"A tank starts at 7 L and holds 10 L. Each tick drain 2 L then add 4 L, spilling any excess. Track stored and total spilled litres for four ticks.",
    signals:["stored","spilled"],expected:[[7,0],[9,0],[10,1],[10,3],[10,5]],
    interaction:"Pause at first overflow. Only one litre has spilled."
  },
  {
    id:"binary",prompt:"Dry run binary search for 14 in [1,3,6,9,12,14,21] with zero-based inclusive bounds. Which midpoint indices and values are inspected?",
    signals:["index","value"],expected:[[3,9],[5,14]],
    interaction:"Select the second comparison. The upper half contains the target."
  }
];

// Explicit manual mapping from visible labels to these named signals avoids
// silently comparing readings in different orders or different units.
export function scoreReadings(id,rows){
  const item=cases.find(c=>c.id===id);
  if(!item || !Array.isArray(rows) || rows.length!==item.expected.length)return false;
  return item.expected.every((values,i)=>Array.isArray(rows[i]) && rows[i].length===values.length &&
    values.every((v,k)=>Number.isFinite(rows[i][k]) && Math.abs(rows[i][k]-v)<=Math.abs(v)*5e-6));
}
