use crate::{Error, SceneStore};
use rusqlite::params;
use std::collections::BTreeMap;

// Provisional calibration. A month without use divides exposure by e.
const DECAY_MS: f64 = 30.0 * 86_400_000.0;
fn decayed(count: f64, last: i64, now: i64) -> f64 {
    count * (-(now.saturating_sub(last).max(0) as f64) / DECAY_MS).exp()
}

impl SceneStore {
    pub fn exposure_snapshot(&self, now: i64) -> Result<BTreeMap<String, u32>, Error> {
        // Integer milli-exposures keep the cross-runtime view digest exact.
        let mut stmt = self.db.prepare(
            "SELECT signature,exposure,last_wall FROM familiarity ORDER BY last_wall DESC,signature LIMIT 128"
        )?;
        let rows = stmt.query_map([], |r| {
            let n = decayed(r.get(1)?, r.get(2)?, now);
            Ok((r.get(0)?, (n * 1000.0).round() as u32))
        })?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    pub fn record_exposure(
        &mut self,
        delivery: &str,
        signature: &str,
        now: i64,
    ) -> Result<bool, Error> {
        if delivery.is_empty()
            || signature.len() != 64
            || !signature.bytes().all(|b| b.is_ascii_hexdigit())
        {
            return Err(Error::InvalidBeat);
        }
        let tx = self.db.transaction()?;
        tx.execute(
            "INSERT OR IGNORE INTO familiarity(signature,exposure,last_wall) VALUES(?1,0,?2)",
            params![signature, now],
        )?;
        if tx.execute(
            "INSERT OR IGNORE INTO familiarity_delivery(delivery_id,signature) VALUES(?1,?2)",
            params![delivery, signature],
        )? == 0
        {
            return Ok(false);
        }
        let (count, last) = tx.query_row(
            "SELECT exposure,last_wall FROM familiarity WHERE signature=?1",
            [signature],
            |r| Ok((r.get::<_, f64>(0)?, r.get::<_, i64>(1)?)),
        )?;
        tx.execute(
            "UPDATE familiarity SET exposure=?2,last_wall=?3 WHERE signature=?1",
            params![signature, decayed(count, last, now) + 1.0, now.max(last)],
        )?;
        tx.commit()?;
        Ok(true)
    }
}
