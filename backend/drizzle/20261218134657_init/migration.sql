CREATE TABLE "exercise_results" (
	"id" text PRIMARY KEY,
	"session_id" text NOT NULL,
	"position" integer NOT NULL,
	"exercise_id" text NOT NULL,
	"kind" text NOT NULL,
	"darts_thrown" integer DEFAULT 0 NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"misses" integer DEFAULT 0 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"goal_met" boolean DEFAULT false NOT NULL,
	"duration_sec" integer,
	"details" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"client_id" text NOT NULL,
	"program_id" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"reflection" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY,
	"email" text NOT NULL UNIQUE,
	"name" text,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "exercise_results_session_idx" ON "exercise_results" ("session_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "training_sessions_user_client_idx" ON "training_sessions" ("user_id","client_id");--> statement-breakpoint
CREATE INDEX "training_sessions_user_started_idx" ON "training_sessions" ("user_id","started_at");--> statement-breakpoint
ALTER TABLE "exercise_results" ADD CONSTRAINT "exercise_results_session_id_training_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "training_sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;