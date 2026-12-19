const slots=`
  bind('size',90,24);bind('result',373,24);
  for(let j=0;j<state.span;j++){
    const t=(j+1)*Math.PI/(state.span+1),x=240-210*Math.cos(t),y=80+100*Math.sin(t);
    circle('bay'+j,x,y,31,state.items[j]?'#9EDACA':'#283450');
    bind('slot'+j,x,y+6,17);
  }
`;
export const layouts=[
  {kind:"stack",operations:["push 2","push 7","pop"],capacity:3,background:"#142332",layout:slots,
    companionLayout:"bind('size',240,60,24);bind('free',240,180);bar('size',30,105,420,30,'#ff9234')"},
  {kind:"queue",operations:["enqueue A","enqueue A","dequeue"],capacity:4,layout:slots},
  {kind:"tcp",start:1000,sent:300,window:1000,ack:1100,layout:`
    bind('interval',240,35,18);bind('next',240,201);bind('flight',110,81);bind('free',370,81);
    bar('flight',20,104,200,35,'#38f');bar('free',260,104,200,35,'#fc7');
  `},
  {kind:"uart",byte:65,layout:`
    bind('tx',240,120);
    for(let j=0;j<10;j++){
      const t=2*Math.PI*j/10;
      bind('bit'+j,240+179*Math.sin(t),125-84*Math.cos(t));
    }
  `},
  {kind:"arm",layout:`
    rig(250,182,.82);
    rect('parcel',228,166,44,32,'#f95',6);follow('parcel','load');
    bind('shoulder',102,217);bind('elbow',364,217);
  `},
  {kind:"crank",layout:`
    const {x,shaftX,shaftY,radius}=rig(122,128,1.12);
    rect('pump',x-20,97,40,62,'#475d8f',4);follow('pump','slider');
    circle('wheel',shaftX,shaftY,radius+8,'#369');follow('wheel','crank');
    circle('counter',96,128,9,'#f95');follow('counter','crank');
    circle('cursor',40,210,7,'#acf');drive('cursor','travel',400,0);
    bind('angle',100,30);bind('travel',365,30);
  `}
];
