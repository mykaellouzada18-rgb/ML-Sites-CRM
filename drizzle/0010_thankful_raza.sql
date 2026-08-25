CREATE TABLE `automationTasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`companyId` int NOT NULL,
	`opportunityId` int NOT NULL,
	`kind` enum('initial_contact','stage_follow_up','inactivity_review') NOT NULL,
	`status` enum('open','completed','dismissed') NOT NULL DEFAULT 'open',
	`title` varchar(255) NOT NULL,
	`dueAt` timestamp NOT NULL,
	`messageDraft` text NOT NULL,
	`automationReason` text NOT NULL,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `automationTasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `notifications` MODIFY COLUMN `kind` enum('follow_up_due','follow_up_overdue','stage_change','opportunity_created','automation_attention') NOT NULL;--> statement-breakpoint
ALTER TABLE `automationTasks` ADD CONSTRAINT `automationTasks_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automationTasks` ADD CONSTRAINT `automationTasks_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automationTasks` ADD CONSTRAINT `automationTasks_opportunityId_opportunities_id_fk` FOREIGN KEY (`opportunityId`) REFERENCES `opportunities`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `automation_tasks_owner_idx` ON `automationTasks` (`ownerId`);--> statement-breakpoint
CREATE INDEX `automation_tasks_opportunity_idx` ON `automationTasks` (`opportunityId`);--> statement-breakpoint
CREATE INDEX `automation_tasks_status_due_idx` ON `automationTasks` (`status`,`dueAt`);