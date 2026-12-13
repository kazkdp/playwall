import json
def protected():
    boxes=json.loads((base/'clearance.json').read_text())
    # Cargo crew, jetty and the rope of lanterns behind the train.
    for a,b,c in [((-.122,.209),(1.824,2.055),(-.049,.395)),((-.255,.052),(2.266,2.307),(.082,.424))]:
        boxes.append([(x,y,z) for x in a for y in b for z in c])
    quads=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    return [v for box in boxes for v in box],[tuple(i+j for j in q) for i in range(0,8*len(boxes),8) for q in quads]
