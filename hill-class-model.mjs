import {questionResult} from './competition-model.mjs?v=competition20261125';

export function normalizeBank(bank,uid,orderedQuestions){
  if(!Array.isArray(bank?.questions)||!bank.questions.length)throw Error('Bank soalan kelas kosong.');
  return orderedQuestions(bank.questions,bank.orderMode,uid).map(q=>{
    if(!q.id||!Array.isArray(q.options)||q.options.length<2||!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.options.length)throw Error('Format bank soalan tidak sah.');
    return {...q,q:q.question,a:q.options,c:q.correct};
  });
}
export function buildHillAttempt(previous,question,choice,openedAt,stamp,attemptId,coins,total){
  if(!previous||previous.finishedAt||previous.first?.[question.id])return null;
  if(!Number.isInteger(total)||total<1||!Number.isInteger(previous.attempts)||previous.attempts<0||previous.attempts>=total)throw Error('Bilangan jawapan sesi tidak sah.');
  if(!Number.isFinite(openedAt)||!Number.isInteger(choice)||choice< -1||choice>=question.options.length)throw Error('Jawapan tidak sah.');
  const correct=choice===question.correct;
  const next={attempts:previous.attempts+1,progress:previous.progress+Number(correct),mistakes:previous.mistakes+Number(!correct),streak:correct?previous.streak+1:0,last:{id:attemptId,qid:question.id,choice,at:stamp}};
  next['first/'+question.id]={choice,at:stamp,openedAt,coins:Math.max(0,Math.min(54,Math.floor(coins||0)))};
  if(correct)next['correct/'+question.id]={at:stamp,openedAt,streak:next.streak};
  if(next.attempts===total)next.finishedAt=stamp;
  return next;
}
export function classTotals(runner,questions){
  const results=questions.map(q=>questionResult(q,runner?.first?.[q.id])),answered=results.filter(q=>q.answered);
  return {answered:answered.length,correct:answered.filter(q=>q.correct).length,wrong:answered.filter(q=>!q.correct).length,points:answered.reduce((n,q)=>n+q.quizPoints,0),answerSeconds:answered.reduce((n,q)=>n+q.responseMs/1000,0)};
}
