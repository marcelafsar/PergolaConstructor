import {build} from 'esbuild';
import {writeFile,mkdir} from 'node:fs/promises';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createRoom,makePiece} from './src/model.js';
import {defaults,kinds} from './src/config.js';
await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2021',outfile:'studio.js',legalComments:'inline'});
globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}};
await mkdir('models',{recursive:true});
const {frame,room}=createRoom(defaults);
const assets={'NEOS-concept':frame,'Furnished-room':room};
for(const name of Object.keys(kinds))assets[name]=makePiece(name,{fabric:defaults.fabric,wood:defaults.wood});
for(const [name,object] of Object.entries(assets)){
 const glb=await new GLTFExporter().parseAsync(object,{binary:true,onlyVisible:true});
 await writeFile('models/'+name+'.glb',new Uint8Array(glb));
}
