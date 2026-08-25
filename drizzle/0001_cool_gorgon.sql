CREATE TABLE `activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`companyId` int NOT NULL,
	`opportunityId` int,
	`type` enum('ligacao','whatsapp','email','reuniao','proposta','nota') NOT NULL DEFAULT 'nota',
	`note` text NOT NULL,
	`outcome` varchar(255),
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `companies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`segment` varchar(160),
	`city` varchar(120),
	`state` varchar(2),
	`phone` varchar(32),
	`whatsapp` varchar(32),
	`instagram` varchar(255),
	`website` varchar(500),
	`googleMapsUrl` varchar(500),
	`linkedinUrl` varchar(500),
	`source` enum('google_maps','pesquisa_web','instagram','linkedin','lead_hunter','outra') NOT NULL DEFAULT 'outra',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `companies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyId` int NOT NULL,
	`name` varchar(180) NOT NULL,
	`role` varchar(160),
	`email` varchar(320),
	`phone` varchar(32),
	`whatsapp` varchar(32),
	`isPrimary` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `crmPreferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`reminderLeadHours` int NOT NULL DEFAULT 24,
	`reminderCheckCron` varchar(64) NOT NULL DEFAULT '0 0 12 * * *',
	`scheduleCronTaskUid` varchar(65),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `crmPreferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `crmPreferences_ownerId_unique` UNIQUE(`ownerId`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`opportunityId` int,
	`kind` enum('follow_up_due','follow_up_overdue','stage_change','opportunity_created') NOT NULL,
	`title` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `opportunities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`companyId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`stage` enum('novo','contato_inicial','aguardando_resposta','interessado','qualificado','negociacao','proposta_enviada','ganho','perdido') NOT NULL DEFAULT 'novo',
	`potentialValue` decimal(12,2) NOT NULL DEFAULT '0',
	`proposalValue` decimal(12,2),
	`closedValue` decimal(12,2),
	`paymentMethod` varchar(120),
	`financialStatus` varchar(120),
	`interestLevel` enum('baixo','medio','alto','muito_alto'),
	`needsWebsite` boolean NOT NULL DEFAULT false,
	`needsScheduling` boolean NOT NULL DEFAULT false,
	`needsPaidMedia` boolean NOT NULL DEFAULT false,
	`budget` decimal(12,2),
	`qualificationNotes` text,
	`lossReason` text,
	`lastContactAt` timestamp,
	`nextFollowUpAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `opportunities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `activities` ADD CONSTRAINT `activities_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `activities` ADD CONSTRAINT `activities_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `activities` ADD CONSTRAINT `activities_opportunityId_opportunities_id_fk` FOREIGN KEY (`opportunityId`) REFERENCES `opportunities`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `companies` ADD CONSTRAINT `companies_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `contacts` ADD CONSTRAINT `contacts_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `crmPreferences` ADD CONSTRAINT `crmPreferences_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_opportunityId_opportunities_id_fk` FOREIGN KEY (`opportunityId`) REFERENCES `opportunities`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `opportunities` ADD CONSTRAINT `opportunities_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `opportunities` ADD CONSTRAINT `opportunities_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `activities_owner_idx` ON `activities` (`ownerId`);--> statement-breakpoint
CREATE INDEX `activities_opportunity_idx` ON `activities` (`opportunityId`);--> statement-breakpoint
CREATE INDEX `companies_owner_idx` ON `companies` (`ownerId`);--> statement-breakpoint
CREATE INDEX `companies_source_idx` ON `companies` (`source`);--> statement-breakpoint
CREATE INDEX `contacts_company_idx` ON `contacts` (`companyId`);--> statement-breakpoint
CREATE INDEX `notifications_owner_idx` ON `notifications` (`ownerId`);--> statement-breakpoint
CREATE INDEX `notifications_opportunity_idx` ON `notifications` (`opportunityId`);--> statement-breakpoint
CREATE INDEX `opportunities_owner_idx` ON `opportunities` (`ownerId`);--> statement-breakpoint
CREATE INDEX `opportunities_company_idx` ON `opportunities` (`companyId`);--> statement-breakpoint
CREATE INDEX `opportunities_stage_idx` ON `opportunities` (`stage`);--> statement-breakpoint
CREATE INDEX `opportunities_follow_up_idx` ON `opportunities` (`nextFollowUpAt`);