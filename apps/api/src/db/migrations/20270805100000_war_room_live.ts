import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { twinAiBriefs, twinPresence } from "../collections/war-room";

/** War room: who has a scenario open (WAR-001) and written briefs on scenarios (WAR-016). */
export default defineMigration({
  id: "20270805100000_war_room_live",
  async up(db) {
    await ensureCollection(db, twinPresence);
    await ensureCollection(db, twinAiBriefs);
  },
});
