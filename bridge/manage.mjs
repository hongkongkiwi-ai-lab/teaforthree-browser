// Local cleanup even after disconnecting a browser profile.
import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { join } from "node:path";
const db = new DatabaseSync(
  join(
    process.env.TEA_DATA ||
      join(homedir(), "Library", "Application Support", "Tea for Three"),
    "boards.sqlite",
  ),
);
db.exec("PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000");
if (process.argv[2] === "revoke" && process.argv[3]) {
  const r = db.prepare("DELETE FROM boards WHERE id=?").run(process.argv[3]);
  console.log(r.changes ? "Removed shared board." : "No matching board.");
} else if (process.argv[2] === "list")
  console.table(db.prepare("SELECT id,title,revision FROM boards").all());
else throw Error("Use list or revoke BOARD_ID");
