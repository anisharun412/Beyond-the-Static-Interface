import {createInterface} from "node:readline/promises";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {summarize} from "./score.mjs";

// Two transfer questions. Only totals and the trial identifier leave this process.
const items={
  gate:[
    ["Which travels farther during opening, A the arm tip or B the pivot? ",/^a$/i],
    ["If the arm length doubles at the same angular speed, does tip speed A double or B halve? ",/^a$/i]
  ],
  impeller:[
    ["Water enters at A the outer rim or B the central eye? ",/^b$/i],
    ["What supplies shaft work to the water, A spinning blades or B the stationary casing? ",/^a$/i]
  ],
  lift:[
    ["At the same speed, how high is the pallet after one and a half seconds, in metres? ",/^3(?:\.0+)?$/],
    ["At double speed, how many seconds to reach six metres? ",/^1\.50*$/]
  ],
  relay:[
    ["Which usually returns the armature when the coil loses power? A spring or B battery? ",/^a$/i],
    ["Is a normally open contact closed when unpowered? A yes or B no? ",/^b$/i]
  ],
  encoder:[
    ["How many MB of raw input remain after four seconds? ",/^32(?:\.0+)?$/],
    ["If the encoder writes 6 MB each second, how many MB will it write in three seconds? ",/^18(?:\.0+)?$/]
  ],
  buffer:[
    ["How many packets remain in the buffer after four seconds? ",/^8(?:\.0+)?$/],
    ["If 5 packets arrive per second and 5 leave, how many remain after three seconds starting with 20? ",/^20(?:\.0+)?$/]
  ],
  battery:[
    ["After five hours at the same rate, how many Wh remain? ",/^8(?:\.0+)?$/],
    ["If the recorder uses 12 Wh each hour, how many hours does 48 Wh last? ",/^4(?:\.0+)?$/]
  ],
  rotary:[
    ["How many degrees remain at 1.5 seconds? ",/^90(?:\.0+)?$/],
    ["At 45 degrees per second, how many seconds does a half-turn take? ",/^4(?:\.0+)?$/]
  ],
  optics:[
    ["How much power in mW passes through after four halvings? ",/^5(?:\.0+)?$/],
    ["At 25% transmission of 80 mW with no reflection, how many mW are absorbed? ",/^60(?:\.0+)?$/]
  ],
  transfer:[
    ["How many liters do both tanks contain together at minute 2? ",/^11(?:\.0+)?$/],
    ["At the same rate, how many minutes from the start until A is empty? ",/^5(?:\.0+)?$/]
  ],
  cart:[
    ["At 4 m/s, what distance in meters remains on a 12 m rail after 1.5 seconds? ",/^6(?:\.0+)?$/],
    ["At 3 m/s, how many seconds does the full 12 m journey take? ",/^4(?:\.0+)?$/]
  ],
  graph:[
    ["In X -> Y -> Z, which vertex is ready immediately after removing X? ",/^Y$/i],
    ["If Z -> X is also present from the start, how many vertices can Kahn's algorithm remove? ",/^0$/]
  ],
  cooling:[
    ["With the same cooling rule, what is the difference from the room at minute 4 in C? ",/^4\.3750*$/],
    ["In a 30 C room, a part starts at 80 C. What is its temperature after one halving in C? ",/^55(?:\.0+)?$/]
  ]
};

export async function assess(trial,ask){
  summarize({trials:[trial]});
  if(trial.outcome!=="scene")throw Error("Show a delivered scene before assessment");
  let correct=0;
  for(const [prompt,answer] of items[trial.task]){
    const response=(await ask(prompt)).trim();
    if(!response)throw Error("Incomplete assessment");
    if(answer.test(response))correct++;
  }
  return {trial:trial.id,correct,total:items[trial.task].length};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const trial=JSON.parse(readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""));
  const io=createInterface({input:process.stdin,output:process.stderr});
  try{
    console.error("Enter just a letter or number. Leave blank to withdraw without saving a score.");
    console.log(JSON.stringify(await assess(trial,prompt=>io.question(prompt))));
  }finally{io.close();}
}
