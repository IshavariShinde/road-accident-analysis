CREATE TABLE dim_state (
    state_id   SERIAL PRIMARY KEY,
    state_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE fact_state_year (
    state_id  INT REFERENCES dim_state(state_id),
    year      INT NOT NULL,
    accidents INT,
    killed    INT,
    PRIMARY KEY (state_id, year)
);

CREATE TABLE fact_time_of_day (
    time_slot VARCHAR(30) NOT NULL,
    period    VARCHAR(10) NOT NULL,
    year      INT NOT NULL,
    accidents INT NOT NULL,
    PRIMARY KEY (time_slot, year)
);

CREATE TABLE city_stats (
    city               VARCHAR(100) PRIMARY KEY,
    accidents_2022     INT,
    accidents_2023     INT,
    killed_2022        INT,
    killed_2023        INT,
    injured_2022       INT,
    injured_2023       INT,
    fatality_rate_2023 NUMERIC(5,1)
);