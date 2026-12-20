"""Train the offline *shape* classifier on randomized synthetic components.

Offline training only. A held-out render is not a field photograph.
Run with numpy, torch (CPU), opencv-python-headless.
"""
import json
import math
from pathlib import Path
import random
import cv2
import numpy as np
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
LABELS = ["guard", "housing", "flange", "belt", "unknown"]


def render(label, rng, noise):
    r, u = rng.randint, rng.uniform
    image = cv2.resize(noise.uniform(25, 220, (r(2, 8), r(2, 8))).astype("uint8"), (160, 160))
    def circle(x, y, radius, color, width=-1):
        cv2.circle(image, (int(x), int(y)), int(radius), color, width, cv2.LINE_AA)

    def line(x, y, xx, yy, color, width):
        cv2.line(image, (int(x), int(y)), (int(xx), int(yy)), color, width, cv2.LINE_AA)

    def rect(x, y, a, b, color):
        cv2.rectangle(image, (x, y), (a, b), color, -1)

    def ring(n, radius):
        for angle in np.arange(n) * math.tau / n:
            yield 80 + math.cos(angle)*radius, 80 + math.sin(angle)*radius

    for _ in range(r(1, 12)):
        line(r(0, 160), r(0, 160), r(0, 160), r(0, 160), r(15, 235), r(1, 14))
    light, dark, mid = r(145, 240), r(10, 80), r(80, 170)
    if label == "guard":
        circle(80, 80, 61, mid)
        circle(80, 80, 57, dark)
        for x,y in ring(r(4, 10), 54):
            line(80, 80, x, y, light, r(2, 5))
        for radius in range(55, 8, -r(5, 10)):
            circle(80, 80, radius, light, r(1, 3))
        circle(80, 80, r(6, 18), mid)
    elif label == "housing":
        h = r(34, 60)
        rect(11, 80-h, 149, 80+h, mid)
        for y in range(82-h, 80+h, r(5, 10)):
            line(24, y, 136, y, dark, r(2, 4))
            line(24, y+2, 136, y+2, light, 1)
        for x in (21, 139):
            line(x, 80-h, x, 80+h, dark, r(2, 7))
        if r(0, 1):
            rect(54, 80-h, 106, 80-h+r(11, 36), mid)
    elif label == "flange":
        circle(80, 80, 60, dark)
        circle(80, 80, 57, mid)
        radius = r(20, 33)
        circle(80, 80, radius+3, light)
        circle(80, 80, radius, dark)
        if r(0,1):
            circle(80, 80, radius-6, mid)
        for x,y in ring(rng.choice([4,6,8,10,12]), 45):
            circle(x, y, 7, light)
            circle(x, y, 6, dark)
    elif label == "belt":
        a,b=r(23,34),r(12,26)
        for x,radius in ((42,a),(119,b)):
            circle(x, 80, radius, mid)
            circle(x, 80, radius, dark, 5)
            circle(x, 80, radius-6, light, 2)
            circle(x, 80, radius//3, dark)
        for sign in (-1,1):
            line(42,80+sign*a,119,80+sign*b,dark,5)
    else:
        for _ in range(r(1,10)):
            if r(0,1):
                circle(r(25,135), r(25,135), r(8,65), mid, r(1,13))
            else:
                rect(r(0,90),r(0,90),r(91,159),r(91,159),r(20,220))
        if r(0,2)==0:
            circle(80,80,55,dark,r(2,8))
    warp = cv2.getRotationMatrix2D((80,80), u(-180,180), u(.78,1.16))
    warp[0,:2] *= u(.77,1.05)
    warp[:,2] = 80 - warp[:,:2] @ [80,80] + noise.uniform(-12,12,2)
    image = cv2.warpAffine(image,warp,(160,160),borderMode=cv2.BORDER_REFLECT)
    image = cv2.resize(image,(64,64),interpolation=cv2.INTER_AREA)
    image = cv2.GaussianBlur(image,(5,5),u(.25,1.05))
    image = image + noise.normal(0,u(1,13),image.shape)
    if r(0,1):
        image = 255-image
    return image.clip(0,255).astype('uint8')


def batch(n, seed):
    rng, noise = random.Random(seed), np.random.default_rng(seed)
    y = torch.arange(n) % len(LABELS)
    x = torch.tensor(np.stack([render(LABELS[i],rng,noise) for i in y.tolist()]),dtype=torch.float32)
    return ((x-x.mean((1,2),keepdim=True))/x.std((1,2),correction=0,keepdim=True).clamp(min=1))[:,None], y


def train():
    torch.manual_seed(342)
    torch.set_num_threads(5)
    x,y = batch(15000,42)
    val,truth = batch(1500,914)
    layers=[]
    a=1
    for b in [8,12,20,24]:
        layers.extend([nn.Conv2d(a,b,3,2,1), nn.ReLU()])
        a=b
    net=nn.Sequential(*layers,nn.AvgPool2d(2),nn.Flatten(),nn.Linear(96,5))
    opt=torch.optim.AdamW(net.parameters(),lr=.004)
    for epoch in range(19):
        if epoch==14:
            opt.param_groups[0]["lr"]=.0009
        for ids in torch.randperm(len(y)).split(96):
            opt.zero_grad()
            loss=nn.functional.cross_entropy(net(x[ids]),y[ids])
            loss.backward()
            opt.step()
        with torch.no_grad():
            print(epoch,float((net(val).argmax(1)==truth).float().mean()),flush=True)
    weights=[]
    for layer in net:
        if isinstance(layer,(nn.Conv2d,nn.Linear)):
            a=layer.weight.detach()
            scale=float(a.abs().max())/127
            w=(a/scale).round()
            with torch.no_grad():
                layer.weight.copy_(w*scale)
            weights.append([scale,w.int().flatten().tolist(),layer.bias.detach().tolist()])
    with torch.no_grad():
        probs=net(val).softmax(1)
        peak,pred=probs.max(1)
        ok=(peak>=.90)&(pred!=4)
        print("Synthetic validation only",len(pred),"accepted",int(ok.sum()),"correct",int((pred[ok]==truth[ok]).sum()))
    out={"labels":LABELS,"weights":weights}
    (ROOT/"static/js/part-model.js").write_text("// Generated by ml/parts.py on synthetic shapes\nexport const partModel="+json.dumps(out,separators=(',',':'))+";\n",encoding="utf8")


if __name__=="__main__":
    train()
