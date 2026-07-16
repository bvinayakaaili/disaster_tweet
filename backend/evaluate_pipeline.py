import asyncio
import os
from datetime import datetime
from collections import Counter

from app.ml.nlp_pipeline import nlp_pipeline
from app.ml.cv_pipeline import cv_pipeline
from app.ml.fusion_engine import fusion_engine

OUTPUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "evaluation_results.md")

EVALUATION_DATASET = [
    {
        "text": "Water levels are rising fast in Manhattan! Streets are completely flooded and cars are submerged.",
        "filename": "flood_manhattan.jpg",
        "expected": "Flood"
    },
    {
        "text": "Majestic flames erupted along the ridge, and firefighters are battling a fast-moving wildfire.",
        "filename": "fire_la_hills.jpg",
        "expected": "Fire"
    },
    {
        "text": "A powerful quake shook the city and sent people running into the streets.",
        "filename": "earthquake_tokyo.jpg",
        "expected": "Earthquake"
    },
    {
        "text": "Category 3 storm surge smashed the coastal boardwalk and flooded the beachfront promenade.",
        "filename": "hurricane_miami.jpg",
        "expected": "Hurricane"
    },
    {
        "text": "A calm sunny afternoon in New York with lots of people strolling through the park.",
        "filename": None,
        "expected": "Normal"
    },
    {
        "text": "The train commute was quiet today and the weather was pleasant for a morning walk.",
        "filename": None,
        "expected": "Normal"
    },
    {
        "text": "Minor tremors were felt but no damage was reported after the small shake.",
        "filename": None,
        "expected": "Normal"
    },
    {
        "text": "The river bank held, and water only reached the pavement edges after last night's rain.",
        "filename": None,
        "expected": "Normal"
    },
    {
        "text": "There was a loud boom and a sudden shake, cars honked, but authorities said no quake was recorded.",
        "filename": "night_road.jpg",
        "expected": "Normal"
    },
    {
        "text": "A small backyard grill produced a lot of smoke, but the fire was controlled immediately.",
        "filename": "concert_smoke.jpg",
        "expected": "Normal"
    },
    {
        "text": "Flood warnings were issued after the highway began to pool with water, though lanes remained open.",
        "filename": "highway_view.jpg",
        "expected": "Flood"
    },
    {
        "text": "Fire alarms went off in the warehouse after smoke was detected, and the blaze was extinguished.",
        "filename": "fire_sf_warehouse.jpg",
        "expected": "Fire"
    },
    {
        "text": "Officials say the storm surge damaged docks and blocked ferry service in the harbor.",
        "filename": "water_taxi.jpg",
        "expected": "Hurricane"
    },
    {
        "text": "Buildings cracked and plates fell after the earthquake struck the downtown area.",
        "filename": "earthquake_seattle.jpg",
        "expected": "Earthquake"
    },
    {
        "text": "Wind and rain howled through the city during the hurricane, knocking down trees and power lines.",
        "filename": "hurricane_florida.jpg",
        "expected": "Hurricane"
    },
    {
        "text": "The festival was smoky and crowded, but there was no danger from flames.",
        "filename": "concert_smoke.jpg",
        "expected": "Normal"
    },
    {
        "text": "Flooded sidewalks made walking difficult, and water seeped into the front entrance of the building.",
        "filename": "flood_houston.jpg",
        "expected": "Flood"
    },
    {
        "text": "The earthquake warning sounded after a deep tremor was felt by residents across the city.",
        "filename": "earthquake_sf_rubble.jpg",
        "expected": "Earthquake"
    },
    {
        "text": "The storm warning was lifted after the rain eased and traffic returned to normal.",
        "filename": None,
        "expected": "Normal"
    },
    {
        "text": "A power line fell during high winds, and emergency crews are checking for hurricane damage.",
        "filename": "hurricane_texas.jpg",
        "expected": "Hurricane"
    }
]


def normalize_category(value: str) -> str:
    value = value.strip().capitalize()
    if value.lower() == "normal":
        return "Normal"
    return value


async def evaluate():
    rows = []
    nlp_correct = 0
    cv_correct = 0
    fusion_correct = 0
    nlp_total = 0
    cv_total = 0
    fusion_total = 0
    nlp_confidences = []
    cv_confidences = []
    fusion_confidences = []
    nlp_confusion = Counter()
    cv_confusion = Counter()
    fusion_confusion = Counter()

    for template in EVALUATION_DATASET:
        text = template["text"]
        image_filename = template["filename"]
        expected = template["expected"]

        nlp_res = await nlp_pipeline.analyze(text, db=None)
        nlp_cat = normalize_category(nlp_res["category"])
        nlp_conf = float(nlp_res["confidence"])

        cv_res = None
        cv_cat = "Normal"
        cv_conf = 0.0
        if image_filename:
            cv_res = cv_pipeline.analyze_image(image_filename)
            cv_cat = normalize_category(cv_res["category"])
            cv_conf = float(cv_res["confidence"])

        fused = fusion_engine.fuse(nlp_res, cv_res)
        fused_cat = normalize_category(fused["fused_category"])
        fused_conf = float(fused["fused_confidence"])

        nlp_total += 1
        if nlp_cat == expected:
            nlp_correct += 1
        nlp_confidences.append(nlp_conf)
        nlp_confusion[(expected, nlp_cat)] += 1

        if image_filename:
            cv_total += 1
            if cv_cat == expected:
                cv_correct += 1
            cv_confidences.append(cv_conf)
            cv_confusion[(expected, cv_cat)] += 1

        fusion_total += 1
        if fused_cat == expected:
            fusion_correct += 1
        fusion_confidences.append(fused_conf)
        fusion_confusion[(expected, fused_cat)] += 1

        rows.append({
            "text": text,
            "filename": image_filename or "<none>",
            "expected": expected,
            "nlp": f"{nlp_cat} ({nlp_conf:.2f})",
            "cv": f"{cv_cat} ({cv_conf:.2f})" if image_filename else "<skipped>",
            "fused": f"{fused_cat} ({fused_conf:.2f})"
        })

    def mean(values):
        return sum(values) / len(values) if values else 0.0

    report_lines = [
        f"# Evaluation Results\n",
        f"Generated: {datetime.utcnow().isoformat()}Z\n",
        "\n",
        "## Summary Metrics\n",
        f"- NLP accuracy: {nlp_correct}/{nlp_total} = {nlp_correct / nlp_total:.2%}\n",
        f"- CV accuracy: {cv_correct}/{cv_total} = {cv_correct / cv_total:.2%}\n",
        f"- Fusion accuracy: {fusion_correct}/{fusion_total} = {fusion_correct / fusion_total:.2%}\n",
        f"- Mean NLP confidence: {mean(nlp_confidences):.3f}\n",
        f"- Mean CV confidence: {mean(cv_confidences):.3f}\n",
        f"- Mean Fusion confidence: {mean(fusion_confidences):.3f}\n",
        "\n",
        "## Detailed Results per Sample\n",
        "| Expected | Text Sample | Image Filename | NLP Prediction | CV Prediction | Fusion Prediction |\n",
        "| --- | --- | --- | --- | --- | --- |\n"
    ]

    for row in rows:
        text_safe = row["text"].replace("|", "\\|").replace("\n", " ")
        report_lines.append(
            f"| {row['expected']} | {text_safe[:80]}{'...' if len(text_safe) > 80 else ''} | {row['filename']} | {row['nlp']} | {row['cv']} | {row['fused']} |\n"
        )

    report_lines.append("\n## Confusion Details\n\n")
    report_lines.append("### NLP Confusion\n\n")
    report_lines.append("| Expected | Predicted | Count |\n")
    report_lines.append("| --- | --- | --- |\n")
    for (expected, predicted), count in sorted(nlp_confusion.items()):
        report_lines.append(f"| {expected} | {predicted} | {count} |\n")

    report_lines.append("\n### CV Confusion\n\n")
    report_lines.append("| Expected | Predicted | Count |\n")
    report_lines.append("| --- | --- | --- |\n")
    for (expected, predicted), count in sorted(cv_confusion.items()):
        report_lines.append(f"| {expected} | {predicted} | {count} | {count if expected==predicted else count} |\n")

    report_lines.append("\n### Fusion Confusion\n\n")
    report_lines.append("| Expected | Predicted | Count |\n")
    report_lines.append("| --- | --- | --- |\n")
    for (expected, predicted), count in sorted(fusion_confusion.items()):
        report_lines.append(f"| {expected} | {predicted} | {count} |\n")

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.writelines(report_lines)

    print(f"Wrote evaluation report to: {OUTPUT_PATH}")


if __name__ == "__main__":
    asyncio.run(evaluate())
