/** Runs before paint, so a night-time visitor never sees a cream flash. Keep in step with the store. */
export const BOOT_SCRIPT = `try{var s=(JSON.parse(localStorage.getItem("zara-settings")||"{}").state)||{};
var t=s.theme||"auto";if(t==="auto")t=matchMedia("(prefers-color-scheme: dark)").matches?"night":"day";
document.documentElement.dataset.theme=t;document.documentElement.dataset.motion=s.motion||"auto"}catch(e){}`;
