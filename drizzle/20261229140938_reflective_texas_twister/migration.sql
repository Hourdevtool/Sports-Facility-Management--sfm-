ALTER TABLE `tb_repairs` RENAME COLUMN `is_petty_cash` TO `completion_docs_url`;--> statement-breakpoint
ALTER TABLE `tb_repairs` MODIFY COLUMN `reporter_id` varchar(36);--> statement-breakpoint
ALTER TABLE `tb_repairs` MODIFY COLUMN `completion_docs_url` varchar(500);--> statement-breakpoint
ALTER TABLE `tb_repairs` ADD `completion_note` text;