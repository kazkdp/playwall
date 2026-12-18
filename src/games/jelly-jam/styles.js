// The pulse is used for demonstrations and accompaniment. A player's
// own timing always drives the melody.
export const styles = [
  { name:'Classic', pulse:.48, light:[.39,.12,.56], velvet:[.55,.105,.64],
    round:0, vibrato:1, gain:1, steps:[60,64,67] },
  { name:'Jazz', pulse:.45, light:[.05,.26,.34], velvet:[.035,.42,.43],
    round:.14, vibrato:.78, gain:1, steps:[55,58,64] },
  { name:'Disco', pulse:.38, light:[.31,.06,.53], velvet:[.69,.055,.47],
    round:-.16, vibrato:.55, gain:.94, steps:[60,67,72] },
  { name:'Opera', pulse:.59, light:[.43,.09,.19], velvet:[.76,.065,.15],
    round:-.22, vibrato:2.35, gain:.94, steps:[55,60,64] },
  { name:'Dreams', pulse:.62, light:[.065,.15,.39], velvet:[.12,.24,.65],
    round:.42, vibrato:.47, gain:.7, steps:[64,67,74] },
];

const key='playwall.jelly-jam.v1';
export const secrets=['visitor','baby','hiccup','imitation','swap','birthday','rainbow','audience','sleep','hide'];

// No dates, raw taps, accounts or hand samples. Keep a bounded preference
// per style and a set of discoveries. Private browsing can deny storage.
export function memories(storage) {
  let data;
  try { data=JSON.parse((storage ?? globalThis.localStorage)?.getItem(key)); } catch {}
  const known=secrets.filter(s=>Array.isArray(data?.found) && data.found.includes(s));
  const votes=styles.map((_,i)=>{
    const v=data?.votes?.[i];
    return Number.isInteger(v) && v>=0 && v<=64 ? v : 0;
  });
  let favourite=votes.indexOf(Math.max(...votes)), dirty=false;
  function save() {
    if (!dirty) return;
    try {
      (storage ?? globalThis.localStorage)?.setItem(key,JSON.stringify({votes,found:known}));
      dirty=false;
    } catch {}
  }
  return {
    favourite, known, save,
    play(i) {
      if (votes[i]>=64) for(let j=0;j<votes.length;j++) votes[j]>>=1;
      votes[i]++;
      dirty=true;
    },
    find(s) {
      if (!secrets.includes(s) || known.includes(s)) return;
      known.push(s);
      dirty=true;
    },
  };
}
