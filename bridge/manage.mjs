// Local cleanup even after disconnecting a browser profile.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
process.umask(0o077);
const action = process.argv[2],
  id = process.argv[3];
if (action !== "list" && !(action === "revoke" && id))
  throw Error("Use list or revoke BOARD_ID");
const file = join(
  process.env.TEA_DATA ||
    join(homedir(), "Library", "Application Support", "Tea for Three"),
  "boards.sqlite",
);
if (!existsSync(file)) {
  if (action === "revoke") console.log("No matching board.");
  else console.table([]);
  process.exit(0);
}
const db = new DatabaseSync(file);
db.exec("PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000");
if (action === "revoke") {
  const r = db.prepare("DELETE FROM boards WHERE id=?").run(id);
  console.log(r.changes ? "Removed shared board." : "No matching board.");
} else console.table(db.prepare("SELECT id,title,revision FROM boards").all());
