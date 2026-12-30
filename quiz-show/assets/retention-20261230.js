const QUIZ_RETENTION_DAY=86400000;
const QUIZ_RETENTION_START=Date.parse("2026-12-30T06:00:00Z");
export function retentionDeadline(meta){
 if(!meta||!["paused","ended"].includes(meta.state)||!["guest","class"].includes(meta.kind))return 0;
 const saved=Math.max(Number.isFinite(meta.savedAt)?meta.savedAt:0,meta.state==="ended"&&Number.isFinite(meta.endedAt)?meta.endedAt:0);
 if(saved<=0)return 0;
 return Math.max(saved+(meta.kind==="guest"?7:30)*QUIZ_RETENTION_DAY,saved<QUIZ_RETENTION_START?QUIZ_RETENTION_START+7*QUIZ_RETENTION_DAY:0);
}
export function retentionLabel(meta,now){
 const end=retentionDeadline(meta),kind=meta.kind==="guest"?"ゲスト（7日）":"通常（30日）";
 if(!end)return kind+(["ended","paused"].includes(meta.state)?"・保存時刻未確認":"");
 const days=Math.max(0,Math.ceil((end-now)/QUIZ_RETENTION_DAY));
 return kind+"・整理期限 "+new Date(end).toLocaleDateString("ja-JP",{timeZone:"Asia/Tokyo"})+(end<=now?"（期限切れ・自動削除対象）":days<=7?"（残り"+days+"日）":"");
}
