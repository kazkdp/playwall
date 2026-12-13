"""Coordinates in metres, X right, Y into portal, Z up."""
def box(x,y,z):
    return [(a,b,c) for a in x for b in y for c in z]

centres={'LR_Home':-.36, 'LR_Post':.36}
bounds=(.160,-.077,.096,-.163,.283)
keep=[]
lights=[]
for c in centres.values():
    keep.append(box((c-.081,c+.081),(-.09,.11),(-.046,.194)))
    lights.append((c,.031,-.13))
    for dx in (-.118,.118):
        x=c+dx
        lights.append((x,-.044,.069))
        keep.append(box((x-.0075,x+.0075),(-.09,-.0545),(.058,.080)))
