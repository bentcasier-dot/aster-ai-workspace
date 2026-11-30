const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const size = 256;
const scale = 4;
const high = size * scale;
const polygon = [[59,202],[119,39],[137,39],[197,202],[171,202],[154,150],[102,150],[85,202]];
function inside(x,y,points){let c=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
function png(w,h,rgba){const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});const crc=b=>{let c=0xffffffff;for(const v of b)c=crcTable[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0};const chunk=(name,data)=>{const t=Buffer.from(name);const n=Buffer.alloc(4);n.writeUInt32BE(data.length);const check=Buffer.alloc(4);check.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([n,t,data,check])};const rows=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)rgba.copy(rows,y*(w*4+1)+1,y*w*4,(y+1)*w*4);const header=Buffer.alloc(13);header.writeUInt32BE(w,0);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
const pixels=Buffer.alloc(size*size*4);
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 let hits=0,white=0;for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const px=x+(sx+.5)/scale,py=y+(sy+.5)/scale;const inTile=px>=12&&px<244&&py>=12&&py<244&&Math.hypot(Math.max(12-px,0,px-244),Math.max(12-py,0,py-244))<=32; if(inTile){hits++;if(inside(px,py,polygon))white++;}}
 const i=(y*size+x)*4;if(!hits)continue;const a=Math.round(hits/(scale*scale)*255);const t=white/hits;pixels[i]=Math.round(232+(23-232)*t);pixels[i+1]=Math.round(117+(21-117)*t);pixels[i+2]=Math.round(50+(19-50)*t);pixels[i+3]=a;
}
const image=png(size,size,pixels);const entry=Buffer.alloc(22);entry.writeUInt16LE(0,0);entry.writeUInt16LE(1,2);entry.writeUInt16LE(1,4);entry[6]=0;entry[7]=0;entry.writeUInt16LE(1,10);entry.writeUInt16LE(32,12);entry.writeUInt32LE(image.length,14);entry.writeUInt32LE(22,18);
const root=path.resolve(__dirname,'..');for(const dir of ['brand','public'])fs.mkdirSync(path.join(root,dir),{recursive:true});fs.writeFileSync(path.join(root,'brand','aster.ico'),Buffer.concat([entry,image]));fs.writeFileSync(path.join(root,'public','aster.ico'),Buffer.concat([entry,image]));
