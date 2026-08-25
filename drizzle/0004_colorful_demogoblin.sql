ALTER TABLE `opportunities` MODIFY COLUMN `needsWebsite` boolean;--> statement-breakpoint
ALTER TABLE `opportunities` MODIFY COLUMN `needsScheduling` boolean;--> statement-breakpoint
ALTER TABLE `opportunities` MODIFY COLUMN `needsPaidMedia` boolean;--> statement-breakpoint
ALTER TABLE `activities` ADD `channel` enum('whatsapp','instagram','telefone','email','google','outro') DEFAULT 'outro' NOT NULL;--> statement-breakpoint
ALTER TABLE `activities` ADD `interactionType` enum('primeiro_contato','resposta','qualificacao','negociacao','proposta','outro') DEFAULT 'outro' NOT NULL;--> statement-breakpoint
ALTER TABLE `opportunities` ADD `nextFollowUpNote` text;