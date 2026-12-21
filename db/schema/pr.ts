import {
  mysqlTable,
  int,
  varchar,
  text,
  datetime,
} from "drizzle-orm/mysql-core";
import { tb_users } from "./users";

export const tb_PR = mysqlTable("tb_PR", {
  PR_id: varchar({ length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  description: text(),
  created_by: varchar({ length: 36 })
    .notNull()
    .references(() => tb_users.user_id, { onDelete: "restrict" }),
  created_at: datetime()
    .$defaultFn(() => new Date())
    .notNull(),
});

export const tb_PRfileuploads = mysqlTable("tb_PRfileuploads", {
  file_id: int().primaryKey().autoincrement(),
  PR_id: varchar({ length: 36 })
    .notNull()
    .references(() => tb_PR.PR_id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  file_path: varchar({ length: 500 }),
  uploaded_at: datetime().$defaultFn(() => new Date()),
});
