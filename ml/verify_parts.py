"""Replay the held-out shapes through the shipped JavaScript, including rejection."""
import random
import subprocess
import cv2
import numpy as np
from parts import LABELS, ROOT, render

rng, noise = random.Random(914), np.random.default_rng(914)
truth = LABELS * 300
images = [render(label, rng, noise) for label in truth]
script = """
import {readFileSync} from 'node:fs';
import {identify} from './static/js/parts.js';
const data=readFileSync(0), pixels=new Uint8Array(16384);
for(let offset=0;offset<data.length;offset+=4096){
  for(let i=0;i<4096;i++) pixels.fill(data[offset+i],4*i,4*i+3);
  console.log(identify(pixels)?.part||'-');
}
"""
pred = subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT,
                      input=b"".join(images), capture_output=True, check=True).stdout.decode().splitlines()
assert len(pred) == len(truth)
print("Simulated only", len(pred), "suggested", len(pred)-pred.count("-"),
      "correct", sum(a == b for a,b in zip(truth,pred)))
(ROOT / "build").mkdir(exist_ok=True)
for label in LABELS[:-1]:
    idx = next(i for i,y in enumerate(pred) if y == truth[i] == label)
    sample = cv2.resize(images[idx], (512,512), interpolation=cv2.INTER_NEAREST)
    cv2.imwrite(str(ROOT / "build" / f"synthetic-{label}.jpg"), sample)
