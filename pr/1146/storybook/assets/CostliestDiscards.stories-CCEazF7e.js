import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{a as r,i,n as a,r as o,t as s}from"./CostliestDiscards-Cw6HKAap.js";var c,l,u;function d(){return(d=e((()=>{r(),c={at:1,best:`9S,AD`,cost:4.2,dealt:`AC,8C,9C,JC,9S,AD`,handId:`first`,seat:`dealer`,tables:i,thrown:`8C,JC`},l={...c,cost:.5,handId:`second`,seat:`pone`,tables:`older`,thrown:`AC,9S`},u=e=>{localStorage.setItem(o,JSON.stringify({items:e,version:1}))}})))()}var f,p,m,h,g;function _(){return(_=e((()=>{d(),a(),t(),{expect:f,userEvent:p}=__STORYBOOK_MODULE_TEST__,m={args:{sortOrder:n.Descending},beforeEach:()=>{u([l,c])},component:s,title:`CostliestDiscards`},h={play:async({canvas:e})=>{await p.click(e.getByText(`Your costliest discards`));let t=await e.findAllByRole(`listitem`);await f(t).toHaveLength(2),await f(t.at(0)).toHaveTextContent(`4.20 points lost`)}},g=[`LargestCostFirst`],h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByText("Your costliest discards"));
    const entries = await canvas.findAllByRole("listitem");
    await expect(entries).toHaveLength(2);
    await expect(entries.at(0)).toHaveTextContent("4.20 points lost");
  }
}`,...h.parameters?.docs?.source}}}})))()}_();export{h as LargestCostFirst,g as __namedExportsOrder,m as default};