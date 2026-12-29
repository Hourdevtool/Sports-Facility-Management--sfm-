import {
  mysqlTable,
  int,
  varchar,
  timestamp,
  boolean,
  datetime,
  mysqlEnum,
} from "drizzle-orm/mysql-core";
import { tb_users } from "./users";

export const tb_facilties = mysqlTable("tb_facilties", {
  facility_id: int().primaryKey().autoincrement(),
  staff_id: varchar({ length: 36 }).references(() => tb_users.user_id, {
    onDelete: "restrict",
  }),
  facility_name: varchar({ length: 255 }).notNull(),
  sport_type: varchar({ length: 150 }).notNull(),
  max_player: int().default(1),
  status: boolean().default(true).notNull(),
  facility_imgpath: varchar({ length: 255 }),
  update_at: timestamp(),
});

export const tb_facilities_time = mysqlTable("tb_facilities_time", {
  time_id: int().primaryKey().autoincrement(),
  facility_id: int()
    .notNull()
    .references(() => tb_facilties.facility_id, { onDelete: "restrict" }),
  open_time: datetime().notNull(),
  is_archived: boolean().default(false).notNull(),
  close_time: datetime().notNull(),
  status: boolean().default(true).notNull(),
});

export const tb_bookings = mysqlTable("tb_bookings", {
  booking_id: int().primaryKey().autoincrement(),
  user_id: varchar({ length: 36 })
    .notNull()
    .references(() => tb_users.user_id, { onDelete: "restrict" }),
  time_id: int()
    .notNull()
    .references(() => tb_facilities_time.time_id, { onDelete: "restrict" }),
  booking_code: varchar({ length: 20 }).notNull().unique(),
  Headcount: int().notNull().default(1),
  booking_date: timestamp(),
  booking_type: varchar({ length: 50 }).notNull(),
  status: mysqlEnum(["pending", "checked_in", "cancelled"])
    .default("pending")
    .notNull(),
  checkin_time: datetime(),
});
