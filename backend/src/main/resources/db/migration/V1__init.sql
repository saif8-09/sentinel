CREATE TABLE resource_groups (
                                 id BIGSERIAL PRIMARY KEY,
                                 name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE resources (
                           id BIGSERIAL PRIMARY KEY,
                           name VARCHAR(100) NOT NULL,
                           type VARCHAR(30) NOT NULL,
                           address VARCHAR(255) NOT NULL,
                           group_id BIGINT REFERENCES resource_groups(id) ON DELETE SET NULL
);

CREATE TABLE metrics (
                         time TIMESTAMPTZ NOT NULL,
                         resource_id BIGINT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
                         name VARCHAR(100) NOT NULL,
                         value DOUBLE PRECISION NOT NULL
);

SELECT create_hypertable('metrics', 'time');
CREATE INDEX ON metrics (resource_id, name, time DESC);