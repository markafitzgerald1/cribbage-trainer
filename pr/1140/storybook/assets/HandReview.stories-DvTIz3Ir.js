import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{a as r,c as i,i as a,s as o}from"./expectedTables-CMEMiLH2.js";import{n as s,t as c}from"./HandReview-VmrEL23j.js";import{c as l,d as u,f as d,l as f,n as p,o as m,s as h,t as g,u as _}from"./botHand.test.common-C4X1JbUW.js";var v,y,b,x,S,C,w,T,E,D,O,k,A;function j(){return(j=e((()=>{l(),s(),t(),o(),a(),{expect:v,userEvent:y,within:b}=__STORYBOOK_MODULE_TEST__,x=e=>()=>_([[g,f(h,e)],[p,f(d,[250,750])]]),S={args:{hand:u,sortOrder:n.Descending},beforeEach:async()=>{await Promise.all([i(),r()])},component:c,title:`HandReview`},C=async(e,t)=>{let n=b(e);return await y.click(await n.findByText(t)),n},w=(e,t,n)=>({args:{lookup:x(e)},play:async({canvasElement:e})=>{let r=await C(e,t);await Promise.all(n.map(e=>v(r.getByText(e)).toBeVisible()))}}),T=w([0,3,200,797],/^Review: discard within noise, pegged as the bot might$/u,[`J: 80%`,/^Within noise: /u]),E={args:{lookup:x([0,3,200,797])},play:async({canvasElement:e})=>{let t=await C(e,/as the bot might$/u);await v(t.getByText(`J: 80%`)).toHaveStyle({fontWeight:`700`}),await v(t.getByText(`9: 20%`)).not.toHaveStyle({fontWeight:`700`})}},D=w([1e3,0,0,0],/1 play the bot never/u,[`The bot never makes this play.`,/^Not rated: /u]),O={args:{lookup:()=>m},play:async({canvasElement:e})=>{let t=await C(e,/pegging lost 0\.80$/u);await v(t.getByText(`Costs 0.62`)).toBeVisible(),await v(t.getByText(`Probably worse (0.18)`)).toBeVisible(),await v(t.getByText(`A: 0.00, 100%`)).toBeVisible(),await v(t.getByText(`9: 0.00`)).toBeVisible(),await v(t.getByText(/^How these figures/u)).toBeVisible(),await v(t.getByText(`J: 0.62, 0%`)).toHaveStyle({fontWeight:`700`}),await v(t.getByText(`A: 0.00, 100%`)).not.toHaveStyle({fontWeight:`700`})}},k={args:{lookup:()=>null},play:async({canvasElement:e})=>{let t=await C(e,/pegging not available$/u),n=()=>t.findByRole(`button`,{name:`Try again`});await y.click(await n()),await v(await n()).toHaveFocus()}},A=[`PeggedAsTheBotMight`,`MarksThePlayedRank`,`PlayTheBotNeverMakes`,`CostOfEachPlay`,`PolicyNotAvailable`],T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`showReview([0, 3, 200, 797], /^Review: discard within noise, pegged as the bot might$/u, ["J: 80%", /^Within noise: /u])`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupWith([0, 3, 200, 797])
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await openReview(canvasElement, /as the bot might$/u);
    await expect(canvas.getByText("J: 80%")).toHaveStyle({
      fontWeight: "700"
    });
    await expect(canvas.getByText("9: 20%")).not.toHaveStyle({
      fontWeight: "700"
    });
  }
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`showReview([1000, 0, 0, 0], /1 play the bot never/u, ["The bot never makes this play.", /^Not rated: /u])`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedNeverShard
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await openReview(canvasElement, /pegging lost 0\\.80$/u);
    await expect(canvas.getByText("Costs 0.62")).toBeVisible();
    await expect(canvas.getByText("Probably worse (0.18)")).toBeVisible();
    await expect(canvas.getByText("A: 0.00, 100%")).toBeVisible();
    await expect(canvas.getByText("9: 0.00")).toBeVisible();
    await expect(canvas.getByText(/^How these figures/u)).toBeVisible();
    await expect(canvas.getByText("J: 0.62, 0%")).toHaveStyle({
      fontWeight: "700"
    });
    await expect(canvas.getByText("A: 0.00, 100%")).not.toHaveStyle({
      fontWeight: "700"
    });
  }
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => null
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await openReview(canvasElement, /pegging not available$/u);
    const requests = () => canvas.findByRole("button", {
      name: "Try again"
    });
    await userEvent.click(await requests());
    await expect(await requests()).toHaveFocus();
  }
}`,...k.parameters?.docs?.source}}}})))()}j();export{O as CostOfEachPlay,E as MarksThePlayedRank,T as PeggedAsTheBotMight,D as PlayTheBotNeverMakes,k as PolicyNotAvailable,A as __namedExportsOrder,S as default};