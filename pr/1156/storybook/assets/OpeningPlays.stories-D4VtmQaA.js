import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./jsx-runtime-tLXMZmm6.js";import{f as n,u as r}from"./Card-DuEwdzB6.js";import{s as i,t as a}from"./expectedCribPoints-BYFqXVym.js";import{i as o,n as s,r as c,t as l}from"./OpeningPlays-DY9Z1W5L.js";import{t as u}from"./dist-Du_pUwLr.js";var d,f,p,m,h;function g(){return(g=e((()=>{r(),d=[`8D`,`2C`,`7H`,`3S`].map(n),f=(e,t)=>({count:t,lead:e,mean:0,standardError:0}),p=([e,t,n,r])=>({...f(e,t),response:n,responseCount:r}),f(1,5515),f(2,7485),[[0,696,2,475],[1,1078,1,1078],[2,1689,2,1689],[3,2492,6,2487],[5,989,6,989],[6,846,7,846],[7,659,7,622],[8,521,2,481],[9,1239,2,1238],[10,1313,2,1249],[11,918,2,697],[12,560,2,560]].map(p),m=(e,t=null)=>({getPegLinesSync:()=>t,loadPegLines:e,subscribe:()=>()=>null}),h=e=>m(async()=>Promise.resolve(e))})))()}var _,v,y,b,x,S,C,w,T,E,D,O;function k(){return(k=e((()=>{g(),u(),o(),i(),_=t(),{expect:v,userEvent:y,within:b}=__STORYBOOK_MODULE_TEST__,x=1e4,S={backgroundColor:`#0f5132`,padding:`8px`},C=async(e,t)=>{let n=b(e),r=n.getByRole(`button`,{name:`Opening plays`});await v(r).toHaveAttribute(`aria-expanded`,`false`),await y.click(r),await v(r).toHaveAttribute(`aria-expanded`,`true`),await v(await n.findByText(t,{},{timeout:x})).toBeInTheDocument()},w={args:{keep:d},component:c,decorators:[e=>_.jsx(`div`,{style:S,children:_.jsx(e,{})})],title:`OpeningPlays`},T={args:{cribRole:a.Pone},play:async({canvasElement:e})=>{await C(e,`You lead 3 in 57% of hands, 2 in 42% of hands, and another rank in less than 1% of hands.`),await v(b(e).getByText(l)).toBeVisible()}},E={args:{cribRole:a.Dealer},play:async({canvasElement:e})=>{await C(e,`They lead J in 10% of hands, and you reply 3 in 96% of those`)}},D={args:{cribRole:a.Pone,source:h(null)},play:async({canvasElement:e})=>{await C(e,s)}},O=[`Pone`,`Dealer`,`Unavailable`],T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    cribRole: CribRole.Pone
  },
  play: async ({
    canvasElement
  }) => {
    await openAndExpect(canvasElement, "You lead 3 in 57% of hands, 2 in 42% of hands, and another rank in less than 1% of hands.");
    await expect(within(canvasElement).getByText(OPENING_PLAYS_FOOTER)).toBeVisible();
  }
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    cribRole: CribRole.Dealer
  },
  play: async ({
    canvasElement
  }) => {
    await openAndExpect(canvasElement, "They lead J in 10% of hands, and you reply 3 in 96% of those");
  }
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  args: {
    cribRole: CribRole.Pone,
    source: resolvingSource(null)
  },
  play: async ({
    canvasElement
  }) => {
    await openAndExpect(canvasElement, OPENING_PLAYS_UNAVAILABLE);
  }
}`,...D.parameters?.docs?.source}}}})))()}k();export{E as Dealer,T as Pone,D as Unavailable,O as __namedExportsOrder,w as default};