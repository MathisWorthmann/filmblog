// Handys direkt im WLAN mit der Fernseher-App verbinden, ohne fremden Server. Die App (ab Version 1.1) stellt dafür
// einen kleinen Webserver bereit, der auch die Buzzer-Seite ausliefert. Beide Seiten bekommen Verbindungen, die sich
// wie die von PeerJS verhalten: on, send, close, open.
{
class Draht{
  constructor(senden,trennen){Object.assign(this,{senden,trennen,open:false,zu:false,rufe:{}})}
  on(was,f){(this.rufe[was]=this.rufe[was]||[]).push(f)}
  ruf(was,x){for(const f of this.rufe[was]||[])f(x)}
  send(m){if(this.open)this.senden(JSON.stringify(m))}
  auf(){this.open=true;this.ruf('open')}
  nimm(text){let m;try{m=JSON.parse(text)}catch{return}if(m&&m.t!=='da')this.ruf('data',m)}
  close(){if(this.zu)return;this.trennen();this.schluss()}
  schluss(){if(this.zu)return;this.zu=true;this.open=false;this.ruf('close')}
}
window.Heimnetz={
  // Spiel in der App: startet den Server und liefert dessen Adresse, '' wenn es nicht geht. neu(c) bekommt jedes Handy
  starten(neu){
    if(!window.FilmquizApp||!FilmquizApp.heimnetz)return '';
    const alle=new Map();
    window.tvHandy={
      auf(id){const c=new Draht(t=>FilmquizApp.handySenden(id,t),()=>FilmquizApp.handyTrennen(id));alle.set(id,c);neu(c);c.auf()},
      daten(id,t){const c=alle.get(id);if(c)c.nimm(t)},
      zu(id){const c=alle.get(id);alle.delete(id);if(c)c.schluss()}
    };
    return FilmquizApp.heimnetz();
  },
  // Handy: Seite kommt vom Fernseher selbst
  hier:location.protocol==='http:'&&location.hash==='#tv',
  verbinden(){
    const w=new WebSocket(`ws://${location.host}/handy`),c=new Draht(t=>w.send(t),()=>w.close());
    let uhr=null;
    w.onopen=()=>{if(c.zu)return;uhr=setInterval(()=>w.readyState===1&&w.send('{"t":"da"}'),4000);c.auf()};
    w.onmessage=e=>c.nimm(e.data);
    w.onclose=()=>{clearInterval(uhr);c.schluss()};
    return c;
  }
};
}
