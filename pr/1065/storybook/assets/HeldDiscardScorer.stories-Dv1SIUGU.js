import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{s as r,t as i}from"./expectedCribPoints-BYFqXVym.js";import{n as a,t as o}from"./HeldDiscardScorer-BzxWnYNM.js";import{n as s,t as c}from"./dealHand-BhKoMQrt.js";var l,u,d,f,p,m,h;function g(){return(g=e((()=>{r(),a(),t(),s(),{expect:l,fn:u,waitFor:d}=__STORYBOOK_MODULE_TEST__,f=c(()=>0).map((e,t)=>({...e,kept:t>1})),p={component:o},m={args:{choice:{attempt:0,captureKey:`story`,cards:f,cribRole:i.Dealer,decisionActiveMs:null,discardKey:`story`,handId:`story`,handKey:`story`,sortOrder:n.DealOrder},onScored:u()},play:async({args:e,canvasElement:t})=>{await d(async()=>{await l(e.onScored).toHaveBeenCalled()}),await l(t).toBeEmptyDOMElement()}},h=[`ScoresWithoutDrawing`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    choice: {
      attempt: 0,
      captureKey: "story",
      cards,
      cribRole: CribRole.Dealer,
      decisionActiveMs: null,
      discardKey: "story",
      handId: "story",
      handKey: "story",
      sortOrder: SortOrder.DealOrder
    },
    onScored: fn()
  },
  play: async ({
    args,
    canvasElement
  }) => {
    await waitFor(async () => {
      await expect(args.onScored).toHaveBeenCalled();
    });
    await expect(canvasElement).toBeEmptyDOMElement();
  }
}`,...m.parameters?.docs?.source}}}})))()}g();export{m as ScoresWithoutDrawing,h as __namedExportsOrder,p as default};