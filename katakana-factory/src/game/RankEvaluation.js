import { RANK_CONFIG } from './RankConfig.js';
const invalid = reason => Object.freeze({valid:false,reason,rank:null,next:null,points:null,progress:0,remaining:null});
export function validateRankSummary(summary, config=RANK_CONFIG) {
  if(!summary || typeof summary!=='object') return false;
  const {delivered,perfect,good,maxCombo}=summary;
  if(![delivered,perfect,good,maxCombo].every(v=>Number.isSafeInteger(v)&&v>=0)) return false;
  return delivered<=config.maxDeliveries && delivered===perfect+good && maxCombo<=delivered &&
    (delivered===0 ? maxCombo===0 : maxCombo>=1);
}
export function rankFromPoints(points, config=RANK_CONFIG) {
  if(!Number.isSafeInteger(points)||points<0) return invalid('invalid-points');
  const rank=config.ranks.findLast(r=>points>=r.minPoints),next=config.ranks[rank.index+1]??null;
  return Object.freeze({valid:true,points,rank,next,
    progress:next?Math.max(0,Math.min(1,(points-rank.minPoints)/(next.minPoints-rank.minPoints))):1,
    remaining:next?Math.max(0,next.minPoints-points):0});
}
export function evaluateRank(summary, config=RANK_CONFIG) {
  if(!validateRankSummary(summary,config)) return invalid('invalid-summary');
  const w=config.weights;
  return rankFromPoints(summary.delivered*w.delivered+summary.perfect*w.perfect+summary.maxCombo*w.maxCombo,config);
}
export function rankNotice(evaluation, change) {
  if(!evaluation.valid) return 'けっかを かくにんしています';
  const r=evaluation.rank;
  if(change==='up') return r.id==='SSS'?'でんせつランク たっせい！':r.effectLevel>=2?`${r.id}ランク たっせい！`:'ランクアップ！';
  if(change==='first') return `${r.id}ランク かくとく！`;
  return r.comments[0];
}
// No localStorage or identity. A title visit starts a new comparison chain.
export class RankRun {
  constructor(){this.reset();}
  reset(){this.previous=null;this.advancedPrevious=null;this.completed=new WeakMap();}
  complete(session) {
    if(!session || session.mode==='tutorial' || session.ended!==true || session.config?.durationMs!==60000)
      return invalid('not-final-normal-length-play');
    if(this.completed.has(session)) return this.completed.get(session);
    if (typeof session.score?.summary !== 'function') return invalid('missing-summary');
    let summary;
    try { summary=Object.freeze({...session.score.summary()}); } catch { return invalid('invalid-summary'); }
    const evaluation=evaluateRank(summary);
    if(!evaluation.valid) return evaluation;
    const ranked=session.mode==='normal'&&session.recordEligible===true&&!session.clockManipulated&&session.seed===null;
    const previousKey=session.gameMode==='advanced'?'advancedPrevious':'previous';
    const previous=ranked?this[previousKey]:null;
    const change=ranked?(previous===null?'first':evaluation.rank.index>previous.index?'up':'steady'):'preview';
    const result=Object.freeze({...evaluation,summary,ranked,previous,change,notice:rankNotice(evaluation,change)});
    if(ranked)this[previousKey]=evaluation.rank;
    this.completed.set(session,result);return result;
  }
}
export function getRankRun(app){return app.rankRun??=new RankRun();}
