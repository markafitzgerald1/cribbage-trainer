import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{A as r,M as i,P as a,j as o,n as s,t as c}from"./CostliestPlays-hZs0Q_sd.js";var l,u,d;function f(){return(f=e((()=>{a(),r(),l={at:1,before:`QC`,best:[`A`],cost:.62,handId:`first`,keep:`AC,8C,9C,JC`,played:`JC`,policy:o,seat:`dealer`},u={...l,before:`10H,KD,10C,4S`,best:[`4`],cost:2.06,handId:`second`,keep:`3C,4C,10C,10H`,played:`3C`,policy:`older`,seat:`pone`},d=(e,t=1)=>{localStorage.setItem(i,JSON.stringify({items:e,version:t}))}})))()}var p,m,h,g,_,v,y;function b(){return(b=e((()=>{f(),s(),t(),a(),{expect:p,userEvent:m}=__STORYBOOK_MODULE_TEST__,h=e=>m.click(e.getByText(`Your costliest pegging plays`)),g={args:{sortOrder:n.Descending},component:c,title:`CostliestPlays`},_={beforeEach:()=>{d([l,u])},play:async({canvas:e})=>{await h(e);let t=await e.findAllByRole(`listitem`);await p(t).toHaveLength(2),await p(t.at(0)).toHaveTextContent(`2.06 points lost`)}},v={beforeEach:()=>{localStorage.removeItem(i)},play:async({canvas:e})=>{await h(e),await p(e.getByText(/^None yet/u)).toBeVisible()}},y=[`LargestCostFirst`,`NothingRecorded`],_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    storeCostlyPlays([smallCost, largeCost]);
  },
  play: async ({
    canvas
  }) => {
    await openList(canvas);
    const plays = await canvas.findAllByRole("listitem");
    await expect(plays).toHaveLength(2);
    await expect(plays.at(0)).toHaveTextContent("2.06 points lost");
  }
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    localStorage.removeItem(costlyPlaysKey);
  },
  play: async ({
    canvas
  }) => {
    await openList(canvas);
    await expect(canvas.getByText(/^None yet/u)).toBeVisible();
  }
}`,...v.parameters?.docs?.source}}}})))()}b();export{_ as LargestCostFirst,v as NothingRecorded,y as __namedExportsOrder,g as default};