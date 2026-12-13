use crate::{Error, SceneStore};
use rusqlite::params;
use serde_json::{json, Value};

impl SceneStore {
    pub fn work_draft(&self, session: &str) -> Result<String, Error> {
        Ok(self.db.query_row(
            "SELECT work_draft FROM session WHERE session_id=?1",
            [session],
            |row| row.get(0),
        )?)
    }

    pub fn save_work_draft(&self, session: &str, prompt: &str) -> Result<(), Error> {
        if prompt.encode_utf16().count() > 4096 {
            return Err(Error::InvalidBeat);
        }
        if self.db.execute(
            "UPDATE session SET work_draft=?2 WHERE session_id=?1 AND status='active'",
            params![session, prompt],
        )? != 1
        {
            return Err(Error::NotAdmitted);
        }
        Ok(())
    }

    pub fn interrupt_unfinished_questions(&self) -> Result<(), Error> {
        self.db.execute(
            "UPDATE background_question SET status='interrupted' WHERE status='running'",
            [],
        )?;
        Ok(())
    }

    pub fn start_question(
        &mut self,
        session: &str,
        task: &str,
        prompt: &str,
        revision: i64,
        wall: i64,
    ) -> Result<(), Error> {
        if prompt.trim().is_empty()
            || prompt.encode_utf16().count() > 4096
            || !self.provider_allowed(session)?
        {
            return Err(Error::NotAdmitted);
        }
        let tx = self.db.transaction()?;
        let written = tx.execute("INSERT INTO background_question(task_id,session_id,project_id,revision,prompt,status,created_wall)
            SELECT ?1,session_id,project_id,head_seq,?2,'running',?3 FROM session
            WHERE session_id=?4 AND head_seq=?5 AND status='active'",params![task,prompt,wall,session,revision])?;
        if written != 1 {
            return Err(Error::NotAdmitted);
        }
        tx.execute(
            "UPDATE session SET work_draft=CASE WHEN work_draft=?2 THEN '' ELSE work_draft END,
             title=coalesce(title,substr(trim(?2),1,60)) WHERE session_id=?1",
            params![session, prompt],
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn questions(&self, session: &str) -> Result<Value, Error> {
        let mut statement = self.db.prepare(
            "SELECT task_id,prompt,status,result,revision FROM background_question
            WHERE session_id=?1 ORDER BY created_wall DESC,task_id LIMIT 32",
        )?;
        let questions = statement.query_map([session], |row| Ok(json!({
            "id": row.get::<_,String>(0)?, "prompt": row.get::<_,String>(1)?, "status": row.get::<_,String>(2)?,
            "result": row.get::<_,Option<String>>(3)?, "revision": row.get::<_,i64>(4)?
        })))?.collect::<Result<Vec<Value>,_>>()?;
        Ok(Value::Array(questions))
    }

    pub fn finish_question(
        &self,
        task: &str,
        session: &str,
        status: &str,
        result: Option<&str>,
    ) -> Result<bool, Error> {
        if !matches!(status, "completed" | "failed" | "cancelled")
            || (status == "completed") != result.is_some()
        {
            return Err(Error::InvalidBeat);
        }
        Ok(self.db.execute(
            "UPDATE background_question SET status=?1,result=?2
            WHERE task_id=?3 AND session_id=?4 AND status='running'",
            params![status, result, task, session],
        )? == 1)
    }
}
