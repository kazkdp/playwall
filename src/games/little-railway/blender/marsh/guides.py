import json
def protected():
    boxes=json.loads((base/'clearance.json').read_text())
    quads=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    return [v for box in boxes for v in box],[tuple(i+j for j in q) for i in range(0,8*len(boxes),8) for q in quads]
