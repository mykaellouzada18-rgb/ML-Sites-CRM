CREATE TABLE `prospectingResults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`searchId` int NOT NULL,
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
	`sourceKey` varchar(80) NOT NULL,
	`sourceLabel` varchar(160) NOT NULL,
	`opportunity` varchar(20) NOT NULL DEFAULT 'media',
	`notes` text,
	`importedCompanyId` int,
	`importedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prospectingResults_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prospectingSearches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`segment` varchar(160) NOT NULL,
	`city` varchar(120) NOT NULL,
	`state` varchar(2) NOT NULL,
	`sourceKeys` text NOT NULL,
	`prioritizeWithoutWebsite` boolean NOT NULL DEFAULT true,
	`requestedResults` int NOT NULL DEFAULT 50,
	`totalFound` int NOT NULL DEFAULT 0,
	`withoutWebsiteCount` int NOT NULL DEFAULT 0,
	`withWhatsappCount` int NOT NULL DEFAULT 0,
	`withInstagramCount` int NOT NULL DEFAULT 0,
	`importedCount` int NOT NULL DEFAULT 0,
	`isDemo` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prospectingSearches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `prospectingResults` ADD CONSTRAINT `prospectingResults_searchId_prospectingSearches_id_fk` FOREIGN KEY (`searchId`) REFERENCES `prospectingSearches`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prospectingResults` ADD CONSTRAINT `prospectingResults_importedCompanyId_companies_id_fk` FOREIGN KEY (`importedCompanyId`) REFERENCES `companies`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prospectingSearches` ADD CONSTRAINT `prospectingSearches_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `results_search_idx` ON `prospectingResults` (`searchId`);--> statement-breakpoint
CREATE INDEX `results_imported_idx` ON `prospectingResults` (`importedCompanyId`);--> statement-breakpoint
CREATE INDEX `searches_owner_idx` ON `prospectingSearches` (`ownerId`);--> statement-breakpoint
CREATE INDEX `searches_created_idx` ON `prospectingSearches` (`createdAt`);