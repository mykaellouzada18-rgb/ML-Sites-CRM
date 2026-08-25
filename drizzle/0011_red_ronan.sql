CREATE TABLE `whatsappBotConversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`companyId` int NOT NULL,
	`opportunityId` int NOT NULL,
	`automationTaskId` int,
	`state` enum('ready_initial','blocked_no_number','awaiting_response','human_handoff','declined') NOT NULL,
	`integrationStatus` enum('not_configured','ready') NOT NULL DEFAULT 'not_configured',
	`messageLimit` int NOT NULL DEFAULT 1,
	`recipientPhone` varchar(32),
	`initialMessageDraft` text NOT NULL,
	`sentAt` timestamp,
	`lastInboundAt` timestamp,
	`handoffAt` timestamp,
	`closedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `whatsappBotConversations_id` PRIMARY KEY(`id`),
	CONSTRAINT `whatsapp_bot_owner_opportunity_idx` UNIQUE(`ownerId`,`opportunityId`)
);
--> statement-breakpoint
ALTER TABLE `whatsappBotConversations` ADD CONSTRAINT `whatsappBotConversations_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `whatsappBotConversations` ADD CONSTRAINT `whatsappBotConversations_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `whatsappBotConversations` ADD CONSTRAINT `whatsappBotConversations_opportunityId_opportunities_id_fk` FOREIGN KEY (`opportunityId`) REFERENCES `opportunities`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `whatsappBotConversations` ADD CONSTRAINT `whatsappBotConversations_automationTaskId_automationTasks_id_fk` FOREIGN KEY (`automationTaskId`) REFERENCES `automationTasks`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `whatsapp_bot_state_idx` ON `whatsappBotConversations` (`state`);--> statement-breakpoint
CREATE INDEX `whatsapp_bot_task_idx` ON `whatsappBotConversations` (`automationTaskId`);