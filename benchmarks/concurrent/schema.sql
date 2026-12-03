-- Disposable synthetic extension. Never run against production.
CREATE TABLE bench_presence(member int PRIMARY KEY REFERENCES bench_members,seen_at timestamptz NOT NULL);
CREATE TABLE bench_signals(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,call_id bigint NOT NULL REFERENCES bench_calls,kind text NOT NULL,body text NOT NULL);
CREATE INDEX bench_signals_call ON bench_signals(call_id,id);
CREATE TABLE bench_storage(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner int NOT NULL REFERENCES bench_members,data bytea NOT NULL);
CREATE INDEX bench_storage_owner ON bench_storage(owner,id DESC);
INSERT INTO bench_presence SELECT id,now() FROM bench_members;
ANALYZE;
