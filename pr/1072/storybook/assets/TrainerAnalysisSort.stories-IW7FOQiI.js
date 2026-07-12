import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{h as t,x as n}from"./trainingTelemetry-dG4l4JH8.js";import{a as r,c as i}from"./CutResultRow-B8MhDvoe.js";import{d as a,h as o,p as s}from"./recordedAdmission-DgKC8hXx.js";import{n as c,t as l}from"./Trainer-BEcJNdc_.js";var u;function d(){return(d=e((()=>{s(),u=e=>{let{analysisOrder:t,cards:n,cribRole:r,discards:i,scoreSortKey:s,sortOrder:c}=o(e),l=new URLSearchParams(e);return{initialAnalysisOrder:t,initialCards:n,initialCribRole:r,initialDiscards:i,initialOwnHandId:l.get(`own`),initialScoreSortKey:s,initialSortOrder:c,seed:l.get(a)}}})))()}var f,p,m,h,g,_,v;function y(){return(y=e((()=>{i(),c(),n(),d(),{expect:f,fn:p,within:m}=__STORYBOOK_MODULE_TEST__,h=p(),g={args:{...u(`?hand=AH,2H,3H,4H,5H,6H&role=dealer&discard=AH,2H`),generateRandomNumber:Math.random,loadGoogleAnalytics:()=>null,trackEvent:h},component:l,parameters:{layout:`fullscreen`},title:`Trainer/Analysis sort`},_={beforeEach:()=>{t()},play:async({canvasElement:e,userEvent:t})=>{let n=m(e),i=await n.findByRole(`button`,{name:/^H\+C:/u},{timeout:1e4});await t.click(i),await f(n.getByRole(`columnheader`,{name:r.show})).toHaveAttribute(`aria-sort`,`descending`),await f(h.mock.lastCall).toMatchObject([{analysisSortConsented:!1},`analysis_sorted`,{analysisOrder:`descending`,analysisSort:`show`}])}},v=[`SortByHandAndCrib`],_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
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