import {DatabaseSync} from "node:sqlite";
import {createHash,randomUUID} from "node:crypto";

export function openWorkStore(file,scope){
  const db=new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=4000;PRAGMA foreign_keys=ON;"+
    "CREATE TABLE IF NOT EXISTS work(id TEXT PRIMARY KEY, scope TEXT, title TEXT, touched INTEGER);"+
    "CREATE INDEX IF NOT EXISTS work_scope ON work(scope,touched);"+
    "CREATE TABLE IF NOT EXISTS transcript(session TEXT REFERENCES work(id), sub TEXT, entry TEXT);"+
    "CREATE INDEX IF NOT EXISTS transcript_session ON transcript(session,sub);"+
    "CREATE TABLE IF NOT EXISTS exchange(session TEXT REFERENCES work(id), prompt TEXT, answer TEXT);"+
    "CREATE TABLE IF NOT EXISTS checkpoint(session TEXT REFERENCES work(id), data TEXT, applied INTEGER);");
  const owner=createHash("sha256").update(JSON.stringify(scope)).digest("hex");
  const many=(sql,...args)=>db.prepare(sql).all(...args);
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const transaction=fn=>{
    db.exec("BEGIN IMMEDIATE");
    try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}
  };
  const sessions=()=>many("SELECT id,title,touched FROM work WHERE scope=? ORDER BY touched DESC LIMIT 100",owner);
  function select(id,prompt){
    if(!id && prompt){
      id=randomUUID();
      run("INSERT INTO work VALUES(?,?,?,?)",id,owner,prompt.slice(0,80),Date.now());
    }
    if(!one("SELECT 1 FROM work WHERE scope=? AND id=?",owner,id))throw Error("scope");
    const latest=()=>one("SELECT rowid AS id,data FROM checkpoint WHERE session=? AND applied=1 ORDER BY rowid DESC LIMIT 1",id);
    return {
      id, resume:!!one("SELECT 1 FROM transcript WHERE session=? AND sub=''",id),
      history:()=>({sessions:sessions(),id,turns:many("SELECT prompt,answer FROM exchange WHERE session=? ORDER BY rowid DESC LIMIT 30",id).reverse(),
        undo:latest()?JSON.parse(latest().data).path:null}),
      mirror({op,subpath="",entries}){
        if(typeof subpath!=="string" || subpath.length>200 || /[\\:]|\.\.|^\//.test(subpath))throw Error("scope");
        if(op==="list")return many("SELECT DISTINCT sub FROM transcript WHERE session=? AND sub<>''",id).map(r=>r.sub);
        if(op==="load"){
          const rows=many("SELECT entry FROM transcript WHERE session=? AND sub=? ORDER BY rowid",id,subpath);
          if(rows.reduce((n,r)=>n+Buffer.byteLength(r.entry),0)>750000)throw Error("capacity");
          return rows.length?rows.map(r=>JSON.parse(r.entry)):null;
        }
        if(op!=="append" || !Array.isArray(entries))throw Error("scope");
        transaction(()=>{for(const e of entries)run("INSERT INTO transcript VALUES(?,?,?)",id,subpath,JSON.stringify(e));});
      },
      checkpoint(data){
        const row=run("INSERT INTO checkpoint VALUES(?,?,0)",id,JSON.stringify(data));
        return ()=>run("UPDATE checkpoint SET applied=1 WHERE rowid=?",row.lastInsertRowid);
      },
      undo(tools,path){
        const row=latest();
        if(!row || JSON.parse(row.data).path!==path)throw Error("changed");
        try{tools.undo(JSON.parse(row.data));}catch{throw Error("changed");}
        run("UPDATE checkpoint SET applied=0 WHERE rowid=?",row.id);
      },
      complete(prompt,answer,parent){
        transaction(()=>{
          if(parent){
            if(parent===id || !one("SELECT 1 FROM work WHERE scope=? AND id=?",owner,parent))throw Error("scope");
            run("INSERT INTO exchange SELECT ?,prompt,answer FROM exchange WHERE session=? ORDER BY rowid",id,parent);
          }
          run("INSERT INTO exchange VALUES(?,?,?)",id,prompt,answer);
          run("UPDATE work SET touched=? WHERE id=?",Date.now(),id);
        });
      }
    };
  }
  return {select,sessions,close:()=>db.close()};
}
