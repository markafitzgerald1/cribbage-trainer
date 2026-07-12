import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{d as t,x as n}from"./decisionTime-Kpq2JQ6M.js";import{d as r,g as i,m as a}from"./recordedAdmission-B6umHogf.js";import{a as o,c as s}from"./CutResultRow-w6YbAQh3.js";import{n as c,t as l}from"./Trainer-BPJr7vFS.js";var u;function d(){return(d=e((()=>{a(),u=e=>{let{analysisOrder:t,cards:n,cribRole:a,discards:o,scoreSortKey:s,sortOrder:c}=i(e),l=new URLSearchParams(e);return{initialAnalysisOrder:t,initialCards:n,initialCribRole:a,initialDiscards:o,initialOwnHandId:l.get(`own`),initialScoreSortKey:s,initialSortOrder:c,seed:l.get(r)}}})))()}var f,p,m,h,g,_,v;function y(){return(y=e((()=>{s(),c(),n(),d(),{expect:f,fn:p,within:m}=__STORYBOOK_MODULE_TEST__,h=p(),g={args:{...u(`?hand=AH,2H,3H,4H,5H,6H&role=dealer&discard=AH,2H`),generateRandomNumber:Math.random,loadGoogleAnalytics:()=>null,trackEvent:h},component:l,parameters:{layout:`fullscreen`},title:`Trainer/Analysis sort`},_={beforeEach:()=>{t()},play:async({canvasElement:e,userEvent:t})=>{let n=m(e),r=await n.findByRole(`button`,{name:/^H\+C:/u},{timeout:1e4});await t.click(r),await f(n.getByRole(`columnheader`,{name:o.show})).toHaveAttribute(`aria-sort`,`descending`),await f(h.mock.lastCall).toMatchObject([{analysisSortConsented:!1},`analysis_sorted`,{analysisOrder:`descending`,analysisSort:`show`}])}},v=[`SortByHandAndCrib`],_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    clearAnalyticsChoice();
  },
  play: async ({
    canvasElement,
    userEvent
  }) => {
    const canvas = within(canvasElement);
    const sort = await canvas.findByRole("button", {
      name: /^H\\+C:/u
    }, {
      timeout: 10000
    });
    await userEvent.click(sort);
    await expect(canvas.getByRole("columnheader", {
      name: SCORE_COLUMN_NAMES.show
    })).toHaveAttribute("aria-sort", "descending");
    await expect(trackEvent.mock.lastCall).toMatchObject([{
      analysisSortConsented: false
    }, "analysis_sorted", {
      analysisOrder: "descending",
      analysisSort: "show"
    }]);
  }
} satisfies StoryObj<typeof meta>`,..._.parameters?.docs?.source}}}})))()}y();export{_ as SortByHandAndCrib,v as __namedExportsOrder,g as default};