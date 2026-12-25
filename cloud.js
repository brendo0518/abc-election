import {firebaseConfig} from './firebase-config.js';
if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('REPLACE_') ||
    !/^https:\/\//.test(firebaseConfig.databaseURL || '')) {
  throw new Error('Firebase is not configured. Follow SETUP.md and edit docs/firebase-config.js.');
}
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const [{initializeApp}, {getDatabase,ref,onValue,update,get}, {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut}] =
  await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-database.js'),import(SDK+'firebase-auth.js')]);
const app=initializeApp(firebaseConfig);
const db=getDatabase(app);
const auth=getAuth(app);
const program=ref(db,'program');
export const subscribeProgram=(fn,onError)=>onValue(program,s=>fn(s.val()),onError);
export const subscribeConnection=fn=>onValue(ref(db,'.info/connected'),s=>fn(s.val()===true));
export const subscribeAuth=fn=>onAuthStateChanged(auth,fn);
export const signIn=(email,password)=>signInWithEmailAndPassword(auth,email,password);
export const logout=()=>signOut(auth);
export const isOperator=async uid=>(await get(ref(db,'operators/'+uid))).val()===true;
export const publish=async patch=>{
  if(!auth.currentUser)throw new Error('Sign in first.');
  await update(program,patch);
};
