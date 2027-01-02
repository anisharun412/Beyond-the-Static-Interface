import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {report,validateRecord} from "./pilot-report.mjs";
export {report,validateRecord};

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const inputs=process.argv.slice(2).map((f,i)=>{
      try{return validateRecord(JSON.parse(readFileSync(f,"utf8").replace(/^\uFEFF/,"")));}
      catch{throw Error("Input "+(i+1)+" is unreadable or does not match the completed pilot protocol.");}
    });
    console.log(JSON.stringify(report(inputs),null,2));
  }catch(error){
    console.error(error.message);
    process.exitCode=1;
  }
}
