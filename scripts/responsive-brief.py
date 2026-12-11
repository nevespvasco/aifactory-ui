#!/usr/bin/env python3
"""Writes a batch brief for responsive work: python3 scripts/responsive-brief.py <batch-name> <story-id>... 
Reads .refs/responsive-before.csv and .refs/api/resp-folders.json; output .refs/api/batches/responsive/<batch-name>.md"""
import csv, json, sys, collections
name, ids = sys.argv[1], sys.argv[2:]
rows = list(csv.DictReader(open('.refs/responsive-before.csv')))
folders = json.load(open('.refs/api/resp-folders.json'))
out = [f"# Batch {name}\n", "Brief: .refs/api/batches/responsive/PROMPT.md. Items (story id -> folder) and measured failures before any work:\n"]
for i in ids:
    out.append(f"## {i}  ->  {folders.get(i)}")
    by = collections.OrderedDict()
    for r in rows:
        if r['id'] == i and r['status'] == 'FAIL':
            by.setdefault((r['variant'], r['width']), r['detail'][:230])
    for (v, w), d in by.items():
        out.append(f"- {v}@{w}: {d}")
    out.append("")
open(f'.refs/api/batches/responsive/{name}.md', 'w').write("\n".join(out))
print(name, len(ids), 'items')
