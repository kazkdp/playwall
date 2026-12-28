// Cloud Sea. The crease and contrasting wing tips stay legible in flight.
// The nose points along local +Z.
export function glider({vertex}){
  const nose=[0,0,.093],keel=[0,-.025,-.054];
  for(const s of [-1,1]){
    const fold=[s*.012,0,-.056],tip=[s*.078,.022,-.065];
    const stripe=[s*.059,.016,-.063];
    for(const p of [nose,keel,fold])vertex(p,0xce3463,.82);
    for(const p of [nose,fold,stripe])vertex(p,0xfff4bb,s<0?.85:1);
    for(const p of [nose,stripe,tip])vertex(p,0xff475e,1);
  }
}
