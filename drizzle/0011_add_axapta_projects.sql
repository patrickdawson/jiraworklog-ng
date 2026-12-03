ALTER TABLE `settings` ADD `axapta_projects` text DEFAULT '[{"id":"standard","name":"Standard","jiraKeys":[]}]' NOT NULL;--> statement-breakpoint
ALTER TABLE `time_entries` ADD `project_id` text;
