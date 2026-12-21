CREATE TABLE `tb_PR` (
	`PR_id` varchar(36) PRIMARY KEY,
	`description` text,
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tb_PRfileuploads` (
	`file_id` int AUTO_INCREMENT PRIMARY KEY,
	`PR_id` varchar(36) NOT NULL,
	`file_path` varchar(500),
	`uploaded_at` datetime
);
--> statement-breakpoint
ALTER TABLE `tb_PR` ADD CONSTRAINT `tb_PR_created_by_tb_users_user_id_fkey` FOREIGN KEY (`created_by`) REFERENCES `tb_users`(`user_id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `tb_PRfileuploads` ADD CONSTRAINT `tb_PRfileuploads_PR_id_tb_PR_PR_id_fkey` FOREIGN KEY (`PR_id`) REFERENCES `tb_PR`(`PR_id`) ON DELETE CASCADE ON UPDATE CASCADE;