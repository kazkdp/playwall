// Moonrise. A pair of tilted ice rings round a tiny striped gas giant.
export function planet({lathe,vertex}){
  lathe(0xff9154,0,0,0,.048,.044,.048,-.28,undefined,14);
  lathe(0xffce69,0,0,0,.049,.015,.049,-.28,undefined,14);
  function point(i,r){
    const a=i*Math.PI/12,x=r*Math.cos(a),z=r*Math.sin(a);
    return [.96*x,-.28*x-.27*z,.96*z];
  }
  for(const [inner,outer,c] of [[.059,.076,0xffe99c],[.08,.085,0xff998d]]){
    for(let i=0;i<24;i++){
      const a=point(i,inner),b=point(i,outer),d=point(i+1,inner),e=point(i+1,outer);
      for(const p of [a,b,d,b,d,e])vertex(p,c,1);
    }
  }
}
