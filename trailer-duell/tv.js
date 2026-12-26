// Filmquiz auf dem Fernseher (?tv): Bedienung mit Pfeiltasten, OK und Zurück.
// Arbeitet nur mit dem, was auf der Seite sichtbar ist, und kennt den Spielablauf nicht.
{
const $=id=>document.getElementById(id);
const ZIEL='button,a[href],input,select';
const da=e=>!!e&&!e.disabled&&e.getClientRects().length>0;
const ziele=()=>[...document.querySelectorAll(ZIEL)].filter(da);
const VORRANG=['#judge button','#cpanel button','.gold','#wahl a.poster','#more','button'];

function fokus(e){if(e){e.focus({preventScroll:true});e.scrollIntoView({block:'nearest'})}}
const markiert=()=>{const e=document.activeElement;return da(e)&&e.matches(ZIEL)?e:null};
function vorgabe(){for(const s of VORRANG){const e=[...document.querySelectorAll(s)].find(da);if(e){fokus(e);return}}}

// Verschwindet der markierte Knopf oder beginnt eine neue Runde, springt die Markierung auf den wichtigsten Knopf
let lage='',tippt=null;
function pflege(){
  for(const e of document.querySelectorAll('input'))if(e!==tippt)e.readOnly=true;
  const neu=$('game').hidden?'':$('game').dataset.phase||'',runde=neu==='idle'&&lage!=='idle';lage=neu;
  if(runde||!markiert())vorgabe();
}
setInterval(pflege,120);

function gehe(dx,dy){
  const a=markiert();if(!a){vorgabe();return}
  const r=a.getBoundingClientRect();let best=null,min=1/0;
  for(const e of ziele()){
    if(e===a)continue;
    const q=e.getBoundingClientRect();
    const vor=dx?(dx>0?q.left-r.right:r.left-q.right):(dy>0?q.top-r.bottom:r.top-q.bottom);
    if(vor<-4)continue; // liegt nicht in dieser Richtung
    const luecke=dx?Math.max(0,q.top-r.bottom,r.top-q.bottom):Math.max(0,q.left-r.right,r.left-q.right);
    const mitte=dx?Math.abs(q.top+q.bottom-r.top-r.bottom)/2:Math.abs(q.left+q.right-r.left-r.right)/2;
    const w=Math.max(0,vor)+luecke*3+mitte*.3;
    if(w<min){min=w;best=e}
  }
  fokus(best);
}

// Namensfelder öffnen die Bildschirmtastatur erst nach OK, nicht schon beim Darüberlaufen
function tippen(e){tippt=e;e.readOnly=false;e.select();if(window.FilmquizApp)FilmquizApp.tastatur()}
function fertig(){if(tippt){tippt.readOnly=true;tippt=null}}
document.addEventListener('focusout',fertig);

function ok(){
  const e=markiert();if(!e){vorgabe();return}
  if(e.tagName==='INPUT'){if(tippt){fertig();fokus($('go'))}else tippen(e);return}
  if(e.tagName==='SELECT'){e.selectedIndex=(e.selectedIndex+1)%e.length;e.dispatchEvent(new Event('change',{bubbles:true}));return}
  e.click();pflege();
}

let hinweisBis=0,hinweis=null;
function hinweisAus(){hinweisBis=0;if(hinweis){hinweis.remove();hinweis=null}}
// Wird auch von der App bei der Zurück-Taste aufgerufen. false heißt: Auswahlseite, App schließen
window.tvZurueck=()=>{
  if(tippt){fertig();return true}
  if(!$('game').hidden){
    if(performance.now()<hinweisBis){hinweisAus();$('quit').click();pflege();return true}
    hinweisAus();hinweis=document.createElement('div');hinweis.className='tvhinweis';hinweis.textContent='Nochmal Zurück drücken beendet das Spiel';
    document.body.append(hinweis);hinweisBis=performance.now()+3000;
    const h=hinweis;setTimeout(()=>{if(h===hinweis)hinweisAus()},3000);
    return true;
  }
  if(!$('win').hidden){$('restart').click();return true}
  if(!$('start').hidden){location.hash='';return true}
  return false;
};

const RICHTUNG={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
// Die App ruft das für Pfeile und OK direkt auf, im Browser kommt es von der Tastatur. true heißt: verarbeitet
window.tvTaste=k=>{
  const d=RICHTUNG[k];
  if(d){if(tippt&&d[0])return false;gehe(...d);return true}
  if(k==='Enter'){ok();return true}
  return false;
};
addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.repeat){e.preventDefault();return}
  if(tvTaste(e.key)){e.preventDefault();e.stopPropagation()}
  else if(e.key==='Escape'){e.preventDefault();tvZurueck()}
  else if(e.key==='MediaPlayPause'||e.key==='MediaPlay'){if(da($('play'))){e.preventDefault();$('play').click()}}
},true);
pflege();
}
