import {normalizeBank,buildHillAttempt,classTotals} from './hill-class-model.mjs?v=hillclass1';
import {orderedQuestions} from './race-model.mjs?v=competition20261125';

const config={apiKey:'AIzaSyDsLcMZtnge0eLl9IX2ZUIXaRXnfixg70M',authDomain:'quizpro-kv.firebaseapp.com',projectId:'quizpro-kv',databaseURL:'https://quizpro-kv-default-rtdb.asia-southeast1.firebasedatabase.app',appId:'1:897822705409:web:2147b1d6720e80c5357d00'};
let sdkPromise;
async function sdk(){
  return sdkPromise ||= (async()=>{
    const [app,a,d]=await Promise.all(['firebase-app','firebase-auth','firebase-database'].map(n=>import('https://www.gstatic.com/firebasejs/12.4.0/'+n+'.js')));
    const instance=app.initializeApp(config,'quizpro-race'),auth=a.getAuth(instance);
    await a.setPersistence(auth,a.browserLocalPersistence);await auth.authStateReady();
    if(!auth.currentUser)await a.signInAnonymously(auth);
    return {auth,d,db:d.getDatabase(instance)};
  })().catch(e=>{sdkPromise=null;throw e;});
}

export async function connectHill(code,ic,name,onUpdate,observerPin){
  const {auth,d,db}=await sdk(),token=await auth.currentUser.getIdToken();
  const bank=await window.legacyCall(observerPin?'adminRaceWatch':'raceJoin',...(observerPin?[observerPin,code,token]:[code,ic,name,token]));
  const base='gamingRaces/'+code,uid=auth.currentUser.uid,stops=[];
  const room={code,uid,bank,questions:normalizeBank(bank,uid,orderedQuestions),state:bank.state,profiles:{},runners:{},connected:false,offset:0,error:'',closed:false};
  room.now=()=>Date.now()+room.offset;
  room.totals=()=>classTotals(room.runners[uid],room.questions);
  const notify=()=>{if(!room.closed){room.self=room.runners[uid];onUpdate(room);}};
  for(const [path,assign] of [
    ['.info/serverTimeOffset',v=>room.offset=Number(v)||0],
    ['.info/connected',v=>room.connected=v===true],
    [base+'/state',v=>room.state=v],
    [base+'/profiles',v=>room.profiles=v||{}],
    [base+'/runners',v=>room.runners=v||{}]
  ])stops.push(d.onValue(d.ref(db,path),s=>{assign(s.val());notify();},e=>{room.error=e.message;notify();}));
  room.close=()=>{room.closed=true;stops.forEach(fn=>fn());};
  try{
    const [state,profiles,runners]=await Promise.all(['state','profiles','runners'].map(p=>d.get(d.ref(db,base+'/'+p))));
    room.state=state.val();room.profiles=profiles.val()||{};room.runners=runners.val()||{};
    if(!observerPin)await d.set(d.ref(db,base+'/profiles/'+uid+'/hill'),1);
  }catch(e){room.close();throw e;}
  room.markReady=()=>d.set(d.ref(db,base+'/profiles/'+uid+'/readyAt'),d.serverTimestamp());
  room.save=async value=>{
    if(observerPin||!room.connected||room.state?.status==='finished')return;
    await d.set(d.ref(db,base+'/profiles/'+uid+'/hillState'),{snapshot:JSON.stringify(value),at:d.serverTimestamp()});
  };
  room.submit=async(question,choice,openedAt,attemptId,coins=0)=>{
    if(!room.connected)throw Error('Internet terputus. Sambung semula, kemudian tekan Hantar semula.');
    if(room.state?.status!=='running'||room.now()<room.state.startedAt)throw Error('Tunggu cikgu mulakan perlumbaan.');
    const ref=d.ref(db,base+'/runners/'+uid),previous=(await d.get(ref)).val();
    if(previous?.last?.id===attemptId||previous?.first?.[question.id]){room.runners[uid]=previous;notify();return previous;}
    const update=buildHillAttempt(previous,question,choice,openedAt,d.serverTimestamp(),attemptId,coins,room.questions.length);
    if(!update)throw Error('Jawapan sudah direkod. Sambung semula rekod terakhir.');
    try{await d.update(ref,update);}catch(e){const check=(await d.get(ref)).val();if(check?.last?.id!==attemptId)throw e;}
    const saved=(await d.get(ref)).val();
    if(!saved?.first?.[question.id])throw Error('Jawapan belum disahkan. Cuba hantar semula.');
    room.runners[uid]=saved;room.error='';notify();return saved;
  };
  notify();return room;
}
