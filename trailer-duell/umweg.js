// Ausweichweg für die Handys: Manche Geräte finden im WLAN keinen direkten Draht zueinander (z. B. Samsung und
// Android-TV). Dann laufen die paar Spielsignale über den Vermittlungsserver von PeerJS, den beide Seiten ohnehin
// offen haben. Ein Umweg verhält sich wie eine PeerJS-Verbindung: on, send, close, open.
{
const TAKT=4000,STILL=13000; // Lebenszeichen, und nach wie viel Stille die Gegenseite als weg gilt
class Umweg{
  constructor(peer,ziel,nr){
    Object.assign(this,{peer,ziel,nr,open:false,zu:false,rufe:{},gehoert:performance.now()});
    this.uhr=setInterval(()=>{if(performance.now()-this.gehoert>STILL)this.schluss();else this.roh('da')},TAKT);
  }
  on(was,f){(this.rufe[was]=this.rufe[was]||[]).push(f)}
  ruf(was,x){for(const f of this.rufe[was]||[])f(x)}
  // Der Server reicht Nachrichten vom Typ CANDIDATE unverändert weiter, PeerJS selbst ignoriert unsere
  roh(art,m){try{this.peer.socket.send({type:'CANDIDATE',dst:this.ziel,payload:{umweg:art,nr:this.nr,m}})}catch{}}
  send(m){if(this.open)this.roh('daten',m)}
  auf(){if(this.open||this.zu)return;this.open=true;this.ruf('open')}
  close(){if(this.zu)return;this.roh('ende');this.schluss()}
  schluss(){if(this.zu)return;this.zu=true;this.open=false;clearInterval(this.uhr);this.ruf('close')}
  nimm(p){
    this.gehoert=performance.now();
    if(p.umweg==='ende')this.schluss();
    else if(p.umweg==='ja')this.auf();
    else if(p.umweg==='daten'&&this.open)this.ruf('data',p.m);
  }
}
const hoeren=(peer,f)=>peer.socket.on('message',e=>{if(e&&e.type==='CANDIDATE'&&e.payload&&e.payload.umweg)f(e.src,e.payload)});
window.Umweg={
  // Spielseite: neu(c) bekommt jedes Handy, das über den Umweg kommt
  annehmen(peer,neu){
    const alle=new Map();
    hoeren(peer,(von,p)=>{
      const k=von+' '+p.nr;let c=alle.get(k);
      if(!c){
        if(p.umweg!=='hallo')return;
        c=new Umweg(peer,von,p.nr);alle.set(k,c);c.on('close',()=>alle.delete(k));neu(c);
        c.roh('ja');c.auf();return;
      }
      if(p.umweg==='hallo')c.roh('ja');
      c.nimm(p);
    });
  },
  // Handy: ruft das Spiel über den Umweg
  verbinden(peer,ziel){
    const c=new Umweg(peer,ziel,Math.random().toString(36).slice(2,8));
    hoeren(peer,(von,p)=>{if(von===ziel&&p.nr===c.nr)c.nimm(p)});
    c.roh('hallo');return c;
  }
};
}
