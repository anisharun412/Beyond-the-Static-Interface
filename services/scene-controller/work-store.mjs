import {DatabaseSync} from "node:sqlite";
import {createHash,randomUUID} from "node:crypto";

export function openWorkStore(file,scope){
  const db=new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=4000;PRAGMA foreign_keys=ON;"+
    "CREATE TABLE IF NOT EXISTS work(id TEXT PRIMARY KEY, scope TEXT, title TEXT, touched INTEGER);"+
    "CREATE INDEX IF NOT EXISTS work_scope ON work(scope,touched);"+
    "CREATE TABLE IF NOT EXISTS work_label(session TEXT PRIMARY KEY REFERENCES work(id), tag TEXT NOT NULL, archived INTEGER NOT NULL CHECK(archived IN (0,1)));"+
    "CREATE TABLE IF NOT EXISTS transcript(session TEXT REFERENCES work(id), sub TEXT, entry TEXT);"+
    "CREATE INDEX IF NOT EXISTS transcript_session ON transcript(session,sub);"+
    "CREATE TABLE IF NOT EXISTS exchange(session TEXT REFERENCES work(id), prompt TEXT, answer TEXT);"+
    "CREATE TABLE IF NOT EXISTS checkpoint(session TEXT REFERENCES work(id), data TEXT, applied INTEGER);"+
    "CREATE INDEX IF NOT EXISTS checkpoint_session ON checkpoint(session);"+
    "CREATE TABLE IF NOT EXISTS work_plan(session TEXT PRIMARY KEY REFERENCES work(id), tasks TEXT NOT NULL);"+
    "CREATE TABLE IF NOT EXISTS work_task(id TEXT PRIMARY KEY,session TEXT NOT NULL REFERENCES work(id),title TEXT NOT NULL,done INTEGER NOT NULL);"+
    "CREATE INDEX IF NOT EXISTS task_session ON work_task(session);"+
    "CREATE TABLE IF NOT EXISTS specialist_event(session TEXT NOT NULL REFERENCES work(id),data TEXT NOT NULL);"+
    "CREATE INDEX IF NOT EXISTS specialist_session ON specialist_event(session);");
  const owner=createHash("sha256").update(JSON.stringify(scope)).digest("hex");
  const many=(sql,...args)=>db.prepare(sql).all(...args);
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const transaction=fn=>{
    db.exec("BEGIN IMMEDIATE");
    try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}
  };
  // This SessionStore uses SQLite instead of the CLI's per-directory JSONL
  // index. Keep private organizational data out of the model transcript.
  const sessions=(search="",selected=null)=>{
    if(typeof search!=="string" || search.length>120)throw Error("metadata");
    return many("SELECT id,title,touched,COALESCE(tag,'') tag,COALESCE(archived,0) archived "+
      "FROM work LEFT JOIN work_label ON work.id=work_label.session "+
      "WHERE scope=? AND (id=? OR instr(lower(title || ' ' || COALESCE(tag,'')),lower(?))>0) "+
      "ORDER BY (id=?) DESC,archived,touched DESC LIMIT 100",owner,selected,search.trim(),selected);
  };
  function select(id,prompt){
    if(!id && prompt){
      id=randomUUID();
      run("INSERT INTO work VALUES(?,?,?,?)",id,owner,prompt.trim().replace(/\s+/g," ").slice(0,80),Date.now());
    }
    if(!one("SELECT 1 FROM work WHERE scope=? AND id=?",owner,id))throw Error("scope");
    const archived=()=>!!one("SELECT 1 FROM work_label WHERE session=? AND archived=1",id);
    if(prompt && archived())throw Error("archived");
    const latest=()=>one("SELECT rowid AS id,data FROM checkpoint WHERE session=? AND applied=1 ORDER BY rowid DESC LIMIT 1",id);
    const tasks=()=>many("SELECT id,title,done FROM work_task WHERE session=? ORDER BY rowid",id);
    const status=n=>n===1?"Applied":n===-1?"Undone":"Unconfirmed";
    return {
      plan(text){
        if(typeof text!=="string" || text.length>8192 || text && (text.split("\n").length>32 ||
          text.split("\n").some(t=>!/^(pending|completed|in_progress) · .{1,120}$/u.test(t))))throw Error("task");
        run("INSERT OR REPLACE INTO work_plan VALUES(?,?)",id,text);
      },
      task(change){
        if(archived())throw Error("archived");
        const title=change?.title?.trim();
        if(change?.action==="add" && title && title.length<=160 && !/[\x00-\x1f]/.test(title) && tasks().length<64)
          run("INSERT INTO work_task VALUES(?,?,?,0)",randomUUID(),id,title);
        else if(change?.action==="toggle" || change?.action==="remove"){
          const sql=change.action==="toggle"?"UPDATE work_task SET done=1-done":"DELETE FROM work_task";
          if(!run(sql+" WHERE session=? AND id=?",id,change.id).changes)throw Error("task");
        }else throw Error("task");
      },
      specialist(event){
        transaction(()=>{
          run("INSERT INTO specialist_event VALUES(?,?)",id,JSON.stringify(event));
          run("DELETE FROM specialist_event WHERE session=? AND rowid NOT IN (SELECT rowid FROM specialist_event WHERE session=? ORDER BY rowid DESC LIMIT 100)",id,id);
        });
      },
      review(key){
        const row=one("SELECT data,applied FROM checkpoint WHERE session=? AND rowid=?",id,key);
        if(!row)throw Error("scope");
        const {path,before,after,files}=JSON.parse(row.data);
        return files?{path,files,status:status(row.applied)}:{path,before,after,status:status(row.applied)};
      },
      id, resume:!!one("SELECT 1 FROM transcript WHERE session=? AND sub=''",id),
      lastEdit(){
        const row=one("SELECT data,applied FROM checkpoint WHERE session=? ORDER BY rowid DESC LIMIT 1",id);
        if(!row)return;
        return {path:JSON.parse(row.data).path,status:row.applied===1?"applied":row.applied===-1?"undone":"inactive"};
      },
      organize({title,tag,archived}){
        if(typeof title!=="string" || !title.trim() || title.length>120 ||
          typeof tag!=="string" || tag.length>40 || typeof archived!=="boolean" ||
          /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(title+tag))throw Error("metadata");
        transaction(()=>{
          run("UPDATE work SET title=?,touched=? WHERE id=? AND scope=?",title.trim(),Date.now(),id,owner);
          run("INSERT INTO work_label VALUES(?,?,?) ON CONFLICT(session) DO UPDATE SET tag=excluded.tag,archived=excluded.archived",
            id,tag.trim(),Number(archived));
        });
      },
      history:search=>({sessions:sessions(search,id),id,turns:many("SELECT prompt,answer FROM exchange WHERE session=? ORDER BY rowid DESC LIMIT 30",id).reverse(),
        tasks:tasks(),plan:one("SELECT tasks FROM work_plan WHERE session=?",id)?.tasks??"",
        agents:many("SELECT data FROM specialist_event WHERE session=? ORDER BY rowid",id).map(r=>JSON.parse(r.data)),
        changes:many("SELECT rowid AS key,data,applied FROM checkpoint WHERE session=? ORDER BY rowid DESC LIMIT 100",id)
          .map(({key,data,applied})=>({key,path:JSON.parse(data).path,status:status(applied)})),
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
        if(archived())throw Error("archived");
        const row=latest();
        if(!row || JSON.parse(row.data).path!==path)throw Error("changed");
        // Confirm while apply() can still restore the affected files. Zero
        // remains reserved for an unconfirmed write or pre-0.16.2 rollback.
        try{
          tools.undo(JSON.parse(row.data),()=>{
            if(!run("UPDATE checkpoint SET applied=-1 WHERE session=? AND rowid=? AND applied=1",id,row.id).changes)
              throw Error("changed");
          });
        }catch(e){throw Error(e.message==="rollback"?"rollback":"changed");}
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
