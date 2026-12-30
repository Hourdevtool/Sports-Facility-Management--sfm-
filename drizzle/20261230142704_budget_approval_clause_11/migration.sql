ALTER TABLE `tb_budget_requests` MODIFY COLUMN `status` varchar(30) DEFAULT 'PENDING' NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `treasurer_checked_by` varchar(36);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `treasurer_checked_at` datetime;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `treasurer_note` text;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `president_approved_at` datetime;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `co_approver_id` varchar(36);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `co_approved_by` varchar(36);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `co_approved_at` datetime;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `resolution_ref` varchar(120);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `approval_docs_url` varchar(500);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `rejected_by` varchar(36);--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `rejected_at` datetime;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD `rejection_reason` text;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD CONSTRAINT `tb_budget_requests_treasurer_checked_by_tb_users_user_id_fkey` FOREIGN KEY (`treasurer_checked_by`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD CONSTRAINT `tb_budget_requests_co_approver_id_tb_users_user_id_fkey` FOREIGN KEY (`co_approver_id`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD CONSTRAINT `tb_budget_requests_co_approved_by_tb_users_user_id_fkey` FOREIGN KEY (`co_approved_by`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tb_budget_requests` ADD CONSTRAINT `tb_budget_requests_rejected_by_tb_users_user_id_fkey` FOREIGN KEY (`rejected_by`) REFERENCES `tb_users`(`user_id`) ON DELETE SET NULL;