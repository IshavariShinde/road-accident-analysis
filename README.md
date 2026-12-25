# Road Accident Hotspot and Policy Recommendation (India)

![Interactive web dashboard](docs/web_dashboard.png)

## Interactive dashboard
Open `index.html` in a browser. There is nothing to install.

- Turn a 3D map of India, or switch to a flat map with 50 cities
- Click a state on a chart to see its own figures and five-year trend
- Press Play years to watch the top 10 states change places
- See the most dangerous hours on a 24-hour clock
- Compare states by accidents and death rate, and find any of 50 cities

To publish it with GitHub Pages: Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save.

After changing a file in `data/clean/`, run `python scripts/build_dashboard_data.py` to refresh the dashboard.

### Power BI version
![Power BI dashboard](docs/dashboard.png)

## Question
Which states and cities have the highest accident risk, at what times of day, and where should safety effort go first?

## Data
- Source: Ministry of Road Transport and Highways (MoRTH), "Road Accidents in India 2023" report
- Tables used: state-wise accidents and deaths (2019-2023), million-plus cities (2022-2023), accidents by time of day (2019-2023)
- Limitation: data is aggregated by state and city, not by GPS location, so "hotspot" here means a state or city, not a road stretch

## Tools
Python (pandas), PostgreSQL, SQL (CTEs, window functions), Power BI, HTML, CSS, JavaScript (Apache ECharts)

## Process
1. Extracted the tables from the report PDF and cleaned them with pandas (wide to long format, standardised names, documented gaps)
2. Loaded the clean data into PostgreSQL using a star schema (`dim_state`, `fact_state_year`, `fact_time_of_day`, `city_stats`)
3. SQL analysis with RANK, LAG, CTEs and FILTER (see `sql/02_analysis.sql`)
4. Built a Power BI dashboard with a shared Years dimension, so one year slicer controls the state and time-of-day views while the trend line still shows 2019-2023
5. Built an interactive web dashboard from the same clean data

## Key findings (2023)
- India recorded 480,583 accidents and 172,890 deaths
- Highest deaths per 100 accidents (states with 1,000+ accidents): Bihar 80.6, Jharkhand 78.5, Punjab 77.0
- Tamil Nadu had the most accidents (67,213); Uttar Pradesh had the most deaths (23,652)
- 18:00-21:00 is the most dangerous slot, with 99,945 accidents (20.8% of the total)
- About 42.6% of accidents with a known time happen between 6 pm and 6 am
- Among million-plus cities, Ludhiana (79.8), Amritsar (74.8) and Asansol Durgapur (70.6) have the highest deaths per 100 accidents

## Recommendations
1. Prioritise Bihar, Jharkhand and Punjab for crash-severity measures: they have the highest deaths per accident.
2. Focus enforcement and street lighting on the 6 pm to 9 pm window, the single most dangerous slot.
3. Study Ludhiana, Amritsar and Asansol Durgapur separately: very high fatality rates point to road design or trauma-care gaps.
4. Track Kerala and Karnataka, which saw the largest accident increases in 2023.

## Caveats
- Deaths per 100 accidents can look inflated where minor accidents go unreported.
- Small samples (for example Amritsar, 147 accidents in 2023) make rates less stable.
- Ladakh has no data for 2019-2020; Daman & Diu has data for 2019 only.
- The 1,000-accident filter on the state chart removes small states, whose rates swing with a few accidents.

## Project structure
```
index.html        interactive web dashboard
dashboard/        its styles, code and data
scripts/          builds the dashboard data from the CSV files
data/clean/       cleaned CSV files
notebooks/        data exploration and cleaning
sql/              schema and analysis queries
powerbi/          dashboard (.pbix)
docs/             dashboard screenshots and data issues log
```

## Data issues
See [docs/data_issues_log.md](docs/data_issues_log.md)

## Credits
- Charts: [Apache ECharts](https://echarts.apache.org) and ECharts GL
- Map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, through [vardhan-maps](https://www.npmjs.com/package/vardhan-maps). Boundaries are approximate.
