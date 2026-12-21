import {requireOptionalNativeModule} from "expo-modules-core";
import {PermissionsAndroid,Platform} from "react-native";

type MeshStatus={status:string;peers:number};
type Subscription={remove:()=>void};
type MeshModule={
  start:(phrase:string,packets:string[])=>Promise<void>;
  update:(packets:string[])=>Promise<void>;
  stop:()=>Promise<void>;
  addListener(event:"onMeshStatus",listener:(status:MeshStatus)=>void):Subscription;
  addListener(event:"onMeshPacket",listener:(event:{packet:string})=>void):Subscription;
};
export const meshNative=Platform.OS==="android"?requireOptionalNativeModule<MeshModule>("BhavMesh"):null;

export async function meshPermissions(){
  if(Platform.OS!=="android"||!meshNative)return false;
  const sdk=Number(Platform.Version);
  const permissions:string[]=[];
  if(sdk<=32){
    permissions.push("android.permission.ACCESS_COARSE_LOCATION");
    if(sdk>=29)permissions.push("android.permission.ACCESS_FINE_LOCATION");
  }
  if(sdk>=31)permissions.push("android.permission.BLUETOOTH_SCAN","android.permission.BLUETOOTH_ADVERTISE","android.permission.BLUETOOTH_CONNECT");
  if(sdk>=33)permissions.push("android.permission.NEARBY_WIFI_DEVICES");
  const requested=permissions as Parameters<typeof PermissionsAndroid.requestMultiple>[0];
  const results=await PermissionsAndroid.requestMultiple(requested);
  return requested.every(name=>results[name]===PermissionsAndroid.RESULTS.GRANTED);
}
