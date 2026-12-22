CREATE TABLE heart_rooms (
    id TEXT PRIMARY KEY NOT NULL,
    rev INTEGER NOT NULL,
    expires INTEGER NOT NULL,
    data TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX heart_rooms_expires ON heart_rooms(expires);
