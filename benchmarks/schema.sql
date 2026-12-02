-- Synthetic schema ONLY. Run inside a disposable local PostgreSQL container.
CREATE TABLE bench_members(id int PRIMARY KEY, name text NOT NULL);
INSERT INTO bench_members SELECT n,'synthetic-'||n FROM generate_series(1,1000) n;
CREATE TABLE bench_messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,sender int NOT NULL REFERENCES bench_members,recipient int NOT NULL REFERENCES bench_members,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX bench_messages_sender_time ON bench_messages(sender,created_at DESC);
CREATE INDEX bench_messages_recipient_time ON bench_messages(recipient,created_at DESC);
INSERT INTO bench_messages(sender,recipient,body,created_at) SELECT 1+(n%1000),1+((n+9)%1000),repeat('x',128),now()-n*interval '1 second' FROM generate_series(1,50000) n;
CREATE TABLE bench_groups(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,group_id int NOT NULL,sender int NOT NULL REFERENCES bench_members,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX bench_groups_recent ON bench_groups(group_id,created_at DESC);
INSERT INTO bench_groups(group_id,sender,body) SELECT 1+n%100,1+n%1000,repeat('g',128) FROM generate_series(1,10000)n;
CREATE TABLE bench_calls(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,caller int NOT NULL REFERENCES bench_members,recipient int NOT NULL REFERENCES bench_members,video boolean NOT NULL,created_at timestamptz DEFAULT now());
CREATE INDEX bench_calls_caller ON bench_calls(caller,created_at DESC);
CREATE TABLE bench_jobs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,recipient int NOT NULL REFERENCES bench_members,state text NOT NULL DEFAULT 'queued',created_at timestamptz DEFAULT now());
CREATE INDEX bench_jobs_recipient ON bench_jobs(recipient,created_at DESC);
CREATE TABLE bench_objects(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner int NOT NULL REFERENCES bench_members,bytes int NOT NULL,created_at timestamptz DEFAULT now());
CREATE INDEX bench_objects_owner ON bench_objects(owner,created_at DESC);
ANALYZE;
