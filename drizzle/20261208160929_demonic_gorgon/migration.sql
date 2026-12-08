ALTER TABLE `tb_budgets` DROP CONSTRAINT `tb_budgets_fiscal_id_tb_fiscal_years_fiscal_id_fkey`;--> statement-breakpoint
DROP INDEX `tb_budgets_fiscal_id_tb_fiscal_years_fiscal_id_fkey` ON `tb_budgets`--> statement-breakpoint
DROP TABLE `tb_fiscal_years`;--> statement-breakpoint
ALTER TABLE `tb_budgets` ADD `year` varchar(4) NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budgets` ADD `start` datetime NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budgets` ADD `end` datetime NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budgets` ADD `status` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budgets_detail` ADD `earn_amount` datetime NOT NULL;--> statement-breakpoint
ALTER TABLE `tb_budgets_detail` ADD `descriptions` text;--> statement-breakpoint
ALTER TABLE `tb_budgets` DROP COLUMN `fiscal_id`;