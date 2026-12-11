"""Regenerate the Deep Time Earth map assets with Python, pyshp and shapely.

Example: python scripts/build-deep-time-maps.py --cache /tmp/deep-time-data
The upstream archives are checked before use. No network calls occur at runtime.
"""

import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

import shapefile
from shapely.geometry import shape


AGES = (40, 70, 150, 230, 375, 510)
RECORD = "https://zenodo.org/records/7994000"
PALEO_FILE = "paleocoastlines_v7_shapefiles.zip"
MODERN_FILE = "ne_110m_land.zip"
SOURCES = {
    PALEO_FILE: (
        f"https://zenodo.org/api/records/7994000/files/{PALEO_FILE}/content",
        "c3b1edd43385f99eb99e60544bd4b14bc89cf54d66029a76910a1be08af4ec61",
    ),
    MODERN_FILE: (
        f"https://naturalearth.s3.amazonaws.com/110m_physical/{MODERN_FILE}",
        "1926c621afd6ac67c3f36639bb1236134a48d82226dc675d3e3df53d02d2a3de",
    ),
}


def archive(cache, filename):
    url, digest = SOURCES[filename]
    local = cache / filename
    if not local.is_file():
        request = Request(url, headers={"User-Agent": "The Nucleon map builder"})
        with urlopen(request, timeout=90) as response:
            local.write_bytes(response.read())
    if sha256(local.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Source archive differs from the verified release: {filename}")
    return ZipFile(local)


def ring_path(ring):
    # Half-pixel source units. Equirectangular map, north upward, central meridian 0.
    # Keeping the source's explicit map-edge closures preserves the antimeridian
    # splits and the land that wraps around a pole.
    pixels = []
    for lon, lat in ring.coords:
        x, y = round((lon + 180) * 4), round((90 - lat) * 4)
        if not pixels or (x, y) != pixels[-1]:
            pixels.append((x, y))
    if pixels and pixels[-1] == pixels[0]:
        pixels.pop()
    if len(set(pixels)) < 3:
        return ""
    x0, y0 = pixels[0]
    path = [f"M{x0} {y0}l"]
    for x, y in pixels[1:]:
        path.append(f"{x-x0} {y-y0} ")
        x0, y0 = x, y
    return "".join(path).rstrip() + "z"


def layer(dataset, prefix, name, fill, stroke, width):
    components = {ext: BytesIO(dataset.read(prefix + "." + ext)) for ext in ("shp", "shx", "dbf")}
    paths = []
    with shapefile.Reader(**components) as reader:
        for record in reader.iterShapes():
            geometry = shape(record.__geo_interface__).simplify(0.43, preserve_topology=True)
            polygons = geometry.geoms if geometry.geom_type == "MultiPolygon" else [geometry]
            for polygon in polygons:
                exterior = ring_path(polygon.exterior)
                if exterior:
                    paths.append(exterior + "".join(ring_path(hole) for hole in polygon.interiors))
    return f'<g id="{name}" fill="{fill}" stroke="{stroke}" stroke-width="{width:g}">\n' + "\n".join(
        f'<path d="{path}"/>' for path in paths
    ) + "\n</g>"


def build(cache, target):
    directory = target / "maps"
    directory.mkdir(parents=True, exist_ok=True)
    cache.mkdir(parents=True, exist_ok=True)
    with archive(cache, PALEO_FILE) as paleo, archive(cache, MODERN_FILE) as modern:
        for age in (0, *AGES):
            if age:
                title = f"Reconstructed Earth at {age} million years ago"
                credit = "Adapted from Kocsis and Scotese (2023), PaleoMAP PaleoCoastlines v7.3, CC BY 4.0; doi:10.5281/zenodo.7994000. Generalized and recolored."
                layers = [
                    layer(paleo, f"CM/{age}Ma_CM_v7", "margin", "#294653", "#42636b", 0.8),
                    layer(paleo, f"CS/{age}Ma_CS_v7", "land", "#719485", "#b3c9ac", 1.15),
                ]
            else:
                title = "Present-day Earth"
                credit = "Made with Natural Earth, 1:110m Land v4.1.0. Public domain. Generalized and recolored."
                layers = [layer(modern, "ne_110m_land", "land", "#719485", "#b3c9ac", 1.15)]
            data = "\n".join([
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360" role="img">',
                f"<title>{title}</title>", f"<desc>{credit}</desc>",
                '<g transform="scale(.5)" fill-rule="evenodd" stroke-linejoin="round">',
                *layers, "</g></svg>", "",
            ])
            (directory / f"{age}.svg").write_text(data, encoding="utf-8", newline="\n")
    manifest = {
        "model": "PaleoMAP PaleoCoastlines v7.3 · A. T. Kocsis and C. R. Scotese",
        "sourceUrl": RECORD, "license": "CC BY 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        "paperUrl": "https://doi.org/10.1016/j.earscirev.2020.103463",
        "note": "The coastlines show modeled high sea levels for each interval. The submerged continental margin extends to the model’s 1,400-metre depth contour. Outlines have been simplified and recolored for display.",
        "rotation": "PaleoMAP v19o_r1c; age-specific site rotations from modern plate polygons, anchor plate 0.",
        "inputFiles": "paleocoastlines_v7_shapefiles.zip (CS exposed land and CM continental margins); paleomap_global_plate_model_v19o_r1c.zip (GPML partitions and rotation table)",
        "projection": "Equirectangular, 0° central meridian; x = 2(lon + 180), y = 2(90 − lat); viewBox 0 0 720 360",
        "modernSource": "Natural Earth · 1:110m Land v4.1.0",
        "modernSourceUrl": "https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/",
        "modernLicense": "Public domain", "modernLicenseUrl": "https://www.naturalearthdata.com/about/terms-of-use/",
        "slices": {str(age): {"ageMa": age, "file": f"/deep-time/maps/{age}.svg"} for age in (0, *AGES)},
    }
    (target / "maps.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1]/"public"/"deep-time")
    args = parser.parse_args()
    build(args.cache, args.output)
