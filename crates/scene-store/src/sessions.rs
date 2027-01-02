use crate::{Error, Profile, SceneStore};
use rusqlite::{params, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};

// A blank workspace is reusable. Never discard an explicitly named chat,
// a local scene, a draft or a background task, even without a transcript.
const BLANK: &str = "title IS NULL AND head_seq=0 AND draft='' AND work_draft=''
    AND NOT EXISTS(SELECT 1 FROM chat_message WHERE chat_message.session_id=session.session_id)
    AND NOT EXISTS(SELECT 1 FROM background_question WHERE background_question.session_id=session.session_id)";

impl SceneStore {
    /// A held explanation survives later follow-up turns and process restarts.
    pub fn playback(&self, session: &str) -> Result<Value, Error> {
        let current: Option<(String, i64, Option<String>, Option<String>)> = self
            .db
            .query_row(
                "SELECT turn_id,beat_no,focus_id,selection_json FROM playback_cursor WHERE session_id=?1",
                [session],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .optional()?;
        let (turn, held, focus, selection) = match current {
            Some((turn, beat, focus, json)) => {
                let selection = json
                    .map(|s| serde_json::from_str::<Value>(&s))
                    .transpose()?;
                (turn, Some(beat), focus, selection)
            }
            None => {
                let turn:Option<String>=self.db.query_row("SELECT turn_id FROM batch_receipt
                    WHERE session_id=?1 AND batch_id='beat-' || beat_no ORDER BY last_seq DESC LIMIT 1",
                    [session],|r|r.get(0)).optional()?;
                let Some(turn) = turn else {
                    return Ok(Value::Null);
                };
                (turn, None, None, None)
            }
        };
        let mut statement=self.db.prepare("SELECT b.beat_no,b.last_seq,
            (SELECT count(*) FROM batch_receipt s WHERE s.session_id=b.session_id AND s.last_seq<=b.last_seq)
            FROM batch_receipt b WHERE b.session_id=?1 AND b.turn_id=?2
            AND b.batch_id='beat-' || b.beat_no ORDER BY b.beat_no")?;
        let beats = statement
            .query_map(params![session, turn], |r| {
                Ok(json!({"ordinal":r.get::<_,i64>(0)?,
            "revision":r.get::<_,i64>(1)?,"save":r.get::<_,i64>(2)?}))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        let finished: bool = self.db.query_row(
            "SELECT EXISTS(SELECT 1 FROM chat_message WHERE session_id=?1
            AND turn_id=?2 AND role='assistant')",
            params![session, turn],
            |row| row.get(0),
        )?;
        Ok(
            json!({"turn":turn,"held":held,"focus":focus,"selection":selection,"beats":beats,"finished":finished}),
        )
    }

    pub fn continuation(&self, session: &str, turn: &str) -> Result<Value, Error> {
        let player = self.playback(session)?;
        if player["turn"] != turn || player["held"].is_null() || player["finished"] != false {
            return Err(Error::NotAdmitted);
        }
        let prompt: String = self.db.query_row(
            "SELECT body FROM chat_message WHERE session_id=?1 AND turn_id=?2 AND role='user'",
            params![session, turn],
            |r| r.get(0),
        )?;
        let mut stmt=self.db.prepare("SELECT receipt_json FROM batch_receipt WHERE session_id=?1 AND turn_id=?2 ORDER BY beat_no")?;
        let rows = stmt.query_map(params![session, turn], |r| r.get::<_, Vec<u8>>(0))?;
        let mut aliases = serde_json::Map::new();
        let mut count = 0;
        for row in rows {
            let receipt: Value = serde_json::from_slice(&row?)?;
            aliases.extend(
                receipt["refMap"]
                    .as_object()
                    .ok_or(Error::Integrity)?
                    .clone(),
            );
            count += 1;
        }
        Ok(
            json!({"originalPrompt":prompt,"nextOrdinal":count+1,"aliases":aliases,"heldBeat":player["held"]}),
        )
    }

    pub fn hold_beat(
        &self,
        session: &str,
        turn: &str,
        beat: i64,
        focus: Option<&str>,
    ) -> Result<(), Error> {
        if focus.is_some_and(|id| id.len() != 64 || !id.bytes().all(|b| b.is_ascii_hexdigit())) {
            return Err(Error::InvalidBeat);
        }
        self.require_change(self.db.execute("INSERT INTO playback_cursor(session_id,turn_id,beat_no,focus_id)
            SELECT session_id,turn_id,beat_no,?4 FROM batch_receipt WHERE session_id=?1 AND turn_id=?2
            AND beat_no=?3 AND batch_id='beat-' || beat_no
            ON CONFLICT(session_id) DO UPDATE SET turn_id=excluded.turn_id,beat_no=excluded.beat_no,
            focus_id=excluded.focus_id,selection_json=NULL",
            params![session,turn,beat,focus])?)
    }

    pub fn leave_playback(&self, session: &str) -> Result<(), Error> {
        self.db
            .execute("DELETE FROM playback_cursor WHERE session_id=?1", [session])?;
        Ok(())
    }
    pub fn remember_selection(
        &self,
        session: &str,
        revision: i64,
        focus: &str,
        selection: &Value,
        context: &Value,
    ) -> Result<(), Error> {
        let tx = self.db.unchecked_transaction()?;
        tx.execute("INSERT INTO playback_cursor(session_id,turn_id,beat_no,focus_id,selection_json)
            SELECT session_id,turn_id,beat_no,?3,?4 FROM batch_receipt
            WHERE session_id=?1 AND last_seq=?2 AND batch_id='beat-' || beat_no
            ON CONFLICT(session_id) DO UPDATE SET focus_id=excluded.focus_id,selection_json=excluded.selection_json
            WHERE playback_cursor.turn_id=excluded.turn_id AND playback_cursor.beat_no=excluded.beat_no",
            params![session,revision,focus,serde_json::to_string(selection)?])?;
        // Keep the verified hit for restored branches, separate from the reduced agent scope.
        tx.execute("INSERT INTO exploration_position(session_id,revision,focus_id,selection_json)
            SELECT session_id,head_seq,?3,?4 FROM session WHERE session_id=?1 AND head_seq=?2 AND status='active'
            AND EXISTS(SELECT 1 FROM exploration WHERE parent=?1 OR child=?1)
            ON CONFLICT(session_id) DO UPDATE SET focus_id=excluded.focus_id,selection_json=excluded.selection_json,
            sample_json=CASE WHEN revision=excluded.revision THEN sample_json END,revision=excluded.revision",
            params![session,revision,focus,serde_json::to_string(context)?])?;
        tx.commit()?;
        Ok(())
    }
    pub fn clear_reference(&self, session: &str, revision: i64) -> Result<(), Error> {
        let tx = self.db.unchecked_transaction()?;
        if !tx.query_row("SELECT EXISTS(SELECT 1 FROM session WHERE session_id=?1 AND head_seq=?2 AND status='active')",
            params![session, revision], |row| row.get::<_, bool>(0))? {
            return Err(Error::NotAdmitted);
        }
        tx.execute("UPDATE exploration_position SET selection_json=NULL WHERE session_id=?1 AND revision=?2",params![session,revision])?;
        tx.execute(
            "UPDATE playback_cursor SET selection_json=NULL WHERE session_id=?1",
            [session],
        )?;
        tx.commit()?;
        Ok(())
    }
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

    pub fn projects(&self, session: &str) -> Result<Value, Error> {
        let current: Option<String> = self.db.query_row(
            "SELECT project_id FROM session WHERE session_id=?1 AND status='active'",
            [session],
            |r| r.get(0),
        )?;
        let mut stmt = self.db.prepare(
            "SELECT project_id,name,provider_allowed FROM project ORDER BY name COLLATE NOCASE",
        )?;
        let projects = stmt.query_map([], |r| Ok(json!({
            "id":r.get::<_,String>(0)?, "name":r.get::<_,String>(1)?, "allowed":r.get::<_,bool>(2)?
        })))?.collect::<Result<Vec<_>,_>>()?;
        Ok(json!({"current":current, "projects":projects}))
    }

    pub fn create_project(&mut self, session: &str, id: &str, name: &str) -> Result<(), Error> {
        let name = name.trim();
        if name.is_empty() || name.chars().count() > 100 || name.chars().any(char::is_control) {
            return Err(Error::InvalidBeat);
        }
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute(
            "INSERT INTO project(project_id,name) VALUES(?1,?2)",
            params![id, name],
        )?;
        if tx.execute(
            "UPDATE session SET project_id=?1 WHERE session_id=?2 AND status='active'",
            params![id, session],
        )? != 1
        {
            return Err(Error::NotAdmitted);
        }
        tx.commit()?;
        Ok(())
    }

    pub fn move_chat(&self, session: &str, project: Option<&str>) -> Result<(), Error> {
        self.require_change(self.db.execute(
            "UPDATE session SET project_id=?1 WHERE session_id=?2 AND status='active'",
            params![project, session],
        )?)
    }

    pub fn allow_provider(&self, session: &str, project: &str, allowed: bool) -> Result<(), Error> {
        self.require_change(self.db.execute(
            "UPDATE project SET provider_allowed=?1 WHERE project_id=?2 AND EXISTS(
                SELECT 1 FROM session WHERE session_id=?3 AND status='active' AND project_id=?2)",
            params![allowed, project, session],
        )?)
    }

    pub fn provider_allowed(&self, session: &str) -> Result<bool, Error> {
        Ok(self.db.query_row(
            "SELECT project_id IS NULL OR EXISTS(
            SELECT 1 FROM project p WHERE p.project_id=s.project_id AND p.provider_allowed=1)
            FROM session s WHERE session_id=?1 AND status='active'",
            [session],
            |r| r.get(0),
        )?)
    }

    pub fn blank_chat(&self, current: &str) -> Result<Option<String>, Error> {
        Ok(self.db.query_row(&format!(
            "SELECT session_id FROM session WHERE status IN ('active','history') AND {BLANK}
             AND project_id IS (SELECT project_id FROM session WHERE session_id=?1 AND status='active')
             ORDER BY status='active' DESC,last_active_wall DESC,session_id LIMIT 1"),
            [current], |row| row.get(0)).optional()?)
    }

    pub fn chats(&self, query: &str, offset: u32) -> Result<Vec<Value>, Error> {
        let mut stmt=self.db.prepare(&format!("SELECT session_id,coalesce(title,'New chat'),status,head_seq,
            (SELECT name FROM project WHERE project.project_id=session.project_id),
            (SELECT status FROM background_question q WHERE q.session_id=session.session_id
             ORDER BY created_wall DESC,task_id LIMIT 1),
            length(draft)>0 OR length(work_draft)>0, ({BLANK}) AS blank
            FROM session WHERE (status!='history' OR NOT blank)
            AND (instr(lower(coalesce(title,'New chat')),lower(?1))>0
            OR project_id IN (SELECT project_id FROM project WHERE instr(lower(name),lower(?1))>0)
            OR EXISTS(SELECT 1 FROM chat_message m WHERE m.session_id=session.session_id
                AND m.role IN ('user','assistant') AND instr(lower(m.body),lower(?1))>0)
            OR EXISTS(SELECT 1 FROM background_question q WHERE q.session_id=session.session_id
                AND instr(lower(q.prompt),lower(?1))>0))
            ORDER BY status='active' DESC,status='archived',last_active_wall DESC, session_id LIMIT 50 OFFSET ?2"))?;
        let rows=stmt.query_map(params![query,offset],|r| Ok(json!({"id":r.get::<_,String>(0)?,
            "title":r.get::<_,String>(1)?,"status":r.get::<_,String>(2)?,"revision":r.get::<_,i64>(3)?,
            "project":r.get::<_,Option<String>>(4)?,"task":r.get::<_,Option<String>>(5)?,"hasDraft":r.get::<_,bool>(6)?,
            "blank":r.get::<_,bool>(7)?})))?;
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
        self.persist_message(id, turn, role, body, revision, body)
    }

    /// Keep the source record in the transcript. Only consume the exact
    /// pre-research draft when the supplied envelope matches the question.
    pub fn record_prompt(
        &mut self,
        id: &str,
        turn: &str,
        body: &str,
        original: Option<&str>,
        revision: i64,
    ) -> Result<(), Error> {
        if let Some(draft) = original {
            let question = draft.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}');
            let sources = body
                .strip_prefix(question)
                .and_then(|rest| rest.strip_prefix("\n\nVisual sources v2\n"))
                .ok_or(Error::InvalidBeat)?;
            let lines = sources.split('\n');
            if question.is_empty()
                || draft.encode_utf16().count() > 4096
                || !matches!(lines.clone().count(), 2 | 4)
                || lines.enumerate().any(|(i, line)| {
                    line.trim().is_empty()
                        || line.encode_utf16().count() > if i % 2 == 0 { 240 } else { 300 }
                        || line.chars().any(|ch| {
                            matches!(ch, '\u{0}'..='\u{1f}' | '\u{7f}' |
                            '\u{2028}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
                        })
                })
            {
                return Err(Error::InvalidBeat);
            }
        }
        self.persist_message(id, turn, "user", body, revision, original.unwrap_or(body))
    }

    fn persist_message(
        &mut self,
        id: &str,
        turn: &str,
        role: &str,
        body: &str,
        revision: i64,
        draft: &str,
    ) -> Result<(), Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute("INSERT INTO chat_message(session_id,turn_id,role,body,revision) VALUES(?1,?2,?3,?4,?5)",
            params![id,turn,role,body,revision])?;
        if role == "user" {
            // A restart after admission must not offer to send the same
            // message again. Preserve edits made while the turn was opening.
            tx.execute(
                "UPDATE session SET title=coalesce(title,substr(trim(?2),1,60)),
                draft=CASE WHEN draft=?2 THEN '' ELSE draft END WHERE session_id=?1",
                params![id, draft],
            )?;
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
        Ok(self.db.query_row(&format!("SELECT session_id FROM session WHERE status='history' AND NOT ({BLANK}) ORDER BY last_active_wall DESC,session_id LIMIT 1"),[],|r|r.get(0)).optional()?)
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
        self.switch_session(from, to, fresh, archive, wall, None)
    }

    pub fn switch_session(
        &mut self,
        from: &str,
        to: &Profile,
        fresh: bool,
        archive: bool,
        wall: i64,
        exploration: Option<&crate::Exploration>,
    ) -> Result<(), Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        if tx.execute("UPDATE session SET status=?2,last_active_wall=?3 WHERE session_id=?1 AND status='active'",
            params![from,if archive {"archived"} else {"history"},wall])?!=1{return Err(Error::NotAdmitted)}
        if fresh {
            tx.execute("INSERT INTO session(session_id,status,created_wall,last_active_wall,schema_version,project_id)
                SELECT ?1,'active',?2,?2,1,project_id FROM session WHERE session_id=?3",
                params![to.session_id,wall,from])?;
        }else if tx.execute("UPDATE session SET status='active',last_active_wall=?2 WHERE session_id=?1 AND status='history' AND head_seq=?3",
            params![to.session_id,wall,to.head])?!=1{return Err(Error::NotAdmitted)}
        if let Some(point) = exploration {
            point.link(&tx, from, &to.session_id, fresh)?;
        }
        tx.commit()?;
        Ok(())
    }
}
