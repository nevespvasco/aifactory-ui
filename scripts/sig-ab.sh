#!/usr/bin/env bash
# Visual parity of the working tree against HEAD for a batch of items (Storybook must run on :6006).
#   scripts/sig-ab.sh <story-id-filter,comma,separated> [storybook-args]      e.g. scripts/sig-ab.sh agent-queue--overview autoPlay:false
# Captures the filtered "Overview" stories with the src/ changes stashed (HEAD) twice and with them applied once, then prints the
# stories whose element count, box sizes or computed styles differ between HEAD and the working tree. A story that already differs
# between the two HEAD captures is reported as noisy (self-playing timing), not as a regression: pass args to freeze it.
set -euo pipefail
cd "$(dirname "$0")/.."
export STORY_ARGS="${2:-}"
cap() { node scripts/style-sig.mjs capture ".refs/api/$1.json" "$2" --conc=4 2>/dev/null; }
stashed=0
if ! git diff --quiet -- src .storybook; then git stash push -q -- src .storybook; stashed=1; trap '[ "$stashed" = 1 ] && git stash pop -q' EXIT; fi
cap ab-head1 "$1"; cap ab-head2 "$1"
if [ "$stashed" = 1 ]; then git stash pop -q; stashed=0; trap - EXIT; fi
cap ab-work "$1"
node -e '
const fs=require("fs");const r=f=>JSON.parse(fs.readFileSync(".refs/api/"+f+".json"));const h1=r("ab-head1"),h2=r("ab-head2"),w=r("ab-work");
const eq=(x,y)=>x&&y&&x.hashes.length===y.hashes.length&&x.hashes.every((h,i)=>h===y.hashes[i]);
let same=0,noisy=[],bad=[];
for(const id of Object.keys(w)){
 if(eq(h1[id],w[id])||eq(h2[id],w[id])){same++;continue}
 if(!eq(h1[id],h2[id])){noisy.push(id);continue}
 const x=h1[id],y=w[id];let n=0,first="";const m=Math.max(x.hashes.length,y.hashes.length);
 for(let i=0;i<m;i++)if(x.hashes[i]!==y.hashes[i]){n++;first||=`${x.desc[i]??"?"} | ${y.desc[i]??"?"}`}
 bad.push(`${id}: ${n}/${m} elements differ (${x.hashes.length} vs ${y.hashes.length}); first: ${first}`)}
console.log(`identical ${same}, noisy ${noisy.length}${noisy.length?" ("+noisy.join(", ")+")":""}, DIFFERENT ${bad.length}`);bad.forEach(l=>console.log("  "+l));process.exit(bad.length?1:0)'
