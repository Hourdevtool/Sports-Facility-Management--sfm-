CREATE TABLE `tb_budget_request_approvals` (
	`approval_id` int AUTO_INCREMENT PRIMARY KEY,
	`request_id` int NOT NULL,
	`round_no` int NOT NULL DEFAULT 1,
	`step_type` varchar(30) NOT NULL,
	`step_order` int NOT NULL DEFAULT 1,
	`assigned_user_id` varchar(36),
	`acted_by` varchar(36),
	`decision` varchar(20) NOT NULL DEFAULT 'PENDING',
	`note` text,
	`acted_at` datetime,
	`created_at` datetime NOT NULL
);
--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP CONSTRAINT `tb_budget_requests_treasurer_checked_by_tb_users_user_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_budget_requests_treasurer_checked_by_tb_users_user_id_fkey` ON `tb_budget_requests`--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP CONSTRAINT `tb_budget_requests_co_approver_id_tb_users_user_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_budget_requests_co_approver_id_tb_users_user_id_fkey` ON `tb_budget_requests`--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP CONSTRAINT `tb_budget_requests_co_approved_by_tb_users_user_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_budget_requests_co_approved_by_tb_users_user_id_fkey` ON `tb_budget_requests`--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP CONSTRAINT `tb_budget_requests_rejected_by_tb_users_user_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_budget_requests_rejected_by_tb_users_user_id_fkey` ON `tb_budget_requests`--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `current_round` int DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_budget_approvals_req_round` ON `tb_budget_request_approvals` (`request_id`,`round_no`,`step_type`);--> statement-breakpoint
CREATE INDEX `idx_budget_approvals_assigned` ON `tb_budget_request_approvals` (`assigned_user_id`,`decision`);--> statement-breakpoint
ALTER TABLE `tb_budget_request_approvals` ADD CONSTRAINT `tb_budget_request_approvals_lwNWlKmYkYS3_fkey` FOREIGN KEY (`request_id`) REFERENCES `tb_budget_requests`(`request_id`) ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE `tb_budget_request_approvals` ADD CONSTRAINT `tb_budget_request_approvals_AapPtkEoWRQE_fkey` FOREIGN KEY (`assigned_user_id`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_request_approvals` ADD CONSTRAINT `tb_budget_request_approvals_acted_by_tb_users_user_id_fkey` FOREIGN KEY (`acted_by`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `treasurer_checked_by`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `treasurer_checked_at`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `treasurer_note`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `president_approved_at`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `co_approver_id`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `co_approved_by`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `co_approved_at`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `rejected_by`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `rejected_at`;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` DROP COLUMN `rejection_reason`;