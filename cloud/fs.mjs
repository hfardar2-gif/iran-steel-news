import {env} from 'cloudflare:workers';
import {Buffer} from 'node:buffer';
const pending=new Map();
const keyOf=value=>{const path=String(value);const marker=path.lastIndexOf('/data/');if(marker<0)throw Error('PATH_DENIED');return path.slice(marker+6);};
const missing=()=>Object.assign(Error('ENOENT'),{code:'ENOENT'});
export async function readFile(path,encoding){const key=keyOf(path);const row=await env.DB.prepare('SELECT value FROM preview_cache WHERE key=?').bind(key).first();if(!row)throw missing();return encoding?row.value:Buffer.from(row.value);}
export async function writeFile(path,value){const key=keyOf(path);pending.set(key,String(value));if(!key.endsWith('.tmp')){await env.DB.prepare('INSERT INTO preview_cache(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').bind(key,String(value),new Date().toISOString()).run();pending.delete(key);}}
export async function rename(from,to){const source=keyOf(from),target=keyOf(to);if(!pending.has(source))throw missing();const value=pending.get(source);await env.DB.prepare('INSERT INTO preview_cache(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').bind(target,value,new Date().toISOString()).run();pending.delete(source);}
export async function mkdir(){}
export async function stat(path){const row=await env.DB.prepare('SELECT updated_at FROM preview_cache WHERE key=?').bind(keyOf(path)).first();if(!row)throw missing();return {mtime:new Date(row.updated_at)};}
export default {readFile,writeFile,rename,mkdir,stat};
