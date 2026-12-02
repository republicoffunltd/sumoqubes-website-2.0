#!/bin/sh
# Serve the site folder for local work: http://localhost:8803/
cd "$(dirname "$0")/.." && exec python3 -m http.server 8803
