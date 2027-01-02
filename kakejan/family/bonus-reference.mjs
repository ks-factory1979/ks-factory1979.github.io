// Names exactly match scoreSets() in game.mjs. This is presentation only.
export const BONUSES=Object.freeze([
 ['アガリ基本点','20点','九九の式を3組そろえてアガるともらえる基本の点数。','2×3＝6、4×5＝20、7×8＝56'],
 ['自力ボーナス','＋10点','一度も「カケ！」をせずにアガる。ロンでもOK。','公開した式が0組ならOK'],
 ['リーチ','＋10点','あと1枚でアガれるときにリーチして、そのあとアガる。','リーチしたら手牌を変えずに待つ'],
 ['ゾロ目かけ','1組につき＋10点','同じ数どうしをかけた式を作る。1×1＝1は対象外。','2×2＝4、3×3＝9、7×7＝49'],
 ['ダブル九九','1枚につき＋10点','2通りの九九で作れる赤ドラ牌を使う。対象は12・16・18・24・36。','12＝2×6、3×4'],
 ['おおきな答え','＋20点','3組の式の答え（＝の右側）の合計が100以上。','9×8＝72、7×5＝35、2×3＝6 → 合計113'],
 ['ハチイチ','＋30点','九九でいちばん大きな答え、9×9＝81の式を作る。','9×9＝81'],
 ['おなじ段そろえ','＋40点','3組すべての式に同じかける数が入っている。','4×2＝8、4×5＝20、4×7＝28 → 4の段']
]);
export function bonusInfo(name){ return BONUSES.find(row=>name===row[0]||name.startsWith(row[0]+' ×')||name.startsWith(row[0]+'（')); }
export const bonusListHTML=()=>'<ul class="kj-role-list family-bonus-list">'+BONUSES.map(([name,points,desc,example])=>'<li class="kj-role"><div><b>'+name+'</b><span class="kj-han">'+points+'</span></div><p>'+desc+'</p><small class="bonus-example">例：'+example+'</small></li>').join('')+'</ul>';
export function resultBonusRow(name,points){const info=bonusInfo(name);return '<li><span><strong>'+name+'</strong>'+(info?'<small class="result-bonus-explain">'+info[2]+'</small>':'')+'</span><b>＋'+points+'</b></li>';}
export function resultBonusDetails(){return '<details class="result-bonus-details"><summary>役・ボーナス一覧を開く</summary>'+bonusListHTML()+'</details>';}
