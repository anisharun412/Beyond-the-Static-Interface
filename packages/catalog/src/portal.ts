// A closed drawing language. Only numbers, paint literals and path commands
// reach the painter. There are no links, markup, script or page coordinates.
const arity: Record<string,number> = { M:2, L:2, H:1, V:1, C:6, S:4, Q:4, T:2, A:7, Z:0 };

export function validPath(path:string) {
  if (!/^\s*[Mm]/.test(path) || /,\s*(?:,|[a-z]|$)|[a-z]\s*,/i.test(path)) return false;
  const tokens = path.match(/[A-Za-z]|[-+]?(?:\d+(?:\.\d*)?|\.\d+)|[^\s,]/g) ?? [];
  let draws = false;
  for (let i=0; i<tokens.length;) {
    const cmd = tokens[i++].toUpperCase();
    const n = arity[cmd];
    if (n === undefined) return false;
    if (!n) continue;
    do {
      for (let j=0; j<n; j++) {
        const value = tokens[i++];
        if (!Number.isFinite(Number(value)) || Math.abs(Number(value)) > 500) return false;
        if (cmd==="A" && ((j<2 && Number(value)<0) || ((j===3 || j===4) && !/^[01]$/.test(value)))) return false;
      }
      if (cmd!=="M" || (i<tokens.length && !/[a-z]/i.test(tokens[i]))) draws = true;
    } while (i<tokens.length && !/[a-z]/i.test(tokens[i]));
  }
  return draws;
}

export function verifyPortal(visual:{layers: {path?:string; circle?:number[]; fill?:string; stroke?:string; draw?:boolean}[]}) {
  return JSON.stringify(visual).length <= 8192 && visual.layers.every(layer =>
    (layer.path !== undefined ? !layer.circle && validPath(layer.path) : !!layer.circle) &&
    (!!layer.stroke || (!!layer.fill && layer.fill!=="none")) &&
    (!layer.draw || !!layer.stroke));
}

// Keyframes are relative to the final drawing. Every animation lands on
// the same geometry as a reduced-motion, scrubbed or restored frame.
export function sampleLayer(frames:readonly number[][], progress:number) {
  const rest = [0,0,0,100,100];
  const t = Math.max(0,Math.min(1,progress)) * frames.length;
  const i = Math.floor(t);
  const a = frames[i] ?? rest, b = frames[i+1] ?? rest;
  const u = (t-i)**2 * (3-2*(t-i));
  return a.map((v,j)=>v+(b[j]-v)*u);
}
