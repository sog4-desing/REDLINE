import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, get, update, runTransaction } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const firebaseConfig={apiKey:'AIzaSyBt4XrlAywCIcHL2V8z-icvMlZwSa4YKS8',authDomain:'autoscope-7a117.firebaseapp.com',databaseURL:'https://autoscope-7a117-default-rtdb.europe-west1.firebasedatabase.app',projectId:'autoscope-7a117',storageBucket:'autoscope-7a117.firebasestorage.app',messagingSenderId:'1026610662570',appId:'1:1026610662570:web:451db642cdf2dfa09e14d3'};
const firebaseApp=initializeApp(firebaseConfig),firebaseAuth=getAuth(firebaseApp),firebaseDb=getDatabase(firebaseApp);
let activeUser=null,profileReady=Promise.resolve(null);
const accountStatus=document.getElementById('accountStatus');
const accountNavLabel=document.getElementById('accountNavLabel');
function updateAccountNav(pseudo){if(accountNavLabel)accountNavLabel.textContent=pseudo?'MON COMPTE · '+pseudo:'CRÉER UN COMPTE'}
function safeModelKey(value){return (value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,70)}
function setAccountStatus(message,isError=false){if(accountStatus){accountStatus.textContent=message;accountStatus.classList.toggle('account-error',isError)}}
const aboutModal=document.getElementById('aboutModal');
document.getElementById('learnMoreOpen')?.addEventListener('click',()=>{aboutModal.hidden=false;document.getElementById('learnMoreClose')?.focus()});
function closeAbout(){if(aboutModal)aboutModal.hidden=true;document.getElementById('learnMoreOpen')?.focus()}
let lastPanelTrigger=null;
function openPanel(id,trigger){const panel=document.getElementById(id);if(!panel)return;document.querySelectorAll('.panel-view').forEach(item=>item.classList.remove('panel-open'));panel.classList.add('panel-open');document.body.classList.add('panel-lock');lastPanelTrigger=trigger;panel.querySelector('[data-close-panel]')?.focus()}
function closePanels(){document.querySelectorAll('.panel-view').forEach(item=>item.classList.remove('panel-open'));document.body.classList.remove('panel-lock');lastPanelTrigger?.focus();lastPanelTrigger=null}
document.querySelectorAll('[data-open-panel]').forEach(button=>button.addEventListener('click',()=>openPanel(button.dataset.openPanel,button)));
document.querySelectorAll('.panel-view [data-close-panel]').forEach(button=>button.addEventListener('click',closePanels));
document.getElementById('accountNav')?.addEventListener('click',event=>openPanel('account',event.currentTarget));
document.getElementById('learnMoreClose')?.addEventListener('click',closeAbout);
aboutModal?.querySelectorAll('[data-close-about]').forEach(node=>node.addEventListener('click',closeAbout));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&aboutModal&&!aboutModal.hidden)closeAbout();if(event.key==='Escape'&&document.body.classList.contains('panel-lock'))closePanels()});
onAuthStateChanged(firebaseAuth,user=>{
 activeUser=user||null;
 if(!user){setAccountStatus('Connexion anonyme indisponible. Réessaie quand tu es en ligne.',true);return}
 profileReady=get(ref(firebaseDb,'profiles/'+user.uid)).then(snapshot=>{
  const profile=snapshot.val();
  if(profile?.pseudo){document.getElementById('nicknameInput').value=profile.pseudo;updateAccountNav(profile.pseudo);setAccountStatus('Connecté sous le pseudo '+profile.pseudo+'.')}
  else{updateAccountNav('');setAccountStatus('Choisis un pseudo pour participer au classement.')}
  loadLeaderboards();
  return profile||null;
 }).catch(error=>{console.warn('Lecture du profil refusée',error);setAccountStatus('Connexion prête. Configure les règles de la base pour utiliser le classement.',true);return null});
});
signInAnonymously(firebaseAuth).catch(error=>{console.error(error);setAccountStatus('Connexion anonyme indisponible sur ce site. Vérifie les domaines autorisés.',true)});
document.getElementById('accountForm')?.addEventListener('submit',async event=>{
 event.preventDefault();const input=document.getElementById('nicknameInput'),pseudo=input.value.trim().replace(/\s+/g,' ');
 if(pseudo.length<3||pseudo.length>20){setAccountStatus('Choisis un pseudo de 3 à 20 caractères.',true);return}
 if(!activeUser){setAccountStatus('La connexion se prépare. Réessaie dans un instant.',true);return}
 const button=document.getElementById('nicknameSave');button.disabled=true;
 try{const prior=(await profileReady)||{};const next={...prior,pseudo,updatedAt:Date.now()};await update(ref(firebaseDb,'profiles/'+activeUser.uid),{pseudo,updatedAt:next.updatedAt});profileReady=Promise.resolve(next);updateAccountNav(pseudo);setAccountStatus('Bienvenue, '+pseudo+'.');notice('Compte enregistré.');loadLeaderboards()}
 catch(error){console.error(error);setAccountStatus('Impossible d’enregistrer le pseudo. La base doit autoriser ton compte.',true)}
 finally{button.disabled=false}
});
async function loadLeaderboards(){
 try{
  const snapshot=await get(ref(firebaseDb,'profiles')),profiles=snapshot.val()||{},modelCounts={};
  const users=Object.values(profiles).filter(p=>p&&typeof p.pseudo==='string').map(p=>{const models=p.models&&typeof p.models==='object'?Object.keys(p.models):[];for(const key of models){const title=p.models[key]?.title||key;modelCounts[title]=(modelCounts[title]||0)+1}return {pseudo:p.pseudo,count:models.length}}).sort((a,b)=>b.count-a.count||a.pseudo.localeCompare(b.pseudo)).slice(0,10);
  const popular=Object.entries(modelCounts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,10);
  renderRanking('modelLeaderboard',users.map(x=>({label:x.pseudo,value:x.count+' modèle'+(x.count>1?'s':'')})),'Aucun compte classé pour le moment.');
  renderRanking('popularLeaderboard',popular.map(([label,count])=>({label,value:count+' personne'+(count>1?'s':'')})),'Aucun modèle enregistré pour le moment.');
 }catch(error){console.warn('Classement indisponible',error);renderRanking('modelLeaderboard',[],'Classement en attente de configuration.');renderRanking('popularLeaderboard',[],'Classement en attente de configuration.')}
}
function renderRanking(id,rows,empty){const list=document.getElementById(id);if(!list)return;list.replaceChildren();if(!rows.length){const li=document.createElement('li');li.className='ranking-empty';li.textContent=empty;list.append(li);return}rows.forEach((row,index)=>{const li=document.createElement('li');li.className='ranking-row';const rank=document.createElement('b');rank.textContent=String(index+1).padStart(2,'0');const label=document.createElement('span');label.textContent=row.label;const value=document.createElement('strong');value.textContent=row.value;li.append(rank,label,value);list.append(li)})}
async function recordRankedModel(result){
 if(!activeUser||!result||!result.make||!result.model||result.model==='Photos enregistrées')return;
 const profile=(await profileReady)||{};if(!profile.pseudo)return;
 const key=safeModelKey(result.make+'_'+result.model);if(!key)return;
 const transaction=await runTransaction(ref(firebaseDb,'profiles/'+activeUser.uid+'/models'),current=>({...current,[key]:{title:result.make+' '+result.model,addedAt:Date.now()}}));
 const latest=(await profileReady)||{};profileReady=Promise.resolve({...latest,models:transaction.snapshot.val()||{}});
 await profileReady;await loadLeaderboards();
}
loadLeaderboards();

const CARS = [
['Abarth','500e','citadine'],['Alfa Romeo','Giulia','berline'],['Alfa Romeo','Tonale','SUV'],
['Audi','A1','citadine'],['Audi','A3','compacte'],['Audi','A4','berline'],['Audi','A6','berline'],['Audi','Q3','SUV'],['Audi','Q5','SUV'],['Audi','TT','sportive'],
['BMW','Série 1','compacte'],['BMW','Série 3','berline'],['BMW','Série 5','berline'],['BMW','X1','SUV'],['BMW','X3','SUV'],['BMW','M3','sportive'],
['Citroën','C1','citadine'],['Citroën','C2','citadine'],['Citroën','C3','citadine'],['Citroën','C4','compacte'],['Citroën','C4 Picasso','monospace'],['Citroën','C5 Aircross','SUV'],['Citroën','Saxo','citadine'],['Citroën','Xsara','compacte'],['Cupra','Formentor','SUV'],['Cupra','Leon','compacte'],
['Dacia','Sandero','citadine'],['Dacia','Logan','berline'],['Dacia','Duster I (2010–2017)','SUV'],['Dacia','Duster II (2017–2024)','SUV'],['Dacia','Duster III (depuis 2024)','SUV'],['Dacia','Spring','citadine'],['Dacia','Jogger','break'],['DS Automobiles','DS 3','citadine'],['Fiat','500','citadine'],['Fiat','Panda','citadine'],['Fiat','Punto','citadine'],['Fiat','Tipo','compacte'],
['Ford','Ka','citadine'],['Ford','Fiesta','citadine'],['Ford','Focus','compacte'],['Ford','Mondeo','berline'],['Ford','Puma','SUV'],['Ford','Kuga','SUV'],['Ford','Mustang','sportive'],
['Honda','Jazz','citadine'],['Honda','Civic','compacte'],['Honda','Accord','berline'],['Honda','CR-V','SUV'],['Hyundai','i10','citadine'],['Hyundai','i20','citadine'],['Hyundai','i30','compacte'],['Hyundai','Tucson','SUV'],['Hyundai','Ioniq 5','SUV'],
['Kia','Picanto','citadine'],['Kia','Rio','citadine'],['Kia','Ceed','compacte'],['Kia','Sportage','SUV'],['Kia','EV6','SUV'],['Mazda','Mazda 2','citadine'],['Mazda','Mazda 3','compacte'],['Mazda','Mazda 6','berline'],['Mazda','CX-5','SUV'],
['Mercedes-Benz','Classe A','compacte'],['Mercedes-Benz','Classe C','berline'],['Mercedes-Benz','Classe E','berline'],['Mercedes-Benz','GLA','SUV'],['Mercedes-Benz','GLC','SUV'],
['MINI','Cooper','citadine'],['Nissan','Micra','citadine'],['Nissan','Juke','SUV'],['Nissan','Qashqai','SUV'],['Nissan','Leaf','compacte'],['Opel','Corsa','citadine'],['Opel','Astra','compacte'],['Opel','Meriva','monospace'],['Opel','Zafira','monospace'],['Opel','Mokka','SUV'],
['Peugeot','106','citadine'],['Peugeot','107','citadine'],['Peugeot','108','citadine'],['Peugeot','206','citadine'],['Peugeot','207','citadine'],['Peugeot','208','citadine'],['Peugeot','306','compacte'],['Peugeot','307','compacte'],['Peugeot','308','compacte'],['Peugeot','407','berline'],['Peugeot','508','berline'],['Peugeot','RCZ','sportive'],['Peugeot','2008','SUV'],['Peugeot','3008','SUV'],['Peugeot','5008','SUV'],
['Porsche','911','sportive'],['Porsche','Cayenne','SUV'],['Porsche','Macan','SUV'],['Porsche','Taycan','sportive'],
['Renault','Twingo','citadine'],['Renault','Clio II','citadine'],['Renault','Clio III','citadine'],['Renault','Clio IV (2012–2019)','citadine'],['Renault','Clio V (depuis 2019)','citadine'],['Renault','Modus','monospace'],['Renault','Mégane','compacte'],['Renault','Laguna','berline'],['Renault','Scénic','monospace'],['Renault','Zoe','citadine'],['Renault','Captur','SUV'],['Renault','Arkana','SUV'],
['SEAT','Ibiza','citadine'],['SEAT','Leon','compacte'],['Škoda','Fabia','citadine'],['Škoda','Octavia','berline'],['Škoda','Kodiaq','SUV'],
['Tesla','Model 3','berline'],['Tesla','Model Y','SUV'],['Tesla','Model S','berline'],
['Toyota','Aygo','citadine'],['Toyota','Aygo X','citadine'],['Toyota','Yaris','citadine'],['Toyota','Auris','compacte'],['Toyota','Corolla','compacte'],['Toyota','Prius','berline'],['Toyota','Avensis','berline'],['Toyota','C-HR','SUV'],['Toyota','RAV4','SUV'],
['Volkswagen','Up!','citadine'],['Volkswagen','Polo','citadine'],['Volkswagen','Golf','compacte'],['Volkswagen','Scirocco','sportive'],['Volkswagen','Passat','berline'],['Volkswagen','Touran','monospace'],['Volkswagen','Tiguan','SUV'],['Volkswagen','T-Roc','SUV'],['Volkswagen','ID.3','compacte'],['Volkswagen','ID.4','SUV'],
['Volvo','XC40','SUV'],['Volvo','XC60','SUV']
].map(([make,model,body])=>({make,model,body,label:make+' '+model}));
const SPECS={
'Renault Clio':['Essence · hybride','65–145 ch','4,1–6,5 L/100 km','8,3–17,1 s','Citadine polyvalente'],
'Renault Clio (génération à confirmer)':['Essence · hybride selon génération','65–145 ch selon génération','environ 3,2–7,5 L/100 km selon moteur','environ 6,6–17 s selon version','Citadine polyvalente · génération à confirmer'],
'Renault Clio IV (2012–2019)':['Essence · diesel','75–220 ch selon version','3,2–7,5 L/100 km selon moteur','6,6–15 s selon version','Citadine polyvalente · 5 portes ou break'],
'Renault Clio V (depuis 2019)':['Essence · GPL · hybride','65–145 ch selon version','environ 4–6,5 L/100 km','environ 8–17 s','Citadine polyvalente'],
'Dacia Duster I (2010–2017)':['Essence · diesel · GPL selon version','85–125 ch env.','environ 4,7–7,5 L/100 km','environ 10–15 s','SUV compact · 4x2 ou 4x4'],
'Dacia Duster II (2017–2024)':['Essence · diesel · GPL selon version','90–150 ch env.','environ 4,5–7,5 L/100 km','environ 9–15 s','SUV compact · 4x2 ou 4x4'],
'Dacia Duster III (depuis 2024)':['Essence · GPL · hybridation légère · hybride','100–155 ch selon version','environ 5–6,5 L/100 km','selon moteur','SUV compact · 4x2 ou 4x4'],
'Dacia Duster (génération à confirmer)':['Essence · diesel · GPL ou hybride selon génération','85–155 ch selon génération','environ 4,5–7,5 L/100 km selon moteur','environ 9–15 s selon version','SUV compact · génération à confirmer'],
'Peugeot 208':['Essence · diesel · électrique','75–156 ch','4,1–6,0 L/100 km','8,2–13,2 s','Citadine polyvalente'],
'Volkswagen Golf':['Essence · diesel · hybride rechargeable','116–333 ch','1,0–7,5 L/100 km','4,6–10,2 s','Compacte'],
'Tesla Model 3':['Électrique','283–460 ch env.','13–17 kWh/100 km','3,1–6,1 s','Berline électrique'],
'Toyota Yaris':['Essence · hybride','72–280 ch','3,8–6,8 L/100 km','5,5–14,9 s','Citadine'],
'Audi A3':['Essence · diesel · hybride rechargeable','116–400 ch','1,1–8,3 L/100 km','3,8–10,1 s','Compacte premium'],
'BMW Série 3':['Essence · diesel · hybride rechargeable','150–530 ch','0,8–10,5 L/100 km','3,5–8,4 s','Berline / break premium'],
'Mercedes-Benz Classe A':['Essence · diesel · hybride rechargeable','116–421 ch','1,0–8,8 L/100 km','3,9–10,5 s','Compacte premium'],
'Tesla Model Y':['Électrique','295–514 ch env.','14–18 kWh/100 km','3,7–6,9 s','SUV électrique'],
'Citroën C3':['Essence · diesel · électrique','83–113 ch','4,5–6,0 L/100 km','10–15 s','Citadine polyvalente'],
'Nissan Qashqai':['Essence micro-hybride · e-POWER','140–190 ch','4,5–6,8 L/100 km','7,9–10,2 s','SUV compact']};
const $=id=>document.getElementById(id);
const input=$('photoInput'),drop=$('photoDrop'),preview=$('photoPreview'),button=$('analyzeBtn');
let selectedFiles=[],previewUrl=null,photoObjectUrls=[],classifierPromise=null,ocrPromise=null,lastResult=null,pendingSavedId=null;
function notice(message){$('toast').textContent=message;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2800)}
function renderPhotoSelection(){
 photoObjectUrls.forEach(URL.revokeObjectURL);photoObjectUrls=[];if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;
 const gallery=$('photoGallery');gallery.replaceChildren();
 if(!selectedFiles.length){preview.removeAttribute('src');preview.hidden=true;$('photoEmpty').hidden=false;$('imageBadge').hidden=true;$('addMorePhotos').hidden=true;gallery.hidden=true;button.disabled=true;button.innerHTML='ANALYSER UNE PHOTO <span>↗</span>';$('saveCarBtn').disabled=true;$('saveCarBtn').innerHTML='ENREGISTRER CETTE PHOTO <span>＋</span>';return}
 previewUrl=URL.createObjectURL(selectedFiles[0]);preview.src=previewUrl;preview.hidden=false;$('photoEmpty').hidden=true;$('imageBadge').hidden=false;$('addMorePhotos').hidden=false;$('imageBadge').textContent=selectedFiles.length+' PHOTO'+(selectedFiles.length>1?'S':'')+' PRÊTE'+(selectedFiles.length>1?'S':'')+' ✓';
 selectedFiles.forEach((file,index)=>{const item=document.createElement('div');item.className='photo-thumb';const image=document.createElement('img');image.alt='Photo '+(index+1);image.src=URL.createObjectURL(file);photoObjectUrls.push(image.src);const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Retirer la photo '+(index+1));remove.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();selectedFiles.splice(index,1);lastResult=null;pendingSavedId=null;renderPhotoSelection()});item.append(image,remove);gallery.append(item)});
 gallery.hidden=false;button.disabled=false;button.innerHTML='ANALYSER '+selectedFiles.length+' PHOTO'+(selectedFiles.length>1?'S':'')+' <span>↗</span>';$('saveCarBtn').disabled=false;$('saveCarBtn').innerHTML='ENREGISTRER '+(selectedFiles.length>1?'CES PHOTOS':'CETTE PHOTO')+' <span>＋</span>';pendingSavedId=null;lastResult=null;$('errorBox').hidden=true;$('results').hidden=true;
}
function addPhotos(files){
 const incoming=Array.from(files||[]);if(!incoming.length)return;let added=0;
 for(const file of incoming){if(!file.type.startsWith('image/'))continue;if(file.size>15*1024*1024){notice('Chaque photo doit faire moins de 15 Mo.');continue}if(selectedFiles.length>=5){notice('Maximum 5 photos pour une voiture.');break}selectedFiles.push(file);added++}
 if(!added){notice('Choisis des photos depuis ta galerie ou ton appareil.');return}renderPhotoSelection();notice(selectedFiles.length+' photo'+(selectedFiles.length>1?'s':'')+' prête'+(selectedFiles.length>1?'s':'')+' à analyser.');
}
input.addEventListener('change',()=>{addPhotos(input.files);input.value=''});
['dragenter','dragover'].forEach(n=>drop.addEventListener(n,e=>{e.preventDefault();drop.classList.add('drag')}));
['dragleave','drop'].forEach(n=>drop.addEventListener(n,e=>{e.preventDefault();drop.classList.remove('drag')}));
drop.addEventListener('drop',e=>addPhotos(e.dataTransfer.files));
function setProgress(info){
 const status=$('progressText');
 if(!status)return;
 if(info.status==='initiate')status.textContent='Préparation du modèle d’analyse…';
 else if(info.status==='progress'){const pct=Number.isFinite(info.progress)?Math.round(info.progress):null;status.textContent=pct===null?'Téléchargement du modèle d’IA…':'Téléchargement du modèle d’IA… '+pct+'%'}
 else if(info.status==='done')status.textContent='Modèle prêt · analyse locale de la photo…';
 else if(info.status==='ready')status.textContent='Modèle chargé · comparaison en cours…';
}
async function getClassifier(){
 if(!classifierPromise){
  classifierPromise=(async function(){
   const lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
   lib.env.allowLocalModels=false;lib.env.useBrowserCache=true;
   if(lib.env.backends&&lib.env.backends.onnx&&lib.env.backends.onnx.wasm)lib.env.backends.onnx.wasm.numThreads=1;
   return await lib.pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{progress_callback:setProgress});
  })();
  classifierPromise.catch(()=>{classifierPromise=null});
 }
 return classifierPromise;
}
async function getOCR(){
 if(!ocrPromise){
  ocrPromise=(async function(){
   const lib=await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/+esm');
   // Les badges auto utilisent presque toujours l'alphabet latin : anglais suffit,
   // et évite de télécharger un second jeu de données OCR sur mobile.
   return await lib.createWorker('eng',1,{logger:info=>{if(info.status==='recognizing text')$('progressText').textContent='Lecture des badges sur les photos…'}});
  })();
  ocrPromise.catch(()=>{ocrPromise=null});
 }
 return ocrPromise;
}
function normalizeText(value){return (value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim()}
function closeBadgeRead(read,known){
 if(read===known)return true;
 if(read.length<4||known.length<4||Math.abs(read.length-known.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<read.length&&j<known.length){if(read[i]===known[j]){i++;j++;continue}if(++edits>1)return false;if(read.length>known.length)i++;else if(known.length>read.length)j++;else{i++;j++}}
 return edits+(i<read.length||j<known.length?1:0)<=1;
}
function withTimeout(promise,milliseconds,message){return Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(message)),milliseconds))])}
function identifyFromBadge(tokens){
 const words=[...tokens];
 const has=value=>words.includes(value);
 const generation=has('IV')||has('4')&&has('CLIO')?'IV':has('III')?'III':has('II')?'II':has('V')?'V':has('I')?'I':null;
 // Les noms lus sur le hayon sont bien plus discriminants que la silhouette.
 if(has('DUSTER'))return {make:'Dacia',model:'Duster'+(generation?' '+generation:' (génération à confirmer)'),body:'SUV',key:generation==='I'?'Dacia Duster I (2010–2017)':generation==='II'?'Dacia Duster II (2017–2024)':generation==='III'?'Dacia Duster III (depuis 2024)':'Dacia Duster (génération à confirmer)'};
 if(has('CLIO'))return {make:'Renault',model:'Clio'+(generation?' '+generation:' (génération à confirmer)'),body:'citadine',key:generation==='IV'?'Renault Clio IV (2012–2019)':generation==='V'?'Renault Clio V (depuis 2019)':'Renault Clio (génération à confirmer)'};
 const matches=CARS.filter(card=>{
  const model=normalizeText(card.model.replace(/\([^)]*\)/g,'' )).split(' ').filter(x=>x.length>=2);
  return model.length>0&&model.some(token=>has(token));
 });
 if(matches.length===1)return {make:matches[0].make,model:matches[0].model,body:matches[0].body,key:matches[0].label};
 return null;
}
function makeResult(card,score,alternatives,extra={}){
 const s=SPECS[card.label]||[];
 return {make:card.make,model:card.model,similarity:Math.round(score*100),body:s[4]||card.body||null,fuel:s[0]||null,power:s[1]||null,consumption:s[2]||null,acceleration:s[3]||null,alternatives,...extra};
}
function render(result){
 lastResult=result;const saveButton=$('saveCarBtn');saveButton.disabled=Boolean(pendingSavedId);if(pendingSavedId)saveButton.innerHTML='PHOTO ENREGISTRÉE <span>✓</span>';
 $('resultName').textContent=result.make+' '+result.model;
 $('resultSub').textContent='Analyse croisée de '+selectedFiles.length+' photo'+(selectedFiles.length>1?'s':'')+(result.recognizedWords?' · badge ou texte repéré':'');
 $('confidence').className='confidence '+(result.similarity>=25?'high':result.similarity>=15?'':'low');
 $('confidence').textContent=result.identificationMethod==='badge'?'NOM REPÉRÉ SUR LE BADGE':'CORRESPONDANCE VISUELLE · '+result.similarity+'%';
 $('ocrResult').hidden=!result.recognizedWords;$('ocrText').textContent=result.recognizedWords||'';$('ocrMatchNote').textContent=result.badgeMatched?'Le texte lu a renforcé les modèles correspondants.':'';
 const specs=[['TYPE',result.body],['MOTORISATION',result.fuel],['PUISSANCE',result.power],['CONSOMMATION',result.consumption]];
 $('specGrid').innerHTML=specs.filter(([,value])=>value).map(([a,b])=>'<div class="spec"><small>'+a+'</small><strong>'+b+'</strong></div>').join('');
 $('aboutText').textContent=result.identificationMethod==='badge'?'Le nom du modèle a été lu sur le badge visible.':result.similarity<15?'La photo ressemble à ce modèle parmi les possibilités comparées.':'La silhouette et les détails visibles correspondent à ce modèle.';
 $('tagRow').innerHTML=result.alternatives.map(x=>'<span>'+x.card.make+' '+x.card.model+' · '+Math.round(x.score*100)+'%</span>').join('');
 const rows=[['Puissance',result.power],['0–100 km/h',result.acceleration],['Motorisation',result.fuel],['Carrosserie',result.body]];
 $('performanceRows').innerHTML=rows.filter(([,value])=>value).map(([a,b])=>'<div class="perf-row"><span>'+a+'</span><strong>'+b+'</strong></div>').join('');
 $('performanceCard').hidden=!rows.some(([,value])=>value);$('alternativesCard').hidden=!result.alternatives.length;
 $('knowText').textContent=result.identificationMethod==='badge'?'Le nom du modèle provient du badge lu sur la photo. Les caractéristiques affichées décrivent la gamme et peuvent varier selon la motorisation et la finition.':'Les caractéristiques affichées décrivent la gamme proposée à partir de la comparaison des photos.';
 if(pendingSavedId)refreshSavedResult(pendingSavedId,result);
 $('results').hidden=false;$('results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})
}
function fail(message){$('errorBox').textContent=message;$('errorBox').hidden=false;$('errorBox').scrollIntoView({behavior:'smooth',block:'center'})}
button.addEventListener('click',async function(){
 if(!selectedFiles.length)return;
 button.disabled=true;$('errorBox').hidden=true;$('results').hidden=true;$('loading').hidden=false;
 if(location.protocol==='file:'){
  $('loading').hidden=true;button.disabled=false;fail('La photo fonctionne dans cet aperçu. Pour lancer la reconnaissance IA, ouvre le site avec son lien publié en HTTPS. Pas besoin d’installer Node ; le modèle se charge dans le navigateur une fois le site en ligne.');return;
 }
 button.innerHTML='ANALYSE EN COURS <span>◌</span>';$('progressText').textContent='Démarrage du modèle d’analyse…';
 try{
  let ocrWorker=null;
  try{ocrWorker=await withTimeout(getOCR(),45000,'La lecture des badges a pris trop de temps.');}catch(ocrError){console.warn('Lecture des badges indisponible',ocrError)}
  const files=[...selectedFiles];
  const knownWords=new Set();
  for(const card of CARS){for(const word of normalizeText(card.make+' '+card.model.replace(/\([^)]*\)/g,'')).split(' ')){if(word.length>=2)knownWords.add(word)}}
  knownWords.add('4');knownWords.add('IV');knownWords.add('III');knownWords.add('II');knownWords.add('I');knownWords.add('V');
  const recognizedWords=new Set();
  for(let index=0;index<files.length;index++){
   if(!ocrWorker)break;
   try{$('progressText').textContent='Lecture des badges sur la photo '+(index+1)+' sur '+files.length+'…';const textResult=await withTimeout(ocrWorker.recognize(files[index]),25000,'Lecture du badge trop longue.');for(const raw of normalizeText(textResult.data.text).split(' ')){if(!raw)continue;if(knownWords.has(raw)){recognizedWords.add(raw);continue}const wordInfo=(textResult.data.words||[]).find(item=>normalizeText(item.text)===raw);if(raw.length>=4&&(!wordInfo||wordInfo.confidence>=55)){const near=[...knownWords].find(known=>closeBadgeRead(raw,known));if(near)recognizedWords.add(near)}}}catch(ocrError){console.warn('Lecture de cette photo impossible',ocrError)}
  }
  const badge=identifyFromBadge(recognizedWords);
  if(badge){
   const card={make:badge.make,model:badge.model,label:badge.key,body:badge.body};
   const result=makeResult(card,.92,[],{recognizedWords:[...recognizedWords].join(' · '),badgeMatched:true,identificationMethod:'badge'});
   render(result);
   return;
  }
  $('progressText').textContent='Premier téléchargement du modèle visuel (une seule fois sur cet appareil)…';
  const model=await Promise.race([getClassifier(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Le téléchargement du modèle prend trop de temps. Réessaie avec le Wi-Fi.')),120000))]);
  const lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
  const candidates=CARS.map(card=>({card,label:'A photo of a '+card.label}));
  const candidateByLabel=new Map(candidates.map(item=>[item.label,item.card]));
  const bodyCandidates=[
   {body:'citadine',label:'A photo of a small city hatchback car'},
   {body:'compacte',label:'A photo of a compact hatchback car'},
   {body:'berline',label:'A photo of a sedan car'},
   {body:'break',label:'A photo of a station wagon estate car'},
   {body:'monospace',label:'A photo of a minivan MPV'},
   {body:'SUV',label:'A photo of an SUV crossover'},
   {body:'sportive',label:'A photo of a sports coupe'}
  ];
  const bodyByLabel=new Map(bodyCandidates.map(item=>[item.label,item.body]));
  const labels=[...candidates.map(item=>item.label),...bodyCandidates.map(item=>item.label)];
  const scoreSums=new Map(CARS.map(card=>[card.label,0]));
  const bodyScores=new Map(bodyCandidates.map(item=>[item.body,0]));
  const imageFiles=files.length>3?[files[0],files[Math.floor((files.length-1)/2)],files[files.length-1]]:files;
  for(let index=0;index<imageFiles.length;index++){
   $('progressText').textContent='Comparaison de la photo '+(index+1)+' sur '+imageFiles.length+'…';
   const image=await lib.RawImage.read(imageFiles[index]);
   const raw=await withTimeout(model(image,labels,{top_k:labels.length,hypothesis_template:'{}'}),60000,'La comparaison visuelle a pris trop de temps. Essaie une photo avec un badge bien lisible.');
   for(const item of (Array.isArray(raw)?raw:[])){
    const card=candidateByLabel.get(item.label);
    const body=bodyByLabel.get(item.label);
    if(card)scoreSums.set(card.label,scoreSums.get(card.label)+item.score);
    if(body)bodyScores.set(body,Math.max(bodyScores.get(body)||0,item.score));
   }
  }
  const mostLikelyBody=[...bodyScores].sort((a,b)=>b[1]-a[1])[0]?.[0];
  const tokens=recognizedWords;
  const ranked=CARS.map(card=>{
   const baseTokens=normalizeText(card.model.replace(/\([^)]*\)/g,'')).split(' ').filter(word=>word.length>=2&&!/^(I|II|III|IV|V|1|2|3|4|5)$/.test(word));
   const baseHit=baseTokens.some(word=>tokens.has(word));
   const makeHit=normalizeText(card.make).split(' ').some(word=>word.length>=3&&tokens.has(word));
   const generation=(card.model.match(/\b(IV|III|II|V|I)\b/)||[])[0];
   const generationHit=generation&&(tokens.has(generation)||generation==='IV'&&tokens.has('4'));
   const boost=baseHit?(0.2+(makeHit?0.12:0)+(generationHit?0.12:0)):0;
   const visual=(scoreSums.get(card.label)||0)/imageFiles.length;
   return {card,score:Math.min(.98,visual+boost),boost};
  }).sort((a,b)=>b.score-a.score);
  // Le type de carrosserie est estimé séparément, puis utilisé pour empêcher
  // les réponses de basculer systématiquement sur un SUV.
  const sameBody=ranked.filter(item=>item.card.body===mostLikelyBody);
  const alternatives=(sameBody.length?sameBody:ranked).slice(0,3);
  if(!alternatives.length)throw new Error('Aucun modèle correspondant trouvé. Essaie avec une photo plus nette.');
  render(makeResult(alternatives[0].card,alternatives[0].score,alternatives.slice(1).map(({card,score})=>({card,score})),{recognizedWords:[...recognizedWords].join(' · '),badgeMatched:Boolean(alternatives[0].boost),identificationMethod:'visual'}));
 }catch(err){
  console.error(err);
  const message=/fetch|network|load|wasm|onnx|model/i.test(err.message||'')?'Le modèle gratuit n’a pas pu se télécharger. Vérifie la connexion Wi-Fi puis réessaie.':(err.message||'Analyse impossible sur cet appareil.');
  fail(message)
 }finally{$('loading').hidden=true;button.disabled=false;button.innerHTML='RÉESSAYER '+(selectedFiles.length>1?'CES PHOTOS':'CETTE PHOTO')+' <span>↗</span>'}
});
$('resetBtn').addEventListener('click',function(){$('results').hidden=true;$('errorBox').hidden=true;input.value='';selectedFiles=[];lastResult=null;pendingSavedId=null;photoObjectUrls.forEach(URL.revokeObjectURL);photoObjectUrls=[];if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;renderPhotoSelection();$('ocrResult').hidden=true;$('recognition').scrollIntoView({behavior:'smooth'})});

const GARAGE_DB='redline-garage';
let garageObjectUrls=[];
function openGarageDb(){
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(new Error('Local storage is unavailable.'));return}
  const request=indexedDB.open(GARAGE_DB,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('cars'))request.result.createObjectStore('cars',{keyPath:'id'})};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
async function garageAction(mode,action){
 const db=await openGarageDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('cars',mode),store=tx.objectStore('cars');
  const req=action(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();reject(tx.error)};
 });
}
async function showGarage(){
 const grid=$('savedCarsGrid'),empty=$('garageEmpty');if(!grid||!empty)return;
 garageObjectUrls.forEach(URL.revokeObjectURL);garageObjectUrls=[];
 try{
  const cars=await garageAction('readonly',store=>store.getAll());
  grid.replaceChildren();empty.hidden=cars.length>0;
  cars.sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).forEach(car=>{
   const card=document.createElement('article');card.className='saved-car';
   const image=document.createElement('img');image.alt='Photo de '+car.make+' '+car.model;image.src=URL.createObjectURL(car.photo);garageObjectUrls.push(image.src);
   const body=document.createElement('div');body.className='saved-car-body';
   const title=document.createElement('h3');title.textContent=car.make+' '+car.model;
   const info=document.createElement('p');info.textContent=(car.similarity?'Ressemblance indicative : '+car.similarity+' %':'Photo enregistrée · à analyser')+' · '+((car.photos&&car.photos.length)||1)+' photo(s) · '+new Date(car.savedAt).toLocaleDateString('fr-FR');
   const specs=document.createElement('p');specs.className='saved-car-specs';specs.textContent=[car.body,car.fuel,car.power,car.consumption,car.acceleration].filter(value=>value&&value!=='—').join(' · ');
   const remove=document.createElement('button');remove.type='button';remove.className='remove-car-btn';remove.textContent='SUPPRIMER';
   remove.addEventListener('click',async()=>{try{await garageAction('readwrite',store=>store.delete(car.id));notice('Voiture supprimée du garage.');showGarage()}catch(e){notice('Impossible de supprimer cette fiche.')}});
   body.append(title,info,specs,remove);card.append(image,body);grid.append(card);
  });
 }catch(e){empty.hidden=false;empty.textContent='Le garage ne peut pas etre ouvert dans ce navigateur recent.';console.error(e)}
}
async function refreshSavedResult(id,result){
 try{const saved=await garageAction('readonly',store=>store.get(id));if(!saved)return;await garageAction('readwrite',store=>store.put({...saved,make:result.make,model:result.model,similarity:result.similarity,body:result.body,fuel:result.fuel,power:result.power,consumption:result.consumption,acceleration:result.acceleration,recognizedWords:result.recognizedWords,badgeMatched:result.badgeMatched}));await showGarage()}catch(e){console.error(e)}
}
$('saveCarBtn').addEventListener('click',async()=>{
 if(!selectedFiles.length||pendingSavedId)return;
 const saveButton=$('saveCarBtn');saveButton.disabled=true;
 try{
  const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);pendingSavedId=id;
  const result=lastResult||{make:'Voiture à identifier',model:'Photos enregistrées',similarity:0,body:'Identification en attente',fuel:'À compléter après analyse',power:'—'};
  await garageAction('readwrite',store=>store.add({id,...result,savedAt:new Date().toISOString(),photo:selectedFiles[0],photos:[...selectedFiles]}));
  if(result.make!=='Voiture à identifier'&&result.model!=='Photos enregistrées')try{await recordRankedModel(result)}catch(error){console.warn('Score non synchronisé',error);notice('Voiture gardée ici ; classement indisponible pour le moment.')}
  saveButton.innerHTML='PHOTO ENREGISTRÉE <span>✓</span>';saveButton.disabled=true;notice('Photo enregistrée dans Mes voitures sur cet appareil.');await showGarage();
 }catch(e){pendingSavedId=null;console.error(e);notice('Enregistrement impossible. Vérifie l’espace disponible sur cet appareil.');saveButton.disabled=false}
});
showGarage();

