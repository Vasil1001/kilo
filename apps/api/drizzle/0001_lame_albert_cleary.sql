CREATE TABLE "user_pinned_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"sort_order" smallint NOT NULL,
	"target_sets" smallint DEFAULT 3 NOT NULL,
	"rep_min" smallint DEFAULT 8 NOT NULL,
	"rep_max" smallint DEFAULT 12 NOT NULL,
	"progression_model" text DEFAULT 'DOUBLE' NOT NULL,
	"weight_increment_kg" numeric(5, 2) DEFAULT 2.5 NOT NULL,
	"rest_seconds" smallint DEFAULT 120 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_pinned_exercises_rep_range_chk" CHECK ("user_pinned_exercises"."rep_min" > 0 AND "user_pinned_exercises"."rep_min" <= "user_pinned_exercises"."rep_max")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "has_completed_onboarding" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD COLUMN "joint_discomfort" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_pinned_exercises" ADD CONSTRAINT "user_pinned_exercises_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_pinned_exercises" ADD CONSTRAINT "user_pinned_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_pinned_exercises_user_exercise_uq" ON "user_pinned_exercises" USING btree ("user_id","exercise_id");--> statement-breakpoint
CREATE INDEX "user_pinned_exercises_user_order_idx" ON "user_pinned_exercises" USING btree ("user_id","sort_order");