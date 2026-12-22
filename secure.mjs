import {createHash,randomBytes,X509Certificate} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import fs from 'node:fs'
import {isIPv4} from 'node:net'

export function identity(dir,ip){
 if(!isIPv4(ip))throw Error('Invalid address')
 const key=join(dir,'phone-key.pem'), cert=join(dir,'phone-cert.pem')
 let x
 try{x=new X509Certificate(fs.readFileSync(cert))}catch{}
 if(!x?.checkIP(ip)||Date.parse(x.validTo)<Date.now()+86400000||!fs.existsSync(key)){
  execFileSync('/usr/bin/openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','180','-sha256',
   '-subj','/CN=Pinchy Local','-addext','subjectAltName=IP:'+ip,'-addext','basicConstraints=critical,CA:FALSE',
   '-addext','extendedKeyUsage=serverAuth','-addext','keyUsage=critical,digitalSignature,keyEncipherment',
   '-keyout',key,'-out',cert],{stdio:'ignore',timeout:12000})
  fs.chmodSync(key,0o600)
  x=new X509Certificate(fs.readFileSync(cert))
 }
 return {key:fs.readFileSync(key),cert:x.toString(),fingerprint:x.fingerprint256,minVersion:'TLSv1.2'}
}

const hash=value=>createHash('sha256').update(value).digest('hex')
const lifetime=30*24*3600
export function trustedDevice(dir,port){
 const file=join(dir,'phone-'+port+'.json'), name='__Host-Pinchy'+port
 let record=null
 try{record=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
 function revoke(){fs.rmSync(file,{force:true});record=null}
 function active(){
  if(record&&(!record.digest||!(record.until>Date.now())))revoke()
  return record
 }
 return {
  info(){return active()?{until:record.until,device:record.device}:null},
  issue(userAgent=''){
   const key=randomBytes(32).toString('hex')
   const device=/iPhone/i.test(userAgent)?'iPhone':/iPad/i.test(userAgent)?'iPad':/Android/i.test(userAgent)?'Android':'手机浏览器'
   const fresh={device,digest:hash(key),until:Date.now()+1000*lifetime}
   fs.writeFileSync(file+'.tmp',JSON.stringify(fresh),{mode:0o600})
   fs.renameSync(file+'.tmp',file)
   record=fresh
   return name+'='+key+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+lifetime
  },
  accepts(cookies=''){
   const token=cookies.split(/;\s*/).find(k=>k.startsWith(name+'='))?.slice(name.length+1)
   return !!(token&&active()&&hash(token)===record.digest)
  },revoke
 }
}
