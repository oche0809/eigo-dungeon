/* 記録コードの作成・読み取り(生徒用 index.html と先生用 teacher.html の共通部品)
   形式: EDG2.<圧縮したJSONをbase64urlにしたもの>.<8桁のチェック値>   (圧縮できない端末は EDG1 = 圧縮なし)
   コードは氏名・組・番号を含むので、URLには絶対に入れない。 */
const CODE_RE=/EDG[12]\.[A-Za-z0-9_-]+\.[0-9a-f]{8}/g;

function fnv(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,"0")}
function b64uEnc(bytes){let s="";for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function b64uDec(str){const s=atob(str.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((str.length+3)%4));const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b}
async function pipeBytes(bytes,stream){
  const w=stream.writable.getWriter();w.write(bytes);w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
async function makeCode(payload){
  const raw=new TextEncoder().encode(JSON.stringify(payload));
  let ver="EDG1",bytes=raw;
  if(typeof CompressionStream!=="undefined"){
    try{bytes=await pipeBytes(raw,new CompressionStream("deflate-raw"));ver="EDG2"}catch(e){bytes=raw;ver="EDG1"}
  }
  const body=b64uEnc(bytes);
  return ver+"."+body+"."+fnv(ver+body);
}
/* 読み取り。壊れたコード・途中で切れたコードは null を返す */
async function readCode(code){
  try{
    const m=/^(EDG[12])\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/.exec(code.trim());
    if(!m||fnv(m[1]+m[2])!==m[3])return null;
    let bytes=b64uDec(m[2]);
    if(m[1]==="EDG2")bytes=await pipeBytes(bytes,new DecompressionStream("deflate-raw"));
    const p=JSON.parse(new TextDecoder().decode(bytes));
    if(!p||p.v!==1||!Array.isArray(p.w)||typeof p.s!=="object")return null;
    return p;
  }catch(e){return null}
}
