"""Generate the supplementary landmark rings from the existing OSM snapshot."""
import gzip
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def project(origin):
    scale = 111320 * math.cos(math.radians(origin["lat"]))
    return lambda node: [round((node["lon"] - origin["lon"]) * scale, 2),
                         round((origin["lat"] - node["lat"]) * 111320, 2)]


ZOO_ID = 23661410


def extract_zoo():
    """Animal enclosures and fences mapped inside the High Park Zoo outline.

    Geometry only: species assignments live in src/high-park-zoo.js because
    they come from the Friends of High Park Zoo master plan, not from OSM.
    """
    world = json.loads((ROOT / "public/data/high-park-expanded.osm.json").read_text())
    with gzip.open(ROOT / "tools/data/high-park-expanded.osm-source.json.gz") as source:
        elements = json.load(source)["elements"]
    nodes = {item["id"]: item for item in elements if item["type"] == "node"}
    to_local = project(world["origin"])
    ways = [item for item in elements if item["type"] == "way"]
    zoo = next(item for item in ways if item["id"] == ZOO_ID)
    outline = [to_local(nodes[n]) for n in zoo["nodes"]]
    xs, zs = [p[0] for p in outline], [p[1] for p in outline]
    west, north, east, south = min(xs) - 5, min(zs) - 5, max(xs) + 5, max(zs) + 5

    def inside(points):
        return all(west <= x <= east and north <= z <= south for x, z in points)

    enclosures, fences = [], []
    for way in ways:
        tags = way.get("tags", {})
        if tags.get("attraction") != "animal" and tags.get("barrier") != "fence":
            continue
        points = [to_local(nodes[n]) for n in way["nodes"] if n in nodes]
        if len(points) < 2 or not inside(points):
            continue
        entry = {"osmId": way["id"], "points": points}
        if tags.get("attraction") == "animal":
            enclosures.append(entry)
        else:
            entry["closed"] = way["nodes"][0] == way["nodes"][-1]
            fences.append(entry)
    enclosures.sort(key=lambda item: item["osmId"])
    fences.sort(key=lambda item: item["osmId"])
    return {
        "source": world.get("sourceUrl"),
        "sourceSha256": world.get("sourceSha256"),
        "license": "ODbL 1.0, (c) OpenStreetMap contributors",
        "zooOsmId": ZOO_ID,
        "enclosures": enclosures,
        "fences": fences,
    }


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
    zoo_target = ROOT / "src/high-park-zoo-osm.json"
    zoo_target.write_text(json.dumps(extract_zoo(), ensure_ascii=False, separators=(",", ":")) + "\n")
