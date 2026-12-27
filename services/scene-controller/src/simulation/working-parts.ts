import {z} from "zod";

// Local construction aids. The director may replace every contour, add
// independently driven layers, or omit these aids entirely.
export const construction=z.enum(["rotor","encoder","diaphragm","microphone","scope","sampler","register","chip","probe","dial","radio"]);
export const drive=z.enum(["spin","vibrate","scan","breathe","blink","swing","lift","slide"]);
type Drive=z.infer<typeof drive>;
export function buildPart(kind:z.infer<typeof construction>,ink:string){
  const detail=(path:string,motion:Drive)=>({path,color:ink,drive:motion});
  const line=(path:string)=>({path,color:ink,solid:false});
  const repeat=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join("");
  const radial=(r:number,i:number)=>{
    const a=i*Math.PI/6;
    return Math.round(50+r*Math.cos(a))+" "+Math.round(50+r*Math.sin(a));
  };
  const rim="M50 7A43 43 0 1 1 50 93A43 43 0 1 1 50 7Z";
  const bezel="M6 14H94V77H6ZM32 88H68M50 77V88";
  const pins=repeat(5,i=>"M"+(22+i*14)+" 3V14M"+(22+i*14)+" 86V97");
  switch(kind){
    case "microphone":return {icon:"M32 22A18 18 0 0 1 68 22V49A18 18 0 0 1 32 49Z",
      layers:[line("M22 42V49A28 28 0 0 0 78 49V42M50 77V96M32 96H68"),line("M33 22H42M33 30H42M33 38H42M58 22H67M58 30H67M58 38H67")],
      part:detail("M46 47Q50 56 54 47","vibrate")};
    case "encoder":
    case "rotor":{
      const slots=kind==="encoder";
      return {icon:rim,layers:[line("M50 43A7 7 0 1 1 50 57A7 7 0 1 1 50 43Z"),
        line(slots?"M40 0H60V14H40Z":"M0 30V70M100 30V70M20 90V99H80V90")],
        part:detail(repeat(slots?12:4,i=>"M"+radial(slots?23:10,slots?i:i*3)+"L"+radial(34,slots?i:i*3))+
          "M48 33H52V39H48Z","spin")};
    }
    case "diaphragm":return {icon:"M10 35H30L65 9V91L30 65H10Z",layers:[line("M30 35V65M80 23Q100 50 80 77")],
      part:detail("M70 18Q81 50 70 82","vibrate")};
    case "scope":
    case "sampler":return {icon:bezel,layers:[line("M15 45H85M50 20V70"),
      line(kind==="scope"?"M14 46Q31 5 50 46Q69 87 86 46":"M14 46H23V34H32V26H41V34H50V46H59V58H68V66H77V58H86")],
      part:detail("M50 24V68","scan")};
    case "register":return {icon:"M4 12H96V88H4Z",layers:[line(repeat(4,i=>"M14 "+(22+15*i)+"H86V"+(31+15*i)+"H14Z"))],
      part:detail("M18 26H35M41 26H52M60 26H82","slide")};
    case "chip":return {icon:"M14 14H86V86H14Z",layers:[line(pins+repeat(5,i=>"M3 "+(22+i*14)+"H14M86 "+(22+i*14)+"H97")),
      line("M28 28H72V72H28Z")],part:detail("M35 50H43V37H51V63H59V50H65","blink")};
    case "probe":return {icon:"M40 60V17A10 10 0 0 1 60 17V60A18 18 0 1 1 40 60Z",
      layers:[line("M70 20H86M70 32H79M70 44H86M70 56H79")],part:detail("M50 75V43","lift")};
    case "dial":return {icon:"M6 73V51A44 44 0 1 1 94 51V73H6Z",layers:[line("M19 51H25M29 29L34 35M50 20V27M71 29L66 35M81 51H75")],
      part:detail("M50 63V31","swing")};
    case "radio":return {icon:"M50 38L28 93H72ZM39 66L61 86M61 66L39 86",layers:[line("M44 36A6 6 0 1 1 56 36A6 6 0 1 1 44 36Z")],
      part:detail("M33 17Q16 36 33 55M67 17Q84 36 67 55M22 7Q-5 36 22 65M78 7Q105 36 78 65","breathe")};
  }
}

// Sample through the Studio timeline. Integral turns have identical start
// and finish geometry. Receivers respond only after the signal approaches.
export function drivenPose(mode:Drive,t:number,receiving:boolean,scale:number){
  const u=receiving?Math.max(0,(t-.55)/.45):Math.min(1,t/.75);
  const phase=u*u*(3-2*u),pulse=Math.sin(Math.PI*phase);
  switch(mode){
    case "spin":return [0,0,360*phase];
    case "vibrate":return [6*scale*Math.sin(4*Math.PI*u),0];
    case "breathe":return [0,0,0,1-.2*pulse,1-.65*pulse];
    case "blink":return [0,0,0,1,1-.85*Math.sin(2*Math.PI*u)**2];
    case "scan":return [26*scale*Math.sin(2*Math.PI*u),0];
    case "slide":return [0,45*scale*Math.round(3*pulse)/3];
    case "lift":return [0,-12*scale*pulse];
    case "swing":{
      const a=.88*pulse,r=16*scale;
      return [r*Math.sin(a),r*(1-Math.cos(a)),a*180/Math.PI];
    }
  }
}
