// Public/local release defaults to the normal A-rank unlock. The owner's
// private trial build overlays ONLY this file with OWNER_TRIAL_PREVIEW=true.
// No query parameter or stored flag is used to bypass the release unlock.
export const OWNER_TRIAL_PREVIEW = false;
export const ADVANCED_MODE_NAME = 'バイトリーダーモード';
// Only the owner's explicit staff-room prototype build enables free furnishing.
export const STAFFROOM_PROTOTYPE = true;
export function staffRoomEnabled() { return STAFFROOM_PROTOTYPE; }
