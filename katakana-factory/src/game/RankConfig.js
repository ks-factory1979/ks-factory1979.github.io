// Rank points are independent of the existing yen/combo/fever score.
// Analysis and virtual 60-second runs: rank_balance_report.md.
const ranks = [
  ['C','みならい',0,1,'おしごと おつかれさま！'],
  ['B','スタッフ',120,1,'いいちょうし！'],
  ['A','ベテラン',260,1,'のうひん じょうず！'],
  ['S','エース',390,2,'すごい！ エースだ！'],
  ['SS','マスター',490,2,'さすが マスター！'],
  ['SSS','でんせつ',570,3,'でんせつの うでまえ！'],
].map(([id,name,minPoints,effectLevel,comment],index)=>Object.freeze({
  id,name,minPoints,index,color:'#aa5144',effectLevel,comments:Object.freeze([comment]) }));
export const RANK_CONFIG = Object.freeze({
  weights:Object.freeze({delivered:12,perfect:5,maxCombo:3}),
  maxDeliveries:30, ranks:Object.freeze(ranks),
});
