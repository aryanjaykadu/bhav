// Extract exactly the runtime sound summary from MIMII mono PCM16 recordings.
import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {fingerprint} from "../static/js/field.js";
const root=process.argv[2];
if(!root)throw Error("Pass the extracted audio directory");
const rows=[];
for(const kind of readdirSync(root)){
  for(const machine of readdirSync(join(root,kind))){
    for(const condition of readdirSync(join(root,kind,machine))){
      for(const file of readdirSync(join(root,kind,machine,condition))){
        if(!file.endsWith(".wav"))continue;
        const b=readFileSync(join(root,kind,machine,condition,file));
        if(b.toString("ascii",0,4)!=="RIFF"||b.toString("ascii",8,12)!=="WAVE")throw Error(file);
        let format,pcm;
        for(let i=12;i+8<=b.length;){
          const tag=b.toString("ascii",i,i+4),len=b.readUInt32LE(i+4);
          if(tag==="fmt ")format=b.subarray(i+8,i+8+len);
          if(tag==="data")pcm=b.subarray(i+8,i+8+len);
          i+=8+len+(len%2);
        }
        if(!format||!pcm||format.readUInt16LE(0)!==1||format.readUInt16LE(2)!==1||format.readUInt16LE(14)!==16)throw Error(file);
        const rate=format.readUInt32LE(4);
        const samples=Float32Array.from({length:Math.min(pcm.length/2,4*rate)},(_,i)=>pcm.readInt16LE(i*2)/32768);
        const result=fingerprint(samples,rate);
        rows.push({kind,machine,condition,file,bands:result?.bands??null});
      }
    }
  }
}
process.stdout.write(JSON.stringify(rows));
