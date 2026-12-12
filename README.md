# Tube Trainer

Learn every London Underground, Elizabeth line and DLR station in zones 1–2 (plus Overground, toggle): which lines each station is on and its neighbours.

- **Learn**: study a line, then type its stations back in order.
- **Map**: name the blank stations on the map.
- **Quiz**: type a station's lines and neighbours. Spaced repetition brings weak stations back sooner.

Works offline. Open in Safari → Share → Add to Home Screen. Progress is stored on the device.

Data: station order per line is hand-checked in `tools/routes.py`; zones and coordinates from Oliver O'Brien's open dataset (github.com/oobrien/vis). Rebuild with `python3 tools/build_data.py <dataset-dir>` then `python3 tools/layout.py` (our own tube-style schematic layout, computed from geography; not traced from any published map).
Not affiliated with TfL.
