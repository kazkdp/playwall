import {CylinderGeometry,IcosahedronGeometry,OctahedronGeometry} from 'three';
import {kit} from './art.js';

// The floor is 55 mm up. Pack inside the two brass rails so the loaded
// wagon still fits its original clearance on hills and tight bends.
export function freight(car){
 const loads=[];
 const cream=0xffe5ad,oak=0x83472b,red=0xdd4938,indigo=0x345992;
 function stow(k,name){
   const goods=k.finish();
   goods.name=name;
   goods.visible=false;
   loads.push(goods);
 }
 const post=kit(car);
 function parcel(x,y,z,w,h,d,wrap,string){
   post.box(wrap,x,y+h/2,z,w,h,d);
   post.box(string,x,y+h/2,z,w+.001,h+.001,.003);
   post.box(string,x,y+h/2,z,.003,h+.001,d+.001);
   post.box(cream,x+w*.23,y+h+.0002,z-d*.21,.011,.0005,.008,0,0,-.14);
 }
 parcel(0,.056,.039,.085,.048,.077,0xb37f4e,cream);
 parcel(-.012,.105,.042,.054,.029,.046,red,cream);
 parcel(.022,.056,-.04,.045,.062,.071,indigo,cream);
 parcel(-.023,.056,-.032,.04,.047,.057,cream,red);
 stow(post,'Tied parcels');

 const fruit=kit(car);
 for(const z of [-.04,.04]){
   fruit.box(oak,0,.074,z,.087,.038,.068);
   for(const side of [-1,1]){
     fruit.box(0xf6c578,side*.045,.093,z,.004,.022,.074);
     fruit.box(0xedac63,0,.093,z+side*.035,.087,.022,.004);
   }
   for(let i=-1;i<=1;i++)for(const sign of [-1,1]){
     const x=i*.028,b=z+sign*.015;
     fruit.add(new IcosahedronGeometry(.016),i===sign?0xffb52a:0xff7916,x,.105,b);
     if(i!==sign)fruit.add(new OctahedronGeometry(1).scale(.009,.003,.004),0x5f9139,x+.004,.118,b,.37);
   }
 }
 stow(fruit,'Mandarin crates');

 const plants=kit(car);
 for(let i=0;i<6;i++){
   const x=i%2?.022:-.022,z=(Math.floor(i/2)-1)*.054;
   plants.cyl(0xb75831,x,.073,z,.014,.036,.02,0,7);
   plants.cyl(0xe88850,x,.091,z,.021,.006,.021,0,7);
   for(const s of [-1,1]){
     plants.add(new OctahedronGeometry(1).scale(.006,.017,.009),s>0?0x85b946:0x318469,x+s*.008,.102,z,-s*.65);
   }
   plants.add(new IcosahedronGeometry(.018),[0xb190ff,0xffcedc,0x8acaee][i%3],x,.117+.005*Math.sin(i*4),z);
 }
 stow(plants,'Hydrangeas');

 const travel=kit(car);
 for(const s of [-1,1]){
   const z=s*.039;
   travel.box(s>0?0x397e76:oak,0,.079,z,.088,.048,.07);
   for(const x of [-.028,.028])travel.box(0xf5b353,x,.079,z,.006,.049,.071);
   const roll=new CylinderGeometry(.016,.016,.08,10).rotateZ(Math.PI/2);
   travel.add(roll,s>0?cream:indigo,0,.119,z);
   for(const x of [-.022,.022])travel.cyl(red,x,.119,z,.017,.005,.017,Math.PI/2,10);
 }
 stow(travel,'Travelling quilts');
 return loads;
}
