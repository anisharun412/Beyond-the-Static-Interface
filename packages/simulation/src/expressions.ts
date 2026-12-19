// Small, total expression language. No property access, host functions, loops,
// assignments or generated JavaScript. Each operator consumes its operands once.
export class InvalidSimulation extends Error {}
export type Value=number|number[];
export type StateTable=Map<string,Value>;
type Expression=(scope:StateTable)=>Value;
function fail(message:string):never{throw new InvalidSimulation(message);}
function scalar(v:Value){
  if(typeof v!=="number")fail("Expected a number. Index the vector first.");
  return v;
}
function vector(v:Value){
  if(!Array.isArray(v))fail("Expected a vector.");
  return v;
}
function bounded(n:number){
  if(!Number.isFinite(n) || Math.abs(n)>1e15)fail("Non-finite or out-of-range model result.");
  return n;
}
function index(a:number[],v:Value){
  const i=scalar(v);
  if(!Number.isInteger(i) || i<0 || i>=a.length)fail("Index outside the vector.");
  return i;
}
const unary=new Map<string,(x:number)=>number>([
  ["abs",Math.abs],["sqrt",Math.sqrt],["exp",Math.exp],["log",Math.log],["log2",Math.log2],
  ["sin",Math.sin],["cos",Math.cos],["tan",Math.tan],["atan",Math.atan],
  ["floor",Math.floor],["ceil",Math.ceil],["round",Math.round],["sign",Math.sign]
]);
function call(name:string,args:Value[]):Value{
  const [a,b,c]=args;
  const f=unary.get(name);
  if(f && args.length===1)return bounded(f(scalar(a)));
  if(name==="min" || name==="max"){
    const values=args.flat();
    if(values.length)return (name==="min"?Math.min:Math.max)(...values);
  }
  if(args.length===1){
    if(name==="sum")return bounded(vector(a).reduce((total,x)=>total+x,0));
    if(name==="len")return vector(a).length;
  }
  if(args.length===2){
    if(name==="pow")return bounded(scalar(a)**scalar(b));
    if(name==="atan2")return Math.atan2(scalar(a),scalar(b));
    if(name==="find")return vector(a).indexOf(scalar(b));
  }
  if(args.length===3){
    if(name==="clamp")return Math.min(scalar(c),Math.max(scalar(a),scalar(b)));
    if(name==="set" || name==="swap"){
      const copy=vector(a).slice(),i=index(copy,b);
      if(name==="set")copy[i]=scalar(c);
      else{
        const j=index(copy,c);
        [copy[i],copy[j]]=[copy[j],copy[i]];
      }
      return copy;
    }
  }
  fail("Unknown model function or arity: "+name+".");
}

const precedence=new Map([
  ["||",1],["&&",2],["==",3],["!=",3],["<",4],[">",4],["<=",4],[">=",4],
  ["+",5],["-",5],["*",6],["/",6],["%",6],["**",7],["^",7]
]);
function combine(op:string,left:Expression,right:Expression):Expression{
  return scope=>{
    const a=scalar(left(scope));
    if(op==="&&")return Number(!!a && !!scalar(right(scope)));
    if(op==="||")return Number(!!a || !!scalar(right(scope)));
    const b=scalar(right(scope));
    switch(op){
      case "+":return bounded(a+b);
      case "-":return bounded(a-b);
      case "*":return bounded(a*b);
      case "/":return bounded(a/b);
      case "%":return bounded(a%b);
      case "^":case "**":return bounded(a**b);
      case "==":return Number(a===b);
      case "!=":return Number(a!==b);
      case "<":return Number(a<b);
      case ">":return Number(a>b);
      case "<=":return Number(a<=b);
      case ">=":return Number(a>=b);
      default:fail("Unsupported operator.");
    }
  };
}

export function compileExpression(source:string,known:ReadonlySet<string>):Expression{
  const tokens=source.match(/(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|[a-zA-Z_]\w*|\*\*|==|!=|<=|>=|&&|\|\||\S/g)??[];
  if(!tokens.length || tokens.length>96)fail("Use 1–96 tokens per expression.");
  let cursor=0;
  const take=(v:string)=>tokens[cursor]===v && ++cursor>0;
  function expect(v:string){if(!take(v))fail("Expected "+v+" in model expression.");}
  function parse(min=0):Expression{
    const token=tokens[cursor++];
    if(!token)fail("Incomplete model expression.");
    let result:Expression;
    if(token==="("){
      result=parse();expect(")");
    }else if(["-","+","!"].includes(token)){
      const term=parse(7);
      result=scope=>{
        const n=scalar(term(scope));
        return token==="!"?Number(!n):token==="-"?-n:n;
      };
    }else if(/^[\d.]/.test(token)){
      const n=bounded(Number(token));
      result=()=>n;
    }else if(/^[A-Za-z_]/.test(token) && take("(")){
      const args=[parse()];
      while(take(","))args.push(parse());
      expect(")");
      // Validate names and arities even in branches that are never taken.
      const valid=unary.has(token) || ["len","sum"].includes(token)?args.length===1:
        ["pow","atan2","find"].includes(token)?args.length===2:
        ["clamp","set","swap"].includes(token)?args.length===3:["min","max"].includes(token);
      if(!valid)fail("Unknown model function or arity: "+token+".");
      result=scope=>call(token,args.map(fn=>fn(scope)));
    }else{
      if(!known.has(token))fail("Unknown model variable "+token+".");
      result=scope=>scope.get(token)??fail("Missing model variable "+token+".");
    }
    if(take("[")){
      const base=result,at=parse();expect("]");
      result=scope=>{
        const a=vector(base(scope));
        return a[index(a,at(scope))];
      };
    }
    for(;;){
      const op=tokens[cursor],rank=precedence.get(op);
      if(rank===undefined || rank<min)break;
      cursor++;
      result=combine(op,result,parse(rank===7?rank:rank+1));
    }
    if(min===0 && take("?")){
      const condition=result,yes=parse();expect(":");
      const no=parse();
      result=scope=>scalar(condition(scope))?yes(scope):no(scope);
    }
    return result;
  }
  const expression=parse();
  if(cursor!==tokens.length)fail("Unexpected token "+tokens[cursor]+". Use arithmetic expressions only.");
  return expression;
}
