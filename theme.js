(function(root){
'use strict';
const KEY='wordlab-appearance-1',slots=['today','words','progress'];
function validate(input){
 if(!input||input.app!=='ella-word-lab-photos'||input.version!==1||!input.photos)throw Error('Choose the Word Lab photo pack JSON.');
 let photos={};for(const k of slots){const s=input.photos[k];if(typeof s!=='string'||s.length>2000000||!/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Invalid photo pack.');photos[k]=s}
 return {app:'ella-word-lab-photos',version:1,photos};
}
let selected=null;
function apply(){const body=document.body;for(const k of slots){if(selected)body.style.setProperty('--photo-'+k,'url("'+selected.photos[k]+'")');else body.style.removeProperty('--photo-'+k)}body.classList.toggle('has-family-photos',!!selected)}
async function load(){try{let data=await LabStorage.getPreference(KEY);selected=data===null?null:data?validate(data):root.WORDLAB_PREVIEW_PHOTOS?validate(root.WORDLAB_PREVIEW_PHOTOS):null;}catch{selected=root.WORDLAB_PREVIEW_PHOTOS?validate(root.WORDLAB_PREVIEW_PHOTOS):null}apply();}
async function install(data){const pack=validate(data);await LabStorage.putPreference(KEY,pack);selected=pack;apply();}
async function clear(){await LabStorage.putPreference(KEY,null);selected=null;apply()}
root.LabTheme={load,install,clear,validate,get active(){return !!selected}};
})(globalThis);
