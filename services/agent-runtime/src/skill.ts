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
