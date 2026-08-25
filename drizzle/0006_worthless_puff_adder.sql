ALTER TABLE `companies` ADD `googlePlaceId` varchar(255);--> statement-breakpoint
ALTER TABLE `prospectingResults` ADD `provider` varchar(40) DEFAULT 'demo' NOT NULL;--> statement-breakpoint
ALTER TABLE `prospectingResults` ADD `providerPlaceId` varchar(255);--> statement-breakpoint
ALTER TABLE `companies` ADD `googlePlaceId` varchar(255);--> statement-breakpoint
ALTER TABLE `companies` ADD CONSTRAINT `companies_owner_google_place_idx` UNIQUE(`ownerId`,`googlePlaceId`);--> statement-breakpoint
CREATE INDEX `results_provider_place_idx` ON `prospectingResults` (`provider`,`providerPlaceId`);
