CREATE TABLE `tb_facilities_time` (
	`time_id` int AUTO_INCREMENT PRIMARY KEY,
	`facility_id` int NOT NULL,
	`open_time` datetime NOT NULL,
	`close_time` datetime NOT NULL,
	`satus` boolean NOT NULL DEFAULT true
);
--> statement-breakpoint
ALTER TABLE `tb_bookings` DROP CONSTRAINT `tb_bookings_facility_id_tb_facilties_facility_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_bookings_facility_id_tb_facilties_facility_id_fkey` ON `tb_bookings`--> statement-breakpoint
ALTER TABLE `tb_bookings` RENAME COLUMN `facility_id` TO `time_id`;--> statement-breakpoint
ALTER TABLE `tb_bookings` ADD CONSTRAINT `tb_bookings_time_id_tb_facilities_time_time_id_fkey` FOREIGN KEY (`time_id`) REFERENCES `tb_facilities_time`(`time_id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `tb_facilities_time` ADD CONSTRAINT `tb_facilities_time_facility_id_tb_facilties_facility_id_fkey` FOREIGN KEY (`facility_id`) REFERENCES `tb_facilties`(`facility_id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `tb_facilties` DROP COLUMN `open_time`;--> statement-breakpoint
ALTER TABLE `tb_facilties` DROP COLUMN `close_time`;