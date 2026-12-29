// Merkt sich Spielerzahl und Namen der letzten Runde und wie oft welcher Film schon dran war, nur auf diesem Gerät.
// Gespeichert wird erst ab dem Spielstart.
// IndexedDB statt localStorage, weil localStorage in der Fernseher-App abgeschaltet ist.
{
const lager=(modus,f)=>new Promise((ok,nein)=>{
  const o=indexedDB.open('filmquiz',1);
  o.onupgradeneeded=()=>o.result.createObjectStore('letzte');
  o.onerror=()=>nein(o.error);
  o.onsuccess=()=>{const t=o.result.transaction('letzte',modus),r=f(t.objectStore('letzte'));
    t.oncomplete=()=>{o.result.close();ok(r.result)};t.onerror=t.onabort=()=>{o.result.close();nein(t.error)}};
});
window.Namen={
  // {anzahl, namen} der letzten Runde oder null
  async laden(){try{
    const x=await lager('readonly',s=>s.get('runde'));
    return x&&[2,3,4].includes(x.anzahl)&&Array.isArray(x.namen)?{anzahl:x.anzahl,namen:x.namen.map(n=>String(n).slice(0,40))}:null;
  }catch{return null}}, // z. B. im privaten Modus: dann eben ohne
  // Leere Felder und zwei Spieler sind der Ausgangszustand, dann bleibt nichts gespeichert
  async merken(anzahl,namen){try{
    namen=namen.map(n=>n.trim());
    await lager('readwrite',s=>anzahl===2&&!namen.some(Boolean)?s.delete('runde'):s.put({anzahl,namen},'runde'));
  }catch{}}
};
// Wie oft ein Film auf diesem Gerät schon dran war, beide Quizze zusammen
let oft={};
window.Gespielt={
  async laden(){try{const x=await lager('readonly',s=>s.get('gespielt'));for(const id in x||{})oft[id]=(oft[id]||0)+x[id]}catch{}},
  async merken(id){
    oft[id]=(oft[id]||0)+1;
    // im Speicher hochzählen statt den eigenen Stand zu schreiben, falls das Quiz zweimal offen ist
    try{await lager('readwrite',s=>{const r=s.get('gespielt');r.onsuccess=()=>{const x=r.result||{};x[id]=(x[id]||0)+1;s.put(x,'gespielt')};return r})}catch{}
  },
  // Losgewicht: neu 1, einmal gespielt 1/2, zweimal 1/3 und so weiter, nie 0
  gewicht:id=>1/(1+(oft[id]||0))
};
}
