import { toByteArray } from "base64-js";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { decode } from "jpeg-js";
import { readBulletinQR } from "../../static/js/village";
import { identify } from "../../static/js/parts";

function discardCache(uri:string){
  try {
    if(uri.startsWith(Paths.cache.uri)){
      const file=new File(uri);
      if(file.exists)file.delete();
    }
  } catch { /* OS-managed cache may already have expired. */ }
}

export async function scanPart(camera:boolean,templates:Record<string,number[]>,produce=false){
  const options:Picker.ImagePickerOptions={mediaTypes:["images"],exif:false};
  if(camera&&!(await Picker.requestCameraPermissionsAsync()).granted)throw Error("permission");
  const picked=await (camera?Picker.launchCameraAsync(options):Picker.launchImageLibraryAsync(options));
  if(picked.canceled)return;
  const {uri}=picked.assets[0];
  // Bound decode memory before cropping. Use a square centre crop on both platforms.
  const ctx=ImageManipulator.manipulate(uri,{maxWidth:384,maxHeight:384});
  try{
    const source=await ctx.renderAsync();
    const size=Math.min(source.width,source.height);
    const crop=ImageManipulator.manipulate(source);
    try{
      if(size<64)return null;
      const thumb=await crop.crop({originX:Math.floor((source.width-size)/2),
        originY:Math.floor((source.height-size)/2),width:size,height:size})
        .resize({width:64,height:64}).renderAsync();
      try{
        const jpeg=await thumb.saveAsync({format:SaveFormat.JPEG,compress:.94,base64:true});
        try{
          const rgba=decode(toByteArray(jpeg.base64!),{useTArray:true,maxResolutionInMP:1,maxMemoryUsageInMB:12});
          return {pixels:produce?rgba.data:undefined,prediction:produce?null:identify(rgba.data,templates),preview:"data:image/jpeg;base64,"+jpeg.base64};
        }finally{discardCache(jpeg.uri);}
      }finally{thumb.release();}
    }finally{crop.release();source.release();}
  }finally{ctx.release();discardCache(uri);}
}

export async function scanVillageQR(camera:boolean){
  const options:Picker.ImagePickerOptions={mediaTypes:["images"],exif:false};
  if(camera&&!(await Picker.requestCameraPermissionsAsync()).granted)throw Error("permission");
  const picked=await (camera?Picker.launchCameraAsync(options):Picker.launchImageLibraryAsync(options));
  if(picked.canceled)return null;
  const {uri}=picked.assets[0];
  const ctx=ImageManipulator.manipulate(uri,{maxWidth:1024,maxHeight:1024});
  try{
    const image=await ctx.renderAsync();
    try{
      const photo=await image.saveAsync({format:SaveFormat.JPEG,compress:.95,base64:true});
      try{
        const decoded=decode(toByteArray(photo.base64!),{useTArray:true,maxResolutionInMP:2,maxMemoryUsageInMB:24});
        return readBulletinQR(decoded.data,decoded.width,decoded.height);
      }finally{discardCache(photo.uri);}
    }finally{image.release();}
  }finally{ctx.release();discardCache(uri);}
}
