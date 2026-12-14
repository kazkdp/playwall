"""Remaining Waystops parts, built in the same scene and atlas as Pippin."""

def build(part, ball, box, cord, lathe, rings, palette):
    from math import pi, sin, cos
    cream, ink, gold, copper, red, rose, jade, pine, oak, cedar, honey = palette
    plum, blue, milk, wool = '554466', '65dcf4', 'fffdea', 'ffe8c5'

    # Wool clumps wrap a dark velvet face. Eyes are a separate wake-up pose.
    part('Fleece')
    ball(wool, 0, 39, 0, 54, 34, 35, 12, 8)
    for i in range(13):
        a = 2*pi*i/13
        ball(milk if i%2 else wool, 43*cos(a), 40+6*sin(a*3), 23*sin(a), 18, 21, 18, 8, 6)
    for j in range(-2,3):
        ball(milk, j*17, 63-3*j*j, 0, 21, 19, 21, 8, 6)
    for s in [-1,1]:
        for k in [-1,1]:
            ball(plum, 32*s, 10, 18*k, 9, 10, 9, 8, 4)
    ball(cream,-58,54,0,13)
    part('Lamb', (31,43,21))
    ball(plum,34,43,32,28,26,21,14,8)
    for s in [-1,1]:
        ball(plum,34+s*28,53,32,14,7,6)
        ball(rose,34+s*30,53,36,10,4,4,8,4)
        ball(rose,34+s*16,38,48,5,2.6,2,8,4)
        for k in [-1,1]:
            cord(ink,(34+s*10,42,52),(34+s*10+5*k,44,51),1.3)
        ball(milk,34+s*11,63,40,11,10,10,8,6)
    ball(milk,34,65,43,10)
    ball('e3b092',34,31,50,11,7,6)
    ball(ink,34,34,56,4,2,2,8,4)
    ball(gold,32,19,40,6)
    part('BrightEyes', (31,43,21))
    for x in [24,44]:
        ball(ink,x,45,52,4.5,6,3)
        ball(milk,x-1,47,55,1.5,n=6,m=4)

    # A moon moth with amber eyespots, curled antennae and a postman's cap.
    part('Postmaster')
    ball(pine,0,0,0,11,13,23)
    ball(jade,0,7,14,16,14,13)
    for s in [-1,1]:
        ball(ink,s*7,8,25,3,4,2)
        cord(ink,(s*8,15,15),(s*22,32,13),1.2)
        ball(gold,s*22,32,13,3,n=6,m=4)
    ball(ink,0,19,16,15,3,14)
    ball(red,0,23,12,13,6,11)
    for s,name in [(-1,'LeftWing'),(1,'RightWing')]:
        part(name)
        for z,r,x in [(10,23,41),(-19,15,29)]:
            ball(pine,s*x,0,z,r+5,3,r,14,4)
            ball(jade,s*x,1,z,r,3,r-4,14,4)
            ball(cream,s*(x+7),2,z,r*.52,3,r*.48)
            ball(gold,s*(x+7),3,z,r*.35,3,r*.32)
            ball(plum,s*(x+7),4,z,r*.22,3,r*.2)
    part('Parcel')
    box(honey,0,17,0,62,34,43,4)
    box(cream,0,32,0,64,9,45,4)
    box(red,0,18,0,8,38,46)
    box(red,0,18,0,65,38,6)
    for s in [-1,1]:
        ball(red,s*9,42,0,10,6,4)
        ball(rose,s*10,43,0,6,4,4.3)
    ball(red,0,41,0,5)
    box(milk,15,20,22,15,10,1)
    box(jade,19,22,23,4,4,1)
    part('PostHouse')
    box(pine,0,-7,0,194,16,140,18)
    box(cream,0,42,0,147,85,102,6)
    for s in [-1,1]:
        box(oak,66*s,42,52,9,86,5)
        box(pine,41*s,49,52,38,41,5)
        box(ink,41*s,49,55,31,34,4)
        for i in range(7):
            box(red if i%2 else 'af382a',s*(7+i*13),128-i*8,0,17,14,131,3)
            box(cream,s*(7+i*11),84+3*(6-i),0,12,7*(7-i),98)
    box(oak,0,29,54,33,60,7)
    ball(gold,10,26,59,3)
    box(cedar,49,114,-23,19,57,21)
    box(oak,49,143,-23,24,9,26)
    part('LitWindows')
    for s in [-1,1]:
        for x in [-8,8]:
            for y in [41,58]:
                box(gold,41*s+x,y,58,13,14,1)

    # Folding seaside halt with a little bench, scalloped valance and a clock.
    part('Shelter')
    for s in [-1,1]:
        box(oak,62*s,65,-42,7,132,8)
        box(gold,62*s,12,-42,10,18,10)
        cord(oak,(62*s,98,-42),(62*s,130,-5),3)
        box(pine,33*s,12,-32,6,24,15)
    for j in range(3):
        box(cedar,0,23,-43+j*9,98,5,8)
    for j in range(-5,6):
        c = cream if j%2 else red
        box(c,14*j,132,-26,14,7,70)
        ball(c,14*j,128,9,7,9,3)
    ball(pine,0,139,11,18,18,5,16,6)
    ball(cream,0,139,14,15,15,4,16,6)
    cord(ink,(0,139,19),(0,151,19),1.4)
    cord(ink,(0,139,19),(7,135,19),1.4)
    part('Hanky')
    cord(oak,(0,0,0),(0,44,0),1.4)
    for j in range(4):
        box(milk if j!=3 else rose,4+j*8,34-2*sin(j),2*sin(j),8,20,2)

    # Plump five-point star with glittering cheeks and a bright bevel.
    part('Starlight')
    rows=[]
    for d,r in [(-15,5),(-7,39),(1,42),(10,36),(17,6)]:
        rows.append([(sin(i*pi/5)*r*(.55 if i%2 else 1),
                      36+cos(i*pi/5)*r*(.55 if i%2 else 1),d) for i in range(10)])
    rings(rows,lambda i,j: honey if j<2 else gold,False)
    for s in [-1,1]:
        ball(ink,s*8,37,16,2.6,4,2.7)
        ball(rose,s*13,31,15,4,2,2,8,4)
    ball(copper,0,29,17,2.2,2,1,6,4)

    # The clapper is free to swing. The same swallows visit the tank and bell.
    part('Bell')
    lathe(gold,0,0,0,[(-109,50),(-103,53),(-96,45),(-79,36),(-46,31),
                        (-33,24),(-24,8),(-21,1)],24,cap=False)
    lathe(copper,0,0,0,[(-98,48),(-94,46)],24)
    lathe(pine,0,0,0,[(-78,37),(-66,35)],24)
    cord(oak,(0,-29,0),(0,0,0),6)
    ball(red,0,0,0,12)
    for s in [-1,1]:
        ball(jade,s*19,3,0,18,8,8)
        ball(gold,s*16,-72,31,4,n=6,m=4)
    part('Clapper')
    cord(ink,(0,-60,0),(0,-124,0),3)
    ball(copper,0,-123,0,13)
    part('Swallow')
    ball(pine,0,0,0,15,15,24)
    ball(cream,0,-5,6,14,12,18)
    ball(jade,0,9,15,14)
    ball(gold,0,7,29,6,3,7)
    for s in [-1,1]:
        ball(ink,8*s,12,25,2.4,n=6,m=4)
        cord(pine,(0,0,-16),(s*9,4,-35),3)
    part('Feathers')
    for s in [-1,1]:
        for j in range(3):
            cord(jade if j==0 else pine,(s*8,0,7-j*6),(s*(46-j*6),9,-8-j*7),4)

    # Cedar stave tank, copper bands and a counterweighted blue enamel handle.
    part('Tank')
    for j in range(14):
        a=2*pi*j/14
        cord([cedar,honey,copper][j%3],(57*sin(a),52,57*cos(a)),(57*sin(a),193,57*cos(a)),14,8)
    for y in [58,84,171,191]:
        lathe(pine,0,y,0,[(-5,72),(5,72)],20)
        lathe(gold,0,y,0,[(-2,73),(1,73)],20)
    for s in [-1,1]:
        for k in [-1,1]:
            box(oak,39*s,25,39*k,12,52,12)
        cord(cedar,(43*s,5,-38),(-43*s,49,-38),5)
    lathe(jade,0,0,0,[(194,85),(201,84),(248,13),(252,1)],16)
    ball(gold,0,254,0,10)
    ball(pine,0,134,69,24,24,7)
    ball(cream,0,134,74,21,21,6)
    cord(red,(0,134,81),(10,145,81),2)
    part('Spout')
    cord(copper,(0,0,0),(0,0,236),11,12)
    for z in [5,183,230]:
        cord(gold,(0,0,z),(0,0,z+8),14,12)
    cord(copper,(0,0,231),(0,-30,231),11,12)
    cord(gold,(0,-25,231),(0,-35,231),15,12)
    ball(gold,0,0,0,17)
    part('Lever')
    cord(gold,(0,0,0),(0,59,0),5)
    cord(pine,(-34,59,0),(34,59,0),12,12)
    cord(blue,(-29,59,0),(29,59,0),13,12)
    part('WaterCan')
    lathe(jade,0,0,0,[(0,32),(7,36),(52,36),(57,31)],16,cap=False)
    for y in [6,53]:
        lathe(gold,0,y,0,[(-2,37),(3,37)],16,cap=False)
    part('Water')
    lathe(blue,0,0,0,[(0,1),(2,1)],12)
