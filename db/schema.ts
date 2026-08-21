import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const workoutState = sqliteTable("workout_state", {
  id: integer("id").primaryKey(),
  sessions: text("sessions").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
