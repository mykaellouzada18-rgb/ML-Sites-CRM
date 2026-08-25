CREATE TABLE `prospectingSources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`key` varchar(80) NOT NULL,
	`name` varchar(160) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `prospectingSources_id` PRIMARY KEY(`id`),
	CONSTRAINT `sources_owner_key_idx` UNIQUE(`ownerId`,`key`)
);
--> statement-breakpoint
ALTER TABLE `companies` ADD `sourceId` int;--> statement-breakpoint
ALTER TABLE `prospectingSources` ADD CONSTRAINT `prospectingSources_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `sources_owner_idx` ON `prospectingSources` (`ownerId`);--> statement-breakpoint
ALTER TABLE `companies` ADD CONSTRAINT `companies_sourceId_prospectingSources_id_fk` FOREIGN KEY (`sourceId`) REFERENCES `prospectingSources`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `companies_source_rel_idx` ON `companies` (`sourceId`);