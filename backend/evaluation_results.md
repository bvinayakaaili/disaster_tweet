# Evaluation Results

Generated: 2026-06-22T06:56:28.029362Z

## Summary Metrics

- NLP accuracy: 17/20 = 85.00%
- CV accuracy: 11/15 = 73.33%
- Fusion accuracy: 18/20 = 90.00%
- Mean NLP confidence: 0.744
- Mean CV confidence: 0.881
- Mean Fusion confidence: 0.799

## Detailed Results per Sample

| Expected   | Text Sample                                                                         | Image Filename           | NLP Prediction    | CV Prediction     | Fusion Prediction |
| ---------- | ----------------------------------------------------------------------------------- | ------------------------ | ----------------- | ----------------- | ----------------- |
| Flood      | Water levels are rising fast in Manhattan! Streets are completely flooded and ca... | flood_manhattan.jpg      | Flood (0.65)      | Flood (0.88)      | Flood (0.79)      |
| Fire       | Majestic flames erupted along the ridge, and firefighters are battling a fast-mo... | fire_la_hills.jpg        | Fire (0.95)       | Fire (0.92)       | Fire (0.99)       |
| Earthquake | A powerful quake shook the city and sent people running into the streets.           | earthquake_tokyo.jpg     | Earthquake (0.60) | Earthquake (0.85) | Earthquake (0.75) |
| Hurricane  | Category 3 storm surge smashed the coastal boardwalk and flooded the beachfront ... | hurricane_miami.jpg      | Flood (0.64)      | Hurricane (0.79)  | Hurricane (0.67)  |
| Normal     | A calm sunny afternoon in New York with lots of people strolling through the par... | <none>                   | Normal (0.85)     | <skipped>         | Normal (0.85)     |
| Normal     | The train commute was quiet today and the weather was pleasant for a morning wal... | <none>                   | Normal (0.64)     | <skipped>         | Normal (0.64)     |
| Normal     | Minor tremors were felt but no damage was reported after the small shake.           | <none>                   | Earthquake (0.65) | <skipped>         | Earthquake (0.65) |
| Normal     | The river bank held, and water only reached the pavement edges after last night'... | <none>                   | Flood (0.65)      | <skipped>         | Flood (0.65)      |
| Normal     | There was a loud boom and a sudden shake, cars honked, but authorities said no q... | night_road.jpg           | Normal (0.75)     | Normal (0.95)     | Normal (0.88)     |
| Normal     | A small backyard grill produced a lot of smoke, but the fire was controlled imme... | concert_smoke.jpg        | Normal (0.85)     | Fire (0.92)       | Normal (0.85)     |
| Flood      | Flood warnings were issued after the highway began to pool with water, though la... | highway_view.jpg         | Flood (0.97)      | Normal (0.95)     | Flood (0.82)      |
| Fire       | Fire alarms went off in the warehouse after smoke was detected, and the blaze wa... | fire_sf_warehouse.jpg    | Fire (0.95)       | Fire (0.92)       | Fire (0.99)       |
| Hurricane  | Officials say the storm surge damaged docks and blocked ferry service in the har... | water_taxi.jpg           | Hurricane (0.65)  | Normal (0.95)     | Hurricane (0.60)  |
| Earthquake | Buildings cracked and plates fell after the earthquake struck the downtown area.    | earthquake_seattle.jpg   | Earthquake (0.81) | Earthquake (0.85) | Earthquake (0.88) |
| Hurricane  | Wind and rain howled through the city during the hurricane, knocking down trees ... | hurricane_florida.jpg    | Hurricane (0.62)  | Hurricane (0.79)  | Hurricane (0.74)  |
| Normal     | The festival was smoky and crowded, but there was no danger from flames.            | concert_smoke.jpg        | Normal (0.45)     | Fire (0.92)       | Normal (0.85)     |
| Flood      | Flooded sidewalks made walking difficult, and water seeped into the front entran... | flood_houston.jpg        | Flood (0.72)      | Flood (0.88)      | Flood (0.83)      |
| Earthquake | The earthquake warning sounded after a deep tremor was felt by residents across ... | earthquake_sf_rubble.jpg | Earthquake (0.97) | Earthquake (0.85) | Earthquake (0.97) |
| Normal     | The storm warning was lifted after the rain eased and traffic returned to normal... | <none>                   | Normal (0.75)     | <skipped>         | Normal (0.75)     |
| Hurricane  | A power line fell during high winds, and emergency crews are checking for hurric... | hurricane_texas.jpg      | Hurricane (0.77)  | Hurricane (0.79)  | Hurricane (0.83)  |

## Confusion Details

### NLP Confusion

| Expected   | Predicted  | Count |
| ---------- | ---------- | ----- |
| Earthquake | Earthquake | 3     |
| Fire       | Fire       | 2     |
| Flood      | Flood      | 3     |
| Hurricane  | Flood      | 1     |
| Hurricane  | Hurricane  | 3     |
| Normal     | Earthquake | 1     |
| Normal     | Flood      | 1     |
| Normal     | Normal     | 6     |

### CV Confusion

| Expected   | Predicted  | Count |
| ---------- | ---------- | ----- | --- |
| Earthquake | Earthquake | 3     | 3   |
| Fire       | Fire       | 2     | 2   |
| Flood      | Flood      | 2     | 2   |
| Flood      | Normal     | 1     | 1   |
| Hurricane  | Hurricane  | 3     | 3   |
| Hurricane  | Normal     | 1     | 1   |
| Normal     | Fire       | 2     | 2   |
| Normal     | Normal     | 1     | 1   |

### Fusion Confusion

| Expected   | Predicted  | Count |
| ---------- | ---------- | ----- |
| Earthquake | Earthquake | 3     |
| Fire       | Fire       | 2     |
| Flood      | Flood      | 3     |
| Hurricane  | Hurricane  | 4     |
| Normal     | Earthquake | 1     |
| Normal     | Flood      | 1     |
| Normal     | Normal     | 6     |
