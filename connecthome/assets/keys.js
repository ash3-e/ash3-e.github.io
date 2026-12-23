// All non-extractable operational keys live in memory.
const encoder = new TextEncoder(), decoder = new TextDecoder()
const utf8 = s => encoder.encode(s)
const bytes = n => crypto.getRandomValues(new Uint8Array(n))
const hex = b => Array.from(b, n => n.toString(16).padStart(2,'0')).join('')
function base64(data) {
  const raw = new Uint8Array(data)
  if (raw.toBase64) return raw.toBase64()
  let s = ''
  for (let i=0; i<raw.length; i+=8192) s += String.fromCharCode(...raw.subarray(i,i+8192))
  return btoa(s)
}
const decode = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c=>c.charCodeAt(0))
const rsa = {name:'RSA-OAEP',hash:'SHA-256'}
const aes = raw => crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
async function derive(pass, salt) {
  const input = await crypto.subtle.importKey('raw',utf8(pass),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},input,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(key, label, value) {
  const iv=bytes(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8(label)},key,utf8(JSON.stringify(value)))
  return {v:1,iv:base64(iv),data:base64(data)}
}
async function unpack(key,label,box) {
  if (box.v!==1) throw Error('Unsupported encrypted record.')
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(box.iv),additionalData:utf8(label)},key,decode(box.data))
  return JSON.parse(decoder.decode(plain))
}
export async function makeVault(owner, pass) {
  const salt=bytes(16)
  const [wrapping,keys]=await Promise.all([
    derive(pass,salt),crypto.subtle.generateKey({...rsa,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt'])
  ])
  const secret={aes:base64(bytes(32)),rsa:await crypto.subtle.exportKey('jwk',keys.privateKey)}
  const box=await seal(wrapping,'vault:1:'+owner,secret)
  return {envelope:{...box,salt:base64(salt)},keys:await importKeys(owner,secret)}
}
export async function unlockVault(owner, pass, envelope) {
  const secret=await unpack(await derive(pass,decode(envelope.salt)),'vault:1:'+owner,envelope)
  return importKeys(owner,secret)
}
async function importKeys(owner, secret) {
  const key=await aes(decode(secret.aes))
  const priv=await crypto.subtle.importKey('jwk',secret.rsa,rsa,false,['decrypt'])
  const pub={kty:'RSA',n:secret.rsa.n,e:secret.rsa.e,alg:'RSA-OAEP-256'}
  return {
    async encode(id, change) {
      return JSON.stringify(await seal(key,'record:1:'+owner+':'+id,change))
    },
    async decode(row) {
      const box=JSON.parse(row.box)
      if (!row.incoming) return unpack(key,'record:1:'+owner+':'+row.id,box)
      const raw=await crypto.subtle.decrypt(rsa,priv,decode(box.key))
      try { return await unpack(await aes(raw),'connecthome:1:'+owner+':'+row.id,box) }
      finally { new Uint8Array(raw).fill(0) }
    },
    async newDevice() {
      const token=hex(bytes(32))
      const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8(token))))
      const payload=JSON.stringify({v:1,owner,token,key:pub})
      return {hash,code:'CH1.'+base64(utf8(payload)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
    }
  }
}
