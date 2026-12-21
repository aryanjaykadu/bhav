"""Compile an offline, directed road graph from an OSM Overpass snapshot.

Source query and checksum are recorded in the generated metadata. Distances
are metre-scale haversine lengths along way geometry. Retain source node
positions for snapping and road geometry. Conservative truck-access filtering
does not replace checking posted restrictions.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math

ROOT=Path(__file__).resolve().parents[1]
BOUNDS=[26.94,79.78,27.16,80.05]
QUERY='[out:json][timeout:60];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|track)(_link)?$"](26.94,79.78,27.16,80.05);out geom;'
def meters(a,b):
    y1,x1,y2,x2=map(math.radians,[*a,*b])
    d=math.sin((y2-y1)/2)**2+math.cos(y1)*math.cos(y2)*math.sin((x2-x1)/2)**2
    return max(1,round(6371000*2*math.asin(min(1,math.sqrt(d)))))
def allowed(tags):
    if tags.get("highway")=="track" or tags.get("service") in {"driveway","parking_aisle","drive-through"}:
        return False
    if any(tags.get(key) in {"no","private","destination","delivery","customers","agricultural","forestry"} for key in ("access","vehicle","motor_vehicle","motorcar","hgv")):
        return False
    if tags.get("construction") or tags.get("highway")=="construction":
        return False
    # Exclude ways with explicit weight/height/width limits or conditional rules.
    return not any(key.startswith(("maxweight","maxheight","maxwidth","maxaxleload","hgv:conditional","motor_vehicle:conditional","access:conditional")) for key in tags)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("snapshot",type=Path,nargs="?")
    parser.add_argument("--bounds",type=float,nargs=4,default=BOUNDS,metavar=("SOUTH","WEST","NORTH","EAST"))
    parser.add_argument("--name",default="Kannauj")
    parser.add_argument("--output",type=Path,default=ROOT/"static/js/road-pack.js")
    parser.add_argument("--fetch",action="store_true")
    args=parser.parse_args()
    south,west,north,east=args.bounds
    if not (-90<=south<north<=90 and -180<=west<east<=180 and north-south<=.5 and east-west<=.5):
        raise ValueError("Use a bounded local area of at most half a degree per side")
    query=QUERY.replace("26.94,79.78,27.16,80.05",",".join(str(x) for x in args.bounds))
    if args.fetch:
        import requests
        response=requests.get("https://overpass-api.de/api/interpreter",params={"data":query},timeout=120,
                              headers={"User-Agent":"Bhav offline road pack builder"})
        response.raise_for_status()
        raw=response.content
        if args.snapshot:
            args.snapshot.write_bytes(raw)
    elif args.snapshot:
        raw=args.snapshot.read_bytes()
    else:
        parser.error("Pass a snapshot or --fetch")
    source=json.loads(raw)
    if not source.get("elements") or not source.get("osm3s",{}).get("timestamp_osm_base"):
        raise ValueError("Incomplete Overpass snapshot")
    coords={}
    directed=[]
    for way in source["elements"]:
        tags=way.get("tags",{})
        if not allowed(tags):
            continue
        points=[(point["lat"],point["lon"]) for point in way["geometry"]]
        nodes=way["nodes"]
        if len(nodes)!=len(points):
            raise ValueError("Invalid geometry")
        coords.update(zip(nodes,points))
        one=tags.get("oneway")
        forward=one!="-1"
        backward=one not in {"yes","1","true"} and (one in {"no","0","false","-1"} or
                 tags.get("junction")!="roundabout" and tags.get("highway")!="motorway")
        if one in {"reversible","alternating"}:
            continue
        for a,b,p,q in zip(nodes,nodes[1:],points,points[1:]):
            if a==b:
                continue
            d=meters(p,q)
            if forward:
                directed.append((a,b,d))
            if backward:
                directed.append((b,a,d))
    ids=sorted({n for a,b,_ in directed for n in (a,b)})
    index={node:i for i,node in enumerate(ids)}
    adjacency=[{} for _ in ids]
    for a,b,d in directed:
        row=adjacency[index[a]]
        target=index[b]
        row[target]=min(d,row.get(target,d))
    positions=[round(v*100000) for node in ids for v in coords[node]]
    offsets=[0]
    edges=[]
    for row in adjacency:
        for target,distance in sorted(row.items()):
            edges.extend([target,distance])
        offsets.append(len(edges)//2)
    pack={"source":"OpenStreetMap contributors","license":"ODbL-1.0","date":source["osm3s"]["timestamp_osm_base"],
          "name":args.name,"bounds":args.bounds,"query":query,"sha256":hashlib.sha256(raw).hexdigest(),
          "positions":positions,"offsets":offsets,"edges":edges}
    out=args.output
    payload=json.dumps(pack,separators=(",",":"))
    if len(ids)>50000 or len(edges)//2>150000 or len(payload.encode("utf8"))>1500000:
        raise ValueError("Area exceeds phone pack limit; choose a smaller bounding box")
    out.write_text(("// Generated by scripts/build_roads.py from OpenStreetMap data. ODbL 1.0.\nexport const kannaujRoadPack="+payload+";\n") if out.suffix==".js" else payload,encoding="utf8")
    print("Nodes",len(ids),"directed edges",len(edges)//2,"bytes",out.stat().st_size)
if __name__=="__main__":
    main()
