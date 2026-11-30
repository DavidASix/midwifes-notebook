PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_pregnancies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_id` integer NOT NULL,
	`from_counts` integer DEFAULT false NOT NULL,
	`estimated_delivery_date` text,
	`actual_delivery_date` text,
	`delivery_method` text,
	`tear_degree` integer,
	`name` text,
	`sex` text,
	`event_date` text,
	`birth_weight_grams` integer,
	`gestational_age_days` integer,
	`blood_type` text,
	`feeding_type` text,
	`risk_factors` text,
	`outcome` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "pregnancies_delivery_method_check" CHECK("__new_pregnancies"."delivery_method" IN ('SVD', 'AVD', 'C-Section')),
	CONSTRAINT "pregnancies_tear_degree_check" CHECK("__new_pregnancies"."tear_degree" IN (1, 2, 3, 4)),
	CONSTRAINT "pregnancies_sex_check" CHECK("__new_pregnancies"."sex" IN ('male', 'female', 'unknown')),
	CONSTRAINT "pregnancies_blood_type_check" CHECK("__new_pregnancies"."blood_type" IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
	CONSTRAINT "pregnancies_feeding_type_check" CHECK("__new_pregnancies"."feeding_type" IN ('breast_milk', 'formula', 'combination')),
	CONSTRAINT "pregnancies_outcome_check" CHECK("__new_pregnancies"."outcome" IN ('live_birth', 'miscarriage', 'stillbirth', 'delivery_unspecified', 'completed_unknown')),
	CONSTRAINT "pregnancies_birth_weight_check" CHECK("__new_pregnancies"."birth_weight_grams" >= 0),
	CONSTRAINT "pregnancies_gestational_age_check" CHECK("__new_pregnancies"."gestational_age_days" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_pregnancies`("id", "client_id", "from_counts", "estimated_delivery_date", "actual_delivery_date", "delivery_method", "tear_degree", "name", "sex", "event_date", "birth_weight_grams", "gestational_age_days", "blood_type", "feeding_type", "risk_factors", "outcome", "created_at", "updated_at", "deleted_at") SELECT "id", "client_id", 0, "estimated_delivery_date", "actual_delivery_date", "delivery_method", "tear_degree", "name", "sex", "event_date", "birth_weight_grams", "gestational_age_days", "blood_type", "feeding_type", "risk_factors", "outcome", "created_at", "updated_at", "deleted_at" FROM `pregnancies`;--> statement-breakpoint
DROP TABLE `pregnancies`;--> statement-breakpoint
ALTER TABLE `__new_pregnancies` RENAME TO `pregnancies`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
