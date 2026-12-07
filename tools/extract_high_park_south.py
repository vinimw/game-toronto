"""Generate the supplementary landmark rings from the existing OSM snapshot."""
import gzip
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def extract():
    world = json.loads((ROOT / "public/data/high-park-expanded.osm.json").read_text())
    with gzip.open(ROOT / "tools/data/high-park-expanded.osm-source.json.gz") as source:
        elements = json.load(source)["elements"]
    nodes = {item["id"]: item for item in elements if item["type"] == "node"}
    origin = world["origin"]
    scale = 111320 * math.cos(math.radians(origin["lat"]))
    result = []
    for way_id in (23661410, 203862363):
        way = next(item for item in elements if item["type"] == "way" and item["id"] == way_id)
        points = [[round((nodes[n]["lon"] - origin["lon"]) * scale, 2),
                   round((origin["lat"] - nodes[n]["lat"]) * 111320, 2)] for n in way["nodes"]]
        result.append({"osmId": way_id, "name": way["tags"]["name"], "points": points})
    return result


if __name__ == "__main__":
    target = ROOT / "src/high-park-south-osm.json"
    target.write_text(json.dumps(extract(), ensure_ascii=False, indent=2) + "\n")
