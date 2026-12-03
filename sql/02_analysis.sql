-- Q1: States with the highest deaths per 100 accidents (2023)
-- Only states with 1000+ accidents, so small numbers don't distort the rate
SELECT s.state_name, f.accidents, f.killed,
       ROUND(100.0 * f.killed / f.accidents, 1) AS killed_per_100_accidents
FROM fact_state_year f
JOIN dim_state s USING (state_id)
WHERE f.year = 2023
  AND f.accidents >= 1000
ORDER BY killed_per_100_accidents DESC
LIMIT 10;

-- Q2: Share of accidents happening at night, per year
SELECT year,
       SUM(accidents) FILTER (WHERE period = 'Night') AS night,
       SUM(accidents) FILTER (WHERE period = 'Day')   AS day,
       ROUND(100.0 * SUM(accidents) FILTER (WHERE period = 'Night')
             / SUM(accidents) FILTER (WHERE period IN ('Day','Night')), 1) AS night_share_pct
FROM fact_time_of_day
GROUP BY year
ORDER BY year;
-- Q3: Top 5 states by accidents in each year
WITH ranked AS (
    SELECT f.year, s.state_name, f.accidents,
           RANK() OVER (PARTITION BY f.year ORDER BY f.accidents DESC) AS rnk
    FROM fact_state_year f
    JOIN dim_state s USING (state_id)
    WHERE f.accidents IS NOT NULL
)
SELECT year, rnk, state_name, accidents
FROM ranked
WHERE rnk <= 5
ORDER BY year, rnk;
-- Q4: Biggest increase in accidents, 2023 vs 2022
WITH yearly AS (
    SELECT s.state_name, f.year, f.accidents
    FROM fact_state_year f
    JOIN dim_state s USING (state_id)
    WHERE f.accidents IS NOT NULL
),
changes AS (
    SELECT state_name, year, accidents,
           accidents - LAG(accidents) OVER (PARTITION BY state_name ORDER BY year) AS change,
           ROUND(100.0 * (accidents - LAG(accidents) OVER (PARTITION BY state_name ORDER BY year))
                 / NULLIF(LAG(accidents) OVER (PARTITION BY state_name ORDER BY year), 0), 1) AS pct_change
    FROM yearly
)
SELECT state_name, accidents, change, pct_change
FROM changes
WHERE year = 2023
ORDER BY change DESC
LIMIT 5;