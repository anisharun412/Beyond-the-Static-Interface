use crate::{Error, Profile, SceneStore};
use rusqlite::{params, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};

impl SceneStore {
    pub fn session_profile(&self, id: &str) -> Result<Profile, Error> {
        Ok(self.db.query_row(
            "SELECT head_seq,coalesce(active_ms,0) FROM session s
            LEFT JOIN event e ON e.session_id=s.session_id AND e.seq=s.head_seq
            WHERE s.session_id=?1 AND s.status!='archived'",
            [id],
            |r| {
                Ok(Profile {
                    session_id: id.to_owned(),
                    head: r.get(0)?,
                    active_ms: r.get(1)?,
                })
            },
        )?)
    }

    pub fn draft(&self, id: &str) -> Result<(String, String), Error> {
        Ok(self.db.query_row(
            "SELECT draft,draft_mode FROM session WHERE session_id=?1",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?)
    }

    pub fn save_draft(&self, id: &str, draft: &str, mode: &str) -> Result<(), Error> {
        if draft.encode_utf16().count() > 8192 || !matches!(mode, "prompt" | "text" | "flow") {
            return Err(Error::InvalidBeat);
        }
        self.require_change(self.db.execute(
            "UPDATE session SET draft=?2,draft_mode=?3 WHERE session_id=?1 AND status='active'",
            params![id, draft, mode],
        )?)
    }

    fn require_change(&self, changed: usize) -> Result<(), Error> {
        if changed == 1 {
            Ok(())
        } else {
            Err(Error::NotAdmitted)
        }
    }

    pub fn chats(&self, query: &str, offset: u32) -> Result<Vec<Value>, Error> {
        let mut stmt=self.db.prepare("SELECT session_id,coalesce(title,'New chat'),status,head_seq
            FROM session WHERE instr(lower(coalesce(title,'New chat')),lower(?1))>0
            ORDER BY status='active' DESC,status='archived',last_active_wall DESC, session_id LIMIT 50 OFFSET ?2")?;
        let rows=stmt.query_map(params![query,offset],|r| Ok(json!({"id":r.get::<_,String>(0)?,
            "title":r.get::<_,String>(1)?,"status":r.get::<_,String>(2)?,"revision":r.get::<_,i64>(3)?})))?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    pub fn recent_messages(&self, id: &str, before: Option<i64>) -> Result<Vec<Value>, Error> {
        let mut stmt = self.db.prepare(
            "SELECT message_id,role,body,revision FROM chat_message
            WHERE session_id=?1 AND message_id<?2 ORDER BY message_id DESC LIMIT 32",
        )?;
        let rows=stmt.query_map(params![id,before.unwrap_or(i64::MAX)],|r| Ok(json!({"id":r.get::<_,i64>(0)?,
            "role":r.get::<_,String>(1)?,"body":r.get::<_,String>(2)?,"revision":r.get::<_,i64>(3)?})))?;
        let mut values = rows.collect::<Result<Vec<_>, _>>()?;
        values.reverse();
        Ok(values)
    }

    pub fn record_message(
        &mut self,
        id: &str,
        turn: &str,
        role: &str,
        body: &str,
        revision: i64,
    ) -> Result<(), Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute("INSERT INTO chat_message(session_id,turn_id,role,body,revision) VALUES(?1,?2,?3,?4,?5)",
            params![id,turn,role,body,revision])?;
        if role == "user" {
            tx.execute("UPDATE session SET title=substr(trim(?2),1,60) WHERE session_id=?1 AND title IS NULL",params![id,body])?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn rename_chat(&self, id: &str, title: &str) -> Result<(), Error> {
        let title = title.trim();
        if title.is_empty() || title.chars().count() > 100 {
            return Err(Error::InvalidBeat);
        }
        self.require_change(self.db.execute(
            "UPDATE session SET title=?2 WHERE session_id=?1",
            params![id, title],
        )?)
    }

    pub fn set_archived(&self, id: &str, archived: bool) -> Result<(), Error> {
        let (to, from) = if archived {
            ("archived", "history")
        } else {
            ("history", "archived")
        };
        self.require_change(self.db.execute(
            "UPDATE session SET status=?2 WHERE session_id=?1 AND status=?3",
            params![id, to, from],
        )?)
    }

    pub fn latest_history(&self) -> Result<Option<String>, Error> {
        Ok(self.db.query_row("SELECT session_id FROM session WHERE status='history' ORDER BY last_active_wall DESC,session_id LIMIT 1",[],|r|r.get(0)).optional()?)
    }

    /// Change both statuses together after the caller has verified the destination fold.
    pub fn switch_chat(
        &mut self,
        from: &str,
        to: &Profile,
        fresh: bool,
        archive: bool,
        wall: i64,
    ) -> Result<(), Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        if tx.execute("UPDATE session SET status=?2,last_active_wall=?3 WHERE session_id=?1 AND status='active'",
            params![from,if archive {"archived"} else {"history"},wall])?!=1{return Err(Error::NotAdmitted)}
        if fresh {
            tx.execute("INSERT INTO session(session_id,status,created_wall,last_active_wall,schema_version) VALUES(?1,'active',?2,?2,1)",
                params![to.session_id,wall])?;
        }else if tx.execute("UPDATE session SET status='active',last_active_wall=?2 WHERE session_id=?1 AND status='history' AND head_seq=?3",
            params![to.session_id,wall,to.head])?!=1{return Err(Error::NotAdmitted)}
        tx.commit()?;
        Ok(())
    }
}
