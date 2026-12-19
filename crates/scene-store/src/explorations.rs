use crate::{Error, SceneStore};
use rusqlite::{params, OptionalExtension, Transaction};
use serde_json::{json, Value};

/// Created by the native host from the admitted view. The renderer supplies
/// only the playback sample and the identity of the focused object.
pub struct Exploration {
    pub revision: i64,
    pub focus: Option<String>,
    pub selection: Option<Value>,
    pub sample: Option<Value>,
    pub anchor: Option<Value>,
}

impl Exploration {
    pub(crate) fn link(
        &self,
        tx: &Transaction,
        from: &str,
        to: &str,
        fresh: bool,
    ) -> Result<(), Error> {
        if fresh != self.anchor.is_some() {
            return Err(Error::NotAdmitted);
        }
        let written=tx.execute("INSERT OR REPLACE INTO exploration_position
            (session_id,revision,focus_id,selection_json,sample_json)
            SELECT session_id,head_seq,?3,?4,?5 FROM session WHERE session_id=?1 AND head_seq=?2 AND status='history'",
            params![from,self.revision,self.focus,self.selection.as_ref().map(Value::to_string),self.sample.as_ref().map(Value::to_string)])?;
        if written != 1 {
            return Err(Error::NotAdmitted);
        }
        if let Some(anchor) = &self.anchor {
            tx.execute(
                "INSERT INTO exploration(child,parent,parent_seq,anchor_json) VALUES (?1,?2,?3,?4)",
                params![to, from, self.revision, anchor.to_string()],
            )?;
            // This is immutable context, never a writable reference into the parent.
            let excerpt = anchor["excerpt"].as_str().ok_or(Error::NotAdmitted)?;
            let topic = anchor["topic"].as_str().unwrap_or_default();
            let body = format!("Exploring a saved scene: {topic}\nSelected detail: {excerpt}");
            tx.execute("INSERT INTO chat_message(session_id,turn_id,role,body,revision) VALUES(?1,?1,'tool',?2,0)",params![to,body])?;
        }
        Ok(())
    }
}

impl SceneStore {
    pub fn branch_context(&self, session: &str) -> Result<Option<String>, Error> {
        Ok(self.db.query_row(
            "SELECT body FROM chat_message WHERE session_id=?1 AND turn_id=?1 AND revision=0 AND role='tool'
             AND EXISTS(SELECT 1 FROM exploration WHERE child=?1) ORDER BY message_id LIMIT 1",
            [session], |row| row.get(0),
        ).optional()?)
    }

    pub fn exploration(&self, session: &str) -> Result<Value, Error> {
        let mut path=self.db.prepare("WITH RECURSIVE trail(id,depth) AS (
          SELECT ?1,0 UNION ALL SELECT parent,depth+1 FROM exploration JOIN trail ON child=trail.id
        ) SELECT s.session_id,s.title,s.status,e.anchor_json,e.parent_seq
          FROM trail JOIN session s ON s.session_id=trail.id LEFT JOIN exploration e ON e.child=s.session_id
          ORDER BY depth DESC")?;
        let mut rows = path.query([session])?;
        let mut trail = Vec::new();
        while let Some(r) = rows.next()? {
            let anchor = r
                .get::<_, Option<String>>(3)?
                .map(|v| serde_json::from_str::<Value>(&v))
                .transpose()?;
            let title = r.get::<_, Option<String>>(1)?.unwrap_or_else(|| {
                anchor
                    .as_ref()
                    .and_then(|a| a["excerpt"].as_str())
                    .unwrap_or("Original scene")
                    .to_owned()
            });
            trail.push(json!({"id":r.get::<_,String>(0)?,"title":title,"archived":r.get::<_,String>(2)?=="archived",
                "parentRevision":r.get::<_,Option<i64>>(4)?,"detail":anchor.map(|a|a["excerpt"].clone())}));
        }
        let mut query = self.db.prepare(
            "SELECT s.session_id,s.title,e.anchor_json FROM exploration e
            JOIN session s ON s.session_id=e.child WHERE e.parent=?1 AND s.status='history'
            ORDER BY s.last_active_wall DESC,s.session_id",
        )?;
        let mut children = Vec::new();
        let mut rows = query.query([session])?;
        while let Some(row) = rows.next()? {
            let anchor: Value = serde_json::from_str(&row.get::<_, String>(2)?)?;
            children.push(
                json!({"id":row.get::<_,String>(0)?,"title":row.get::<_,Option<String>>(1)?
                .unwrap_or_else(||anchor["excerpt"].as_str().unwrap_or("Exploration").to_owned())}),
            );
        }
        let point = self
            .db
            .query_row(
                "SELECT focus_id,selection_json,sample_json FROM exploration_position p
            JOIN session s USING(session_id) WHERE p.session_id=?1 AND p.revision=s.head_seq",
                [session],
                |r| {
                    Ok((
                        r.get::<_, Option<String>>(0)?,
                        r.get::<_, Option<String>>(1)?,
                        r.get::<_, Option<String>>(2)?,
                    ))
                },
            )
            .optional()?;
        let mut result = json!({"trail":trail,"children":children});
        if let Some((focus, selection, sample)) = point {
            result["focus"] = json!(focus);
            for (key, raw) in [("selection", selection), ("sample", sample)] {
                if let Some(v) = raw {
                    result[key] = serde_json::from_str(&v)?;
                }
            }
        }
        Ok(result)
    }

    pub fn save_sample(&self, session: &str, revision: i64, sample: &Value) -> Result<(), Error> {
        let changed=self.db.execute("INSERT INTO exploration_position(session_id,revision,sample_json)
            SELECT session_id,head_seq,?3 FROM session WHERE session_id=?1 AND head_seq=?2 AND status='active'
            ON CONFLICT(session_id) DO UPDATE SET sample_json=excluded.sample_json,revision=excluded.revision,
            focus_id=CASE WHEN revision=excluded.revision THEN focus_id END,
            selection_json=CASE WHEN revision=excluded.revision THEN selection_json END",
            params![session,revision,sample.to_string()])?;
        if changed != 1 {
            return Err(Error::NotAdmitted);
        }
        Ok(())
    }
}
