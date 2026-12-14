// Minimal one-page A4 PDF: Helvetica text plus one embedded JPEG. No dependency, works offline.
const enc=t=>String(t).replace(/[′’‘]/g,"'").replace(/[″“”]/g,'"').replace(/•/g,'\x95').replace(/[–—]/g,'\x96').replace(/[^\x20-\x7e\xa0-\xff\x95\x96]/g,'?').replace(/[\\()]/g,'\\$&');
function wrap(text,max){
 const out=[];let line='';
 for(const w of String(text).split(/\s+/)){if((line+' '+w).trim().length>max&&line){out.push(line);line=w}else line=(line+' '+w).trim()}
 return line?[...out,line]:out
}
export function makePdf({title,subtitle='',image,rows=[],notes='',footer=''}){
 const ops=[],text=(x,y,size,bold,t,grey)=>ops.push(`BT ${grey?'0.42 0.43 0.4 rg ':''}/${bold?'F2':'F1'} ${size} Tf ${x} ${y} Td (${enc(t)}) Tj ET${grey?' 0 0 0 rg':''}`);
 let y=790;
 text(48,y,20,true,title);y-=18;if(subtitle){text(48,y,9,false,subtitle,true);y-=14}
 if(image){const w=499,h=Math.min(330,w*image.height/image.width);y-=h;ops.push(`q ${w} 0 0 ${h.toFixed(1)} 48 ${y.toFixed(1)} cm /Im1 Do Q`);y-=26}
 for(const [k,v] of rows){
  const lines=wrap(v,58);text(48,y,10,true,k);
  lines.forEach((l,i)=>text(200,y-i*13,10,false,l));y-=Math.max(1,lines.length)*13+7;
  ops.push(`0.88 0.88 0.86 RG 0.5 w 48 ${y+9} m 547 ${y+9} l S`);
 }
 if(notes){y-=6;text(48,y,10,true,'Notes');for(const l of wrap(notes,80).slice(0,8)){y-=13;text(48,y,10,false,l)}y-=10}
 for(const l of wrap(footer,105))text(48,Math.max(40,y-=12),7.5,false,l,true);
 const content=ops.join('\n'),bytes=[],offsets=[];let size=0;
 const add=x=>{const b=typeof x==='string'?Uint8Array.from(x,c=>c.charCodeAt(0)&255):x;bytes.push(b);size+=b.length};
 const objects=[
  '<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids[3 0 R]/Count 1>>',
  `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R/F2 5 0 R>>${image?'/XObject<</Im1 6 0 R>>':''}>>/Contents 7 0 R>>`,
  '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>','<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>',
  image?[`<</Type/XObject/Subtype/Image/Width ${image.width}/Height ${image.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${image.bytes.length}>>\nstream\n`,image.bytes,'\nendstream']:'<<>>',
  [`<</Length ${content.length}>>\nstream\n`,content,'\nendstream']
 ];
 add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
 objects.forEach((o,i)=>{offsets.push(size);add(`${i+1} 0 obj\n`);[o].flat().forEach(add);add('\nendobj\n')});
 const xref=size;
 add(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${objects.length+1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
 const out=new Uint8Array(size);let at=0;for(const b of bytes){out.set(b,at);at+=b.length}
 return out
}
