CREATE TABLE `exercise_results` (
	`id` text PRIMARY KEY,
	`session_id` text NOT NULL,
	`position` integer NOT NULL,
	`exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`darts_thrown` integer DEFAULT 0 NOT NULL,
	`hits` integer DEFAULT 0 NOT NULL,
	`misses` integer DEFAULT 0 NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`goal_met` integer DEFAULT false NOT NULL,
	`duration_sec` integer,
	`details` text NOT NULL,
	CONSTRAINT `fk_exercise_results_session_id_training_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `training_sessions`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `training_sessions` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`client_id` text NOT NULL,
	`program_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`reflection` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT `fk_training_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY,
	`email` text NOT NULL UNIQUE,
	`name` text,
	`password_hash` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exercise_results_session_idx` ON `exercise_results` (`session_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `training_sessions_user_client_idx` ON `training_sessions` (`user_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `training_sessions_user_started_idx` ON `training_sessions` (`user_id`,`started_at`);