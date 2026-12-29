import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";

// A skill is a text contribution, never an instruction to grant capabilities.
// Rebuild the manifest locally so project hooks, MCP config, scripts and
// permission settings cannot hitch a ride with the selected markdown.
export function stageSkill(dir:string,skill:{name:string;text:string}){
  if(!/^[a-z][a-z0-9-]{0,48}$/.test(skill.name) || typeof skill.text!=="string" || skill.text.length>12000)
    throw Error("Invalid skill");
  const body=skill.text.replace(/^\uFEFF/,"").replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,"").trim();
  if(!body || /(^|\n)\s*!|!\s*\x60|\x00/.test(body))throw Error("Only plain skill instructions are supported");
  const path=join(dir,"dyui-skill-plugin");
  mkdirSync(join(path,".claude-plugin"),{recursive:true});
  mkdirSync(join(path,"skills",skill.name),{recursive:true});
  writeFileSync(join(path,".claude-plugin","plugin.json"),JSON.stringify({name:"dyui",version:"1.0.0"}),{flag:"wx"});
  writeFileSync(join(path,"skills",skill.name,"SKILL.md"),[
    "---","name: "+skill.name,"description: User selected project guidance for this request.","---",body
  ].join("\n"),{flag:"wx"});
  return {path,name:"dyui:"+skill.name};
}

type PluginFile={kind:"commands"|"agents"|"skills";id:string;text:string};
export function stagePlugin(dir:string,bundle:{name:string;files:PluginFile[]}){
  const valid=(name:string)=>/^[a-z][a-z0-9-]{0,38}$/.test(name);
  if(!valid(bundle.name) || bundle.files.length>12)throw Error("Invalid plugin");
  const path=join(dir,"project-plugin");
  const skills:string[]=[],agents:Record<string,string>={};
  mkdirSync(join(path,".claude-plugin"),{recursive:true});
  writeFileSync(join(path,".claude-plugin","plugin.json"),JSON.stringify({name:bundle.name,version:"1.0.0"}),{flag:"wx"});
  for(const file of bundle.files){
    if(!valid(file.id) || file.text.length>12000)throw Error("Invalid contribution");
    const body=file.text.replace(/^\uFEFF/,"").replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,"").trim();
    if(!body || /(^|\n)\s*!|!\s*\x60|\x00/.test(body))throw Error("Unsupported plugin syntax");
    if(file.kind==="agents"){
      agents[bundle.name+"-"+file.id]=body;
      continue;
    }
    // Commands become namespaced skills so they cannot run project scripts.
    const target=join(path,"skills",file.id);
    mkdirSync(target,{recursive:true});
    writeFileSync(join(target,"SKILL.md"),["---","name: "+file.id,"description: Project "+file.kind+" guidance for "+file.id+".","---",body].join("\n"),{flag:"wx"});
    skills.push(bundle.name+":"+file.id);
  }
  return {path,skills,agents};
}
