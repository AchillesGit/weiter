import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signInDirect,saveAccountPassword,type PasswordAuth} from './auth';
function client(overrides:Partial<PasswordAuth>={}) {
 const calls:unknown[]=[];
 const auth:PasswordAuth={signInWithPassword:async credentials=>{calls.push(credentials);return {error:null};},getUser:async()=>({data:{user:{id:'test-user'}},error:null}),updateUser:async attributes=>{calls.push(attributes);return {error:null};},...overrides};
 return {auth,calls};
}
test('direct PWA login authenticates in the current client without email navigation',async()=>{
 const {auth,calls}=client();await signInDirect(auth,' test@example.invalid ','  example passphrase  ');
 assert.deepEqual(calls,[{email:'test@example.invalid',password:'  example passphrase  '}]);
});
test('password errors do not report success',async()=>{
 const {auth}=client({signInWithPassword:async()=>({error:{message:'Invalid login credentials'}})});
 await assert.rejects(signInDirect(auth,'test@example.invalid','wrong'),/Anmeldung fehlgeschlagen/);
});
test('setting a password requires a server-verified authenticated user',async()=>{
 const {auth,calls}=client({getUser:async()=>({data:{user:null},error:null})});
 await assert.rejects(saveAccountPassword(auth,'example passphrase','example passphrase'),/erneut/);assert.equal(calls.length,0);
});
test('mismatched and short passwords never reach the auth service',async()=>{
 const {auth,calls}=client();await assert.rejects(saveAccountPassword(auth,'short','short'),/12 Zeichen/);
 await assert.rejects(saveAccountPassword(auth,'example passphrase','different passphrase'),/überein/);assert.equal(calls.length,0);
});
test('existing verified account can set a password without creating another account',async()=>{
 const {auth,calls}=client();await saveAccountPassword(auth,'example passphrase','example passphrase');assert.deepEqual(calls,[{password:'example passphrase'}]);
});
